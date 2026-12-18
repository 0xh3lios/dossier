import type { CheckView, Condition, DossierView, InvestigationView } from "../src/types.ts";
import { areas } from "./reading.ts";
import type { Page } from "./reader.ts";

export type View = [id: string, title: string, count?: number];

export function views(page: Page): View[] {
  const list: View[] = [];
  switch (page.kind) {
    case "collection": return [];
    case "dossier": {
      const d = page.dossier;
      for (const [id,label] of areas) list.push([id,label]);
      if (page.children.some(p => p.kind === "evidence")) list.push(["evidence","Evidence"]);
      if (d.conditions?.length) list.push(["conditions", "Conditions", d.conditions.length]);
      if (page.participation.length || Object.keys(d.actors ?? {}).length || Object.keys(d.state ?? {}).length || d.relationships?.length)
        list.push(["context", "Actors & state"]);
      break;
    }
    case "section":
    case "behavior": for (const [id,label] of areas) list.push([id,label]); break;
    case "evidence": list.push(["", "Evidence"]); break;
    case "guidance": list.push(["", "Guidance"]); break;
    case "check":
      list.push(["", "Result"], ["model", "Model"]);
      if (page.check.snapshot) list.push(["snapshot", "Snapshot"]);
      break;
    case "investigation":
      list.push(["", "Overview"]);
      if (page.investigation.checks.length + page.investigation.references.length)
        list.push(["compare", "Compare"], ["checks", "Spock checks", page.investigation.checks.length + page.investigation.references.length]);
  }
  list.push(["connections", "Connections"]);
  return list;
}

export function viewUrl(page: Page, view: string, extra: Record<string,string> = {}) {
  return page.path + (view ? "?" + new URLSearchParams({view, ...extra}) : "");
}

export function linkedConditions(dossier: DossierView, address: string): Condition[] {
  return dossier.conditions?.filter(c => c.behaviors.some(path => address === dossier.id + "/" + path)) ?? [];
}

// An input describes what was supplied. Only a separate assessment can
// relate the initializer and the resulting state to the installation.
export function inputBasis(c: CheckView) {
  return c.start?.basis ?? c.observation?.kind ?? (c.snapshot ? "unavailable" : "model");
}

export function provenanceOnly(c: CheckView) {
  return c.start ? c.start.usage === "trace-only" : !!c.snapshot && !c.bind && c.mode === "trace";
}

export function inputLabel(c: CheckView) {
  const basis = inputBasis(c);
  if (basis === "model") return "Model inputs";
  if (basis === "unavailable") return "Snapshot unavailable";
  return (basis === "recorded" ? "Recorded" : "Illustrative") +
    (provenanceOnly(c) ? " · provenance only" : " bindings");
}

export function currentModel(c: CheckView) {
  return c.freshness === "current" ? c.result?.native : undefined;
}

export function executionSettings(c: CheckView) {
  const n = currentModel(c);
  if (!n) return;
  return {
    initializer: n.init,
    next: n.next,
    terminal: n.terminal ?? "None",
    deadlock: n.deadlock ? "Enabled" : "Disabled",
  };
}

// A model name is local to its specification. Two checks can share the
// declaration and still supply different bindings, traces or search limits.
export function sharedSpecification(check: CheckView, checks: CheckView[]) {
  const same: CheckView[] = [], others: CheckView[] = [];
  for (const c of checks) {
    if (c.address === check.address || c.spec !== check.spec) continue;
    (check.model === c.model && check.extension === c.extension ? same : others).push(c);
  }
  return {same, others};
}

export function modelDetailsLabel(check: CheckView) {
  if (!check.result?.native) return "Unavailable";
  return check.freshness === "current" ? "Inspect model" : "Previous run only";
}

export function comparisonChecks(study: InvestigationView) {
  const checks = [...study.references, ...study.checks];
  const baseline = checks.findIndex(c => c.address === study.baseline);
  if (baseline > 0) checks.unshift(...checks.splice(baseline,1));
  return checks;
}

export function alternative(study: InvestigationView, ref: string) {
  return study.checks.find(c => c.id === ref) ?? study.references.find(c => c.address === ref);
}

export function matchingGroups(study: InvestigationView, selected: CheckView[]) {
  return (study.groups ?? []).filter(g => selected.length > 0 && selected.every(c =>
    g.alternatives.some(a => alternative(study, a.check)?.address === c.address)));
}

// A group may name the same selection differently in a different study.
// Only lift a pair of distinct, unambiguous alternatives into the headings.
export function comparisonHeadings(study: InvestigationView, selected: CheckView[]) {
  const groups = matchingGroups(study,selected);
  const group = groups.length === 1 && selected.length === 2 ? groups[0] : undefined;
  const changes = selected.map(c => group?.alternatives.find(a => alternative(study,a.check)?.address === c.address)?.change);
  const named = changes.every(Boolean) && new Set(changes).size === 2;
  const common = named && selected[0].title === selected[1].title ? selected[0].title : undefined;
  return {
    group:named ? group : undefined, common,
    columns:selected.map((c,i) => ({check:c, change:named ? changes[i] : undefined, title:common ? undefined : c.title})),
  };
}

export function pair(study: InvestigationView, params: URLSearchParams): CheckView[] {
  const all = comparisonChecks(study);
  if (all.length < 2) return all;
  const left = all.find(c => c.address === params.get("left")) ?? all[0];
  const right = all.find(c => c !== left && c.address === params.get("right"))
    ?? study.checks.find(c => c !== left) ?? all.find(c => c !== left)!;
  return [left, right];
}
