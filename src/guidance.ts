import { existsSync } from "node:fs";
import { posix } from "node:path";
import { discover } from "./layout.ts";
import { differences } from "./assessment.ts";
import { digest, json, pretty, read, replace, resolveFile } from "./files.ts";
import { sourceDigest } from "./inputs.ts";
import { guidanceEntry, slug } from "./schema.ts";
import type { Catalog, GuidanceEntry, GuidanceView } from "./types.ts";

export function blankEntry(title: string): GuidanceEntry {
  return { kind: "convention", title, summary: "", owner: "", scope: "",
    guidance: [], limitations: [], reviewWhen: [], sources: [], references: [] };
}

type Item = { view: GuidanceView; inputs: Record<string, string>; errors: string[]; reviewedText?: boolean };
export type Library = Map<string, Item>;

function entry(root: string, id: string, path: string): Item {
  const data = guidanceEntry(json(read(root, path), path));
  // Moving the shared library does not change a review or its consumers.
  const inputs: Record<string, string> = { ["guidance/" + id + "/entry.json"]: digest(data) };
  const errors: string[] = [];
  for (const key of ["summary", "owner", "scope", "guidance", "limitations", "reviewWhen"] as const) {
    const v = data[key];
    if (!(typeof v === "string" ? v.trim() : v.length)) errors.push("Complete " + key);
  }
  if (!data.sources.length && !data.references.length) errors.push("Cite a source or reference");
  for (const ref of data.sources) {
    try { inputs["source:" + ref] = sourceDigest(root, ref); }
    catch (e) { errors.push(String(e)); }
  }
  const view: GuidanceView = { ...data, id, manifest: path, status: "draft", usedBy: [], changed: [...errors] };
  return { view, inputs, errors };
}

type Review = { id: string; inputs: Record<string, string>; reviewedAt: string };
export const reviewFile = (manifest: string) => posix.dirname(manifest) + "/review.json";

// Editorial review records the shared guidance and cited local text the author
// read. Neither this review nor the guidance supplies formal evidence.
export function reviewEntry(root: string, id: string) {
  const manifest = discover(root).locations.get("guidance/" + slug(id));
  if (!manifest) throw new Error("Unknown guidance entry: " + id);
  const { inputs, errors } = entry(root, id, manifest);
  if (errors.length) throw new Error(errors.join(". "));
  const review: Review = { id, inputs, reviewedAt: new Date().toISOString() };
  replace(root, reviewFile(manifest), pretty({ review, checksum: digest(review) }));
}

function unavailable(id: string, reason: string, manifest?: string): Item {
  return { view: { ...blankEntry(id), id, manifest, status: "review", changed: [reason], usedBy: [] },
    inputs: {}, errors: [reason] };
}

export function library(root: string, layout = discover(root)): Library {
  const items: Library = new Map();
  for (const [key, manifest] of layout.locations) {
    if (!key.startsWith("guidance/")) continue;
    const id = key.split("/")[1];
    let item: Item;
    try {
      item = entry(root, id, manifest);
    } catch (e) {
      items.set(id, unavailable(id, String(e), manifest));
      continue;
    }
    items.set(id, item);
    const { view, inputs } = item;
    const path = reviewFile(manifest);
    try {
      if (!existsSync(resolveFile(root, path))) continue;
      const { review, checksum } = json(read(root, path), path) as { review: Review; checksum: string };
      if (review.id !== id || digest(review) !== checksum || !Number.isFinite(Date.parse(review.reviewedAt))) {
        throw new Error("Invalid review: " + path);
      }
      view.reviewedAt = review.reviewedAt;
      const key = "guidance/" + id + "/entry.json";
      item.reviewedText = item.inputs[key] === review.inputs[key];
      view.changed.push(...differences(review.inputs, inputs));
      view.status = view.changed.length ? "review" : "ready";
    } catch (e) {
      view.status = "review";
      view.changed.push(String(e));
    }
  }
  return items;
}

// Track explicit consumers independently of how many checks they own.
export function noteUses(items: Library, address: string, ids: string[] | undefined) {
  for (const id of ids ?? []) {
    if (!items.has(id)) items.set(id, unavailable(id, "Missing guidance/" + id));
    items.get(id)!.view.usedBy.push(address);
  }
}

// Only declared context affects a result. Re-reading unchanged material does
// not invalidate it. A scratch inquiry never changes the reverse index.
export function guidanceInputs(items: Library, ...lists: (string[] | undefined)[]) {
  const inputs: Record<string, string> = {};
  const issues: string[] = [];
  const blockers: string[] = [];
  for (const ids of lists) for (const id of ids ?? []) {
    const item = items.get(id);
    if (item?.view.status !== "ready") {
      const issue = "guidance:" + id + " is " + (item?.view.status ?? "missing");
      issues.push(issue);
      // Missing or revised source prevents reuse of the review. The previously
      // reviewed guidance itself can still frame a model-only execution.
      if (!item?.reviewedText) blockers.push(issue);
    } else inputs["guidance:" + id] = digest(item.inputs);
  }
  return { inputs, problem: issues.join(", ") || undefined, blocked: blockers.join(", ") || undefined };
}

// Compact lookups include the active context of their participants. A check
// inherited from a baseline is included even in a participant-filtered view.
export function withGuidance(catalog: Catalog, entries?: GuidanceView[]): Catalog {
  if (!entries?.length) return catalog;
  const selected = new Set<string>();
  function include(address: string) {
    const parts = address.split("/");
    while (parts.length) { selected.add(parts.join("/")); parts.pop(); }
  }
  for (const d of catalog.dossiers) {
    include(d.id);
    for (const m of d.modules) for (const b of m.behaviors) {
      include(b.address);
      for (const c of b.checks) include(c.address);
    }
  }
  for (const i of catalog.investigations) {
    include("investigations/" + i.id);
    for (const c of [...i.references, ...i.checks]) include(c.address);
  }
  const guidance = entries.filter(g => g.usedBy.some(address => selected.has(address)));
  return guidance.length ? { ...catalog, guidance } : catalog;
}

export function describeGuidance(g: GuidanceView, full = false) {
  const heading = [g.id, g.kind, g.status, g.title].join("  ");
  return [heading, g.manifest && "  " + g.manifest, g.summary && "  " + g.summary, ...g.changed.map(c => "  Review  " + c),
    ...full ? ["  Owner  " + g.owner, "  Scope  " + g.scope,
      ...g.guidance.map(x => "  " + x), ...g.limitations.map(x => "  Limit  " + x),
      ...g.reviewWhen.map(x => "  Revisit  " + x), ...g.sources.map(x => "  Source  " + x),
      ...g.references.map(x => "  Reference  " + x), ...g.usedBy.map(x => "  Used by  " + x),
      g.reviewedAt && "  Reviewed  " + g.reviewedAt] : [],
  ].filter(Boolean).join("\n");
}
