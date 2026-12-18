import type { EvidenceView } from "../src/types.ts";
import { modelStatus, type Book, type Page } from "./reader.ts";

type Event = { label: string; at: number; detected?: boolean; previous?: string };
const recentWindow = 30 * 86_400_000;
type State = { model?: string; fingerprint: string; attention: boolean; saved?: Event; event?: Event };
export type Activity = { readAt: number; cutoff: number; records: Map<string, State> };

function savedEvent(page: Page): Event | undefined {
  const times: [string, string | undefined][] = [];
  if (page.kind === "evidence") times.push(["Evidence recorded", page.fact.receipt?.recordedAt]);
  if (page.kind === "guidance") times.push(["Guidance reviewed", page.entry.reviewedAt]);
  if (page.kind === "check") {
    const {result, applicability: a} = page.check;
    times.push(["Model run", result?.checkedAt]);
    const labels = new Map<string,string>();
    for (const layer of ["implementation", "operation", "reasoning"] as const) {
      const at = a[layer]?.assessedAt;
      if (!at) continue;
      labels.set(at, labels.has(at) ? "Assessments saved" : layer[0].toUpperCase() + layer.slice(1) + " assessed");
    }
    for (const [at, label] of labels) times.push([label, at]);
  }
  let latest: Event | undefined;
  for (const [label, date] of times) {
    if (!date) continue;
    const at = Date.parse(date);
    if (Number.isFinite(at) && (!latest || at >= latest.at)) latest = {label, at};
  }
  return latest;
}

// Compare each record's own fields. A run must not create extra events for
// every ancestor or copy a native report into browser history.
function fingerprint(page: Page) {
  const omit = (record: object, ...ignore: string[]) =>
    Object.fromEntries(Object.entries(record).filter(([key]) => !ignore.includes(key)));
  switch (page.kind) {
    case "dossier": return JSON.stringify(omit(page.dossier, "modules"));
    case "section": return JSON.stringify(omit(page.section, "behaviors"));
    case "behavior": return JSON.stringify(omit(page.behavior, "checks"));
    case "evidence": return JSON.stringify(omit(page.fact, "usedBy"));
    case "guidance": return JSON.stringify(omit(page.entry, "usedBy"));
    case "investigation": return JSON.stringify(omit(page.investigation, "checks", "references"));
    case "check": {
      const {result, ...inputs} = page.check;
      return JSON.stringify([inputs, result?.digest, result?.checkedAt, result?.status]);
    }
    case "collection": return "";
  }
}

function detectedLabel(page: Page, previous: State | undefined, attention: boolean) {
  if (!previous) return "Record added";
  if (page.kind === "investigation" && page.investigation.conclusionStale) return "Finding withdrawn";
  if (previous.attention && !attention) return "Review cleared";
  if (attention && !previous.attention) return "Review needed";
  return "Record updated";
}

// Keep the latest activity per logical address. No timestamps are inferred
// from snapshot dates, file mtimes or the initial load of undated records.
export function readActivity(book: Book, readAt: number, previous?: Activity): Activity {
  const records = new Map<string, State>();
  for (const [path, page] of book.pages) {
    if (page.kind === "collection") continue;
    const prior = previous?.records.get(path);
    const attention = book.attention.has(path);
    const saved = savedEvent(page);
    const mark = fingerprint(page);
    const model = page.kind === "check" ? modelStatus(page.check) : undefined;
    let event = prior?.event ?? saved;
    if (previous && (!prior || mark !== prior.fingerprint || attention !== prior.attention)) {
      if (saved && prior && saved.at > (prior.saved?.at ?? 0) && prior.attention === attention) {
        event = saved;
      } else {
        event = {label: detectedLabel(page, prior, attention), at: readAt, detected: true};
      }
      if (prior?.model && prior.model !== model) event = {...event, previous: prior.model};
    }
    records.set(path, {fingerprint: mark, saved, attention, event, model});
  }
  return {readAt, records, cutoff: readAt - recentWindow};
}

// Group exact paths reported by the affected records. A shared directory,
// a similar title or a nearby timestamp is no evidence of a dependency.
export function changedEvidence(book: Book) {
  const inputs = new Map<string, Set<string>>();
  const facts = book.catalog.evidence ?? [];
  for (const f of facts) {
    if (f.status !== "stale") continue;
    for (const path of f.changed) {
      if (!f.files.includes(path)) continue;
      if (!inputs.has(path)) inputs.set(path,new Set());
      inputs.get(path)!.add(f.address);
    }
  }
  const proofs = new Map(facts.filter(f => f.kind === "theorem" && f.status === "proved" && !f.changed.length)
    .map(f => [f.address,f]));
  return [...inputs].flatMap(([path,ids]) => {
    const checks = book.impacted.filter(c => c.support?.some(s => ids.has(s.record)) ||
      c.applicability.changed.includes("evidence:" + path));
    const affected = new Set(checks.map(c => c.address));
    const withdrawn = book.studies.filter(i => i.conclusionStale && (i.support?.some(s => ids.has(s.record)) ||
      [...i.checks,...i.references].some(c => affected.has(c.address))));
    if (ids.size < 2 && !withdrawn.length) return [];
    const retained = new Set<EvidenceView>();
    for (const c of checks) for (const s of c.support ?? []) {
      const proof = proofs.get(s.record);
      if (proof) retained.add(proof);
    }
    return [{path, checks, withdrawn, retained:[...retained]}];
  });
}

export function feed(book: Book, activity: Activity, recent: boolean, allDates = false) {
  const rows = [];
  for (const [path, record] of activity.records) {
    const page = book.pages.get(path);
    if (!page) continue;
    if (recent ? !record.event || !allDates && record.event.at < activity.cutoff : !record.attention) continue;
    rows.push({page, ...record});
  }
  return rows.sort((a,b) => (b.event?.at ?? 0) - (a.event?.at ?? 0) || a.page.path.localeCompare(b.page.path));
}
