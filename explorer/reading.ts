import type { BehaviorView, CheckView, DossierView, EvidenceView, Proposition, Use } from "../src/types.ts";
import { citedRule, passageState, checksFor, resolveUse, ruleAddress } from "../src/propositions.ts";
import { modelAddress } from "../src/structure.ts";
import type { Page } from "./reader.ts";
import { supportingFiles } from "./evidence.ts";

export type Subject = Extract<Page,{kind:"dossier"|"section"|"behavior"}>;
export type Passage = { behavior: BehaviorView; p: Proposition; use: Use };
export const areas = [["","Behaviors"],["implementation","Code & verification"],["models","Models & proofs"],["operations","Operations"]] as const;

export function revisionName(revision:string) {
  return /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(revision) ? revision.slice(0,12) : revision;
}

export function inventory(page: Subject, all = false) {
  if (!all && page.kind === "behavior") return [page.behavior];
  if (!all && page.kind === "section") return page.section.behaviors;
  return page.dossier.modules.flatMap(m => m.behaviors);
}

export function passageLink(b: BehaviorView, id: string, view?: string, citation?: string) {
  const params = new URLSearchParams();
  if (view) params.set("view",view);
  params.set("proposition",id);
  if (citation) params.set("cite",citation);
  return "#/dossiers/" + b.address + "?" + params;
}

// The same address drives the breadcrumb, the evidence view and Connections.
// A title projected from an older check retains its native address.
export function subjectSelection(page: Page, params: URLSearchParams):
  {kind:"rule"|"proposition"|"check"|"component"|"operation"|"environment"; address:string; title:string; query:Record<string,string>} | undefined {
  if (page.kind === "dossier" && ["models","connections"].includes(params.get("view") ?? "")) {
    const m = page.dossier.models;
    const e = m?.environments.find(e=>e.id===params.get("environment"));
    if (e) return {kind:"environment",title:e.title,address:modelAddress(page.dossier.id,"environments",e.id),query:{environment:e.id}};
    const c = m?.components.find(c=>c.id===params.get("component"));
    if (c) {
      const address = modelAddress(page.dossier.id,"components",c.id);
      const op = c.operations.find(o=>o.name===params.get("operation"));
      if (op) return {kind:"operation",title:op.title,address:address + "/" + op.name,query:{component:c.id,operation:op.name}};
      if (!params.has("operation")) return {kind:"component",title:c.title,address,query:{component:c.id}};
    }
  }
  const rule = params.get("rule");
  if (page.kind === "dossier" && rule && ["implementation","connections"].includes(params.get("view") ?? "")) {
    const v = citedRule(page.dossier.certora, rule);
    if (v) return {kind:"rule", address:ruleAddress(page.dossier.id,v.run.id,v.rule.name), title:v.rule.title, query:{rule}};
  }
  const proposition = params.get("proposition");
  if (page.kind === "behavior" && proposition) {
    const b = page.behavior;
    const p = passages(b).find(p => p.id === proposition);
    if (p) return {kind:b.propositions ? "proposition" : "check",
      address:b.address + (b.propositions ? "/propositions/" : "/") + p.id,
      title:p.statement, query:{proposition}};
  }
}

export function passages(b: BehaviorView): Proposition[] {
  // Existing checks are still inspectable under their original addresses.
  // This projection makes no independent claim beyond the recorded result.
  return b.propositions ?? b.checks.map(c => ({
    id:c.id, statement:c.title, uses:[{check:c.id, role:"supports",
      basis:(c.applicability.implementation?.status === "linked" ? c.applicability.implementation.basis : undefined) ?? c.boundary ?? "The selected model supplies the result."}],
  }));
}

export const passageGroup = (b: BehaviorView) => b.propositions ? "Propositions" : "Spock checks";
export const passageNumber = (i: number) => String(i + 1).padStart(2, "0");

// A title shown in the absence of a separate statement is still one check.
// Count each kind at its own address, just as search does.
export function inventoryLabel(rows: BehaviorView[]) {
  const props = rows.reduce((n,b) => n + (b.propositions?.length ?? 0), 0);
  const checks = rows.reduce((n,b) => n + b.checks.length, 0);
  const count = (n: number, noun: string) => n + " " + noun + (n === 1 ? "" : "s");
  return [count(rows.length,"behavior"), props && count(props,"proposition"),
    checks && count(checks,"Spock check")].filter(Boolean).join(" · ");
}

export function references(behaviors: BehaviorView[]): Passage[] {
  return behaviors.flatMap(behavior => passages(behavior).flatMap(p => p.uses.map(use => ({behavior,p,use}))));
}
export const usedChecks = checksFor;

export function selectedRows(page: Subject, scope: string | null, selected?: Proposition) {
  if (page.kind !== "behavior" || !selected || scope === "all" || scope === "behavior")
    return inventory(page,scope === "all");
  const b = page.behavior;
  return [{...b, checks:checksFor(b,selected), support:undefined,
    propositions:b.propositions && [selected]}];
}
export function citedFacts(d: DossierView, rows: BehaviorView[], facts: EvidenceView[], whole: boolean) {
  const ids = new Set<string>();
  for (const b of rows) {
    for (const u of [...b.support ?? [],...b.checks.flatMap(c => c.support ?? [])]) ids.add(u.record);
    for (const p of b.propositions ?? []) for (const u of p.uses) if ("fact" in u) ids.add("evidence/" + d.id + "/" + u.fact);
  }
  return facts.filter(f => whole && f.owner === d.id || ids.has(f.address));
}
// A citation changes the order of the evidence within a selection. It cannot
// enlarge that selection, suppress a prerequisite or create a new record.
export function firstCited<T>(items: T[], match: (item:T) => boolean) {
  const i = items.findIndex(match);
  return i < 1 ? items : [items[i],...items.slice(0,i),...items.slice(i+1)];
}

// Visible navigation follows the subject. Keep every route addressable so a
// saved link still explains what is missing if its evidence later disappears.
export function areaSelection(page: Subject, params: URLSearchParams, evidence: EvidenceView[]) {
  const scope = params.get("scope");
  const d = page.dossier;
  const whole = page.kind === "dossier" || scope === "all";
  const b = page.kind === "behavior" ? page.behavior : undefined;
  const p = b && passages(b).find(item => item.id === params.get("proposition"));
  const focused = !!p && !whole && scope !== "behavior";
  const rows = selectedRows(page,scope,p);
  const rule = page.kind === "dossier" && params.get("view") === "implementation" ? params.get("rule") ?? undefined : undefined;
  const cite = params.get("cite");
  const citation = focused && cite && b && p ? p.uses.find(u => {
    const {address,view,result} = readUse(d,b,evidence,p,u);
    return address === cite && (params.get("view") === view ||
      params.get("view") === "operations" && result.kind === "check" && result.check?.snapshot);
  }) : undefined;
  const facts = citedFacts(d,rows,evidence,whole);
  const selected = citation && "fact" in citation ? firstCited(facts,f=>f.address===cite) : facts;
  return {d,rows,whole,focused,rule,citation,sectionId:page.kind === "section" ? page.section.id : undefined,uses:references(rows),facts:selected,
    level:whole ? "dossier" as const : b ? "behavior" as const : "section" as const};
}

export function codeComparisons(rows:BehaviorView[]) {
  return rows.flatMap(b => b.checks.filter(c => c.applicability.implementation || supportingFiles(c,"implementation")?.length));
}

export function localAreas(page: Subject, params: URLSearchParams, evidence: EvidenceView[]) {
  if (page.kind === "dossier" || params.get("scope") === "all") return areas;
  const {rows,facts,uses} = areaSelection(page,params,evidence);
  const has = {
    "":true,
    implementation:rows.some(b => b.sources?.length) || uses.some(({use}) => "rule" in use)
      || facts.some(f => f.kind === "execution") || codeComparisons(rows).length > 0,
    models:rows.some(b => b.checks.length) || facts.some(f => f.kind === "theorem"),
    operations:rows.some(b => b.checks.some(c => c.snapshot)) || facts.some(f => f.kind === "calculation"),
  };
  return areas.filter(([id]) => has[id] || params.get("view") === id);
}

// The behavior shows all its statements. A URL fragment identifies a reading
// position here. Only a focused evidence view narrows the set of tabs.
export function readingScope(page: Subject, params: URLSearchParams) {
  if (page.kind === "behavior" && !params.get("view")) return new URLSearchParams();
  return params;
}

// Moving in the outline preserves the reading area when possible. A new
// subject starts at its own scope without the previous rule or proposition.
export function subjectLink(page: Page, params: URLSearchParams, evidence: EvidenceView[], proposition?: string) {
  const fallback = page.kind === "behavior" && proposition ? passageLink(page.behavior,proposition) : page.path;
  const view = params.get("view");
  if ((view !== "implementation" && view !== "models" && view !== "operations") ||
      (page.kind !== "dossier" && page.kind !== "section" && page.kind !== "behavior")) return fallback;
  const next = new URLSearchParams(proposition ? {proposition} : {});
  if (page.kind !== "dossier" && !localAreas(page,next,evidence).some(([id]) => id === view)) return fallback;
  return page.kind === "behavior" && proposition ? passageLink(page.behavior,proposition,view) : page.path + "?view=" + view;
}

export function groupBy<T>(rows: T[], key: (r:T) => string) {
  const out = new Map<string,T[]>();
  for (const row of rows) {
    const k = key(row);
    if (!out.has(k)) out.set(k,[]);
    out.get(k)!.push(row);
  }
  return [...out];
}

export function checkpointName(c: CheckView) {
  const s = c.observation;
  if (!s) return "Snapshot unavailable";
  const network = s.block?.network;
  return (s.kind === "recorded" ? "Recorded" : "Illustrative") + " · " + (s.block && network ?
    network[0].toUpperCase() + network.slice(1) + " block " + s.block.number.toLocaleString("en-US") : s.asOf);
}

export function stateOf(d: DossierView, b: BehaviorView, facts: EvidenceView[], p: Proposition) {
  if (b.propositions) return passageState(d,b,facts,p);
  const c = b.checks.find(c => c.id === p.id);
  if (!c || c.freshness === "stale" || c.applicability.status === "review") return "review";
  if (c.result?.status === "violated" || c.result?.status === "diverges") return "challenged";
  if (c.freshness === "unrun" || !["holds","matches","proved"].includes(c.result?.status ?? "")) return "open";
  return c.applicability.status === "linked" ? "documented" : "model-only";
}

// A current theorem can still be applied to an old balance. Preserve the
// native result and distinguish a missing citation from a changed premise.
export function readUse(d: DossierView, b: BehaviorView, facts: EvidenceView[], p: Proposition, u: Use) {
  const result = resolveUse(d,b,facts,u);
  const kind = result.kind === "fact" ? result.fact?.kind : result.kind;
  const view = kind === "rule" || kind === "execution" ? "implementation" :
    kind === "calculation" ? "operations" : "models";
  const title = result.kind === "check" ? result.check?.mode === "trace" ? "Spock trace" : "Spock model" :
    result.kind === "rule" ? result.rule?.kind === "invariant" ? "Certora invariant" : "Certora rule" :
    kind === "theorem" ? "Lean theorem" : kind === "execution" ? "Execution test" : kind === "calculation" ? "Calculation" : "Evidence";
  const prior = result.changed.length ? "changed" :
    b.propositions && !result.ready ? "incomplete" :
    b.propositions && passageState(d,b,facts,p) === "review" ? "premise" : undefined;
  const address = result.kind === "check" ? result.check?.address : result.kind === "fact" ? result.fact?.address :
    result.run && result.rule && ruleAddress(d.id,result.run.id,result.rule.name);
  const name = result.kind === "check" ? result.check?.title : result.kind === "fact" ? result.fact?.title : result.rule?.title;
  return {result,view,title,prior,address,name};
}

export const useRole = {supports:"Support", challenges:"Evidence against", assumes:"Premise", illustrates:"Example"};

export function disposition(s: string) {
  return ({review:"Needs review",open:"Open",challenged:"Challenged", "model-only":"Model only"} as Record<string,string>)[s];
}
