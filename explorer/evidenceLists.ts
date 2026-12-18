import type { BehaviorView, CertoraView, CheckView, DossierView } from "../src/types.ts";
import type { Page } from "./reader.ts";
import { groupBy, type Passage } from "./reading.ts";
import { currentModel, inputBasis, provenanceOnly } from "./views.ts";

// A widened view still points back to the section or proposition that opened it.
// Its title describes the records now on screen.
export function widerScope(page: Page, params: URLSearchParams) {
  return (page.kind === "behavior" || page.kind === "section") &&
    params.get("scope") === "all" && ["implementation", "models", "operations"].includes(params.get("view") ?? "");
}

export function readerTitle(page: Page, params: URLSearchParams) {
  if (widerScope(page, params) && "dossier" in page) return page.dossier.title;
  return page.title;
}

export function filterFor(text: string) {
  const words = text.trim().toLowerCase().split(/\s+/);
  return (...fields: (string | undefined)[]) => {
    const haystack = fields.join(" ").toLowerCase();
    return words.every(word => haystack.includes(word));
  };
}

export type Rule = CertoraView["rules"][number];
export type RuleEntry = { rule: Rule; uses: Passage[]; prerequisite: boolean };

// The set of prerequisites belongs to this particular build. A focused rule
// can require an invariant that has no direct citation in the selected claim.
export function verificationRows(run: CertoraView, uses: Passage[], whole: boolean, rule?: string): RuleEntry[] {
  const byRule = new Map<string, Passage[]>();
  for (const passage of uses) {
    const u = passage.use;
    if (!("rule" in u)) continue;
    const list = byRule.get(u.rule) ?? [];
    list.push(passage);
    byRule.set(u.rule, list);
  }
  const entries = run.rules.map(r => ({
    rule:r, uses:byRule.get(run.id + "/" + r.name) ?? [],
    prerequisite:false,
  }));
  const direct = entries.filter(e => rule ? rule === run.id + "/" + e.rule.name : whole || e.uses.length > 0);
  const needed = new Set(direct.map(e => e.rule.name));
  for (let i=entries.length-1; i>=0; i--) {
    const r = entries[i].rule;
    if (needed.has(r.name)) for (const name of r.requires ?? []) needed.add(name);
  }
  return [...direct, ...entries.filter(e => needed.has(e.rule.name) && !direct.includes(e))
    .map(e => ({...e,prerequisite:true}))];
}

export function bySection(dossier: DossierView, rows: BehaviorView[]) {
  const subset = new Map(rows.map(b => [b.address,b]));
  return dossier.modules.flatMap(section => {
    const selected = section.behaviors.flatMap(b => subset.get(b.address) ?? []);
    return selected.length ? [{section,rows:selected}] : [];
  });
}

export function modelEntries(dossier: DossierView, rows: BehaviorView[]) {
  return bySection(dossier,rows).flatMap(({section, rows}) => rows.flatMap(behavior =>
    behavior.checks.map(check => ({check,behavior,section}))));
}

export type ModelEntry = ReturnType<typeof modelEntries>[number];

export function modelGroups(entries: ModelEntry[], byFile: boolean) {
  return groupBy(entries, e => byFile ? e.check.spec : e.section.id).map(([key,items]) => ({
    key, items, title: byFile ? key.split("/").at(-1)! : items[0].section.title,
  }));
}

export function inputName(c: CheckView) {
  const basis = inputBasis(c);
  if (basis === "unavailable") return "Unavailable";
  if (provenanceOnly(c)) return "Provenance only";
  return basis === "model" ? "Model" : basis === "recorded" ? "Recorded" : "Illustrative";
}

// A trace length or an induction obligation is not a count of states searched.
// Stale runs must not describe the current selection.
export function exploration(c: CheckView) {
  if (c.mode === "trace") return "Trace";
  if (c.mode === "prove") return "Induction";
  const count = c.freshness === "current" ? c.result?.report.distinct : undefined;
  return typeof count === "number" && Number.isSafeInteger(count) && count > 0 ?
    count.toLocaleString("en-US") + (count === 1 ? " state" : " states") : "Check";
}

export function matchesModel(match: ReturnType<typeof filterFor>, {check:c,behavior:b,section}: ModelEntry) {
  const n = currentModel(c);
  return match(c.address,c.title,c.spec,c.model,c.extension,c.mode ?? "check",c.intent,c.scope,inputName(c),
    c.freshness,c.freshness === "current" ? c.result?.status : undefined,c.applicability.status,
    b.title,section.title,n?.init,n?.next,...(n?.properties ?? []).map(p => p.name),
    ...(b.propositions ?? []).filter(p => p.uses.some(u => "check" in u && u.check === c.id)).map(p => p.statement));
}
