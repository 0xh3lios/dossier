import { modelPath } from "../src/structure.ts";
import { propositionPath,rulePath,passageState,ruleStatus } from "../src/propositions.ts";
import { describeRelationship, relationshipPath } from "../src/relationships.ts";
import type { Navigation, Outline } from "../src/navigation.ts";
import type { RelationshipView } from "../src/relationships.ts";
import type { BehaviorView, Catalog, CheckView, DossierView, EvidenceView, GuidanceView, InvestigationView, ModuleView } from "../src/types.ts";

export const collections = ["Dossiers", "Investigations", "Guidance", "Changes"] as const;
export type Collection = typeof collections[number];
type Owner = { dossier: DossierView; section: ModuleView; behavior: BehaviorView };
type NodeFields = {
  path: string;
  title: string;
  manifest?: string;
  guidance: string[];
  parent?: Page;
  children: Page[];
};
type Item =
  | { kind: "collection"; collection: Collection }
  | { kind: "dossier"; dossier: DossierView; folders: string[]; participation: BehaviorView[] }
  | { kind: "section"; dossier: DossierView; section: ModuleView }
  | ({ kind: "behavior" } & Owner)
  | { kind: "investigation"; investigation: InvestigationView }
  | { kind: "evidence"; fact: EvidenceView }
  | { kind: "guidance"; entry: GuidanceView }
  | { kind: "check"; check: CheckView; owner: BehaviorView | InvestigationView };
export type Page = NodeFields & Item;
export type Book = ReturnType<typeof organize>;

export function hitPath({address}: {kind?: string; address: string}) {
  const target = modelPath(address);
  if (target) {
    const params = new URLSearchParams({view:"models"});
    if (target.kind === "components") params.set("component",target.id);
    else params.set("environment",target.id);
    if (target.operation) params.set("operation",target.operation);
    return "#/dossiers/" + target.owner + "?" + params;
  }
  const rule = rulePath(address);
  if (rule) return "#/dossiers/" + rule.owner + "?view=implementation&rule=" + encodeURIComponent(rule.run + "/" + rule.name);
  const passage = propositionPath(address);
  if (passage) return "#/dossiers/" + passage.behavior + "?proposition=" + passage.id;
  const link = relationshipPath(address);
  if (link) return "#/dossiers/" + link.behavior + "?relationship=" + link.id;
  if (address.startsWith("guidance/") || address.startsWith("investigations/")) return "#/" + address;
  return "#/dossiers/" + address;
}
export const checkPath = (check: CheckView) => hitPath(check);
export const addressOf = (page: Page) => page.path.replace(/^#\/(dossiers\/)?/, "");
export function byFolder<T extends {manifest?: string}>(items: T[]) {
  const groups = new Map<string | undefined, T[]>();
  for (const item of items) {
    const key = item.manifest?.split("/").slice(0, -2).join("/");
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }
  return groups;
}

// The outcome belongs to the selection. A proposition can cite several selections.
export const recordNoun = (kind: Page["kind"]) => kind === "check" ? "Spock check" : kind === "section" ? "module" : kind;
export function recordGroup(kind: Page["kind"]) {
  const noun = recordNoun(kind);
  return noun.charAt(0).toUpperCase() + noun.slice(1) + (kind === "guidance" || kind === "evidence" ? "" : "s");
}

export const statusName = (value: string) =>
  ({review: "Needs review", linked: "Reviewed", challenged: "Challenged", ready: "Ready", draft: "Draft", "model-only": "Model only"} as Record<string, string>)[value] ?? value;
export const modelStatus = (check: CheckView) =>
  check.freshness === "current" ? check.result?.status ?? "unrun" : check.freshness;
export const changed = (c: CheckView) => c.freshness === "stale" || c.applicability.status === "review";

export function hitLabel({kind, status, applicability}: {kind: string; status?: string; applicability?: string}) {
  if (kind === "behavior" && status === "unchecked") return "Behavior · no Spock checks";
  if (kind === "section") return "Module";
  if (kind === "component") return "Model component";
  if (kind === "operation") return status === "located" ? "Spock operation" : "Modeled operation";
  if (kind === "environment") return "Execution environment" + (status === "review" ? " · Needs review" : "");
  if (kind === "proposition") return "Proposition · " + statusName(status ?? "open");
  if (kind === "certora") return "Certora · " + statusName(status ?? "review");
  if (kind === "check") return "Spock check · " + status + (applicability === "review" ? " · Needs review" : "");
  return [kind, status && statusName(status)].filter(Boolean).join(" · ");
}
export function recordLabel(page: {type: "Check"; record: CheckView}) {
  const c = page.record;
  return hitLabel({kind: "check", status: modelStatus(c), applicability: c.applicability.status});
}

// Paths carry the logical address. Folders only group the records within a collection.
export function organize(catalog: Catalog & { navigation?: Navigation; focus?: string }) {
  const homes = new Map<string, string[]>();
  function order(outline: Outline, path: string[]) {
    for (const id of outline.dossiers) homes.set(id, path);
    for (const group of outline.groups) order(group, [...path, group.title]);
  }
  if (catalog.navigation) order(catalog.navigation, []);
  const pages = new Map<string, Page>();
  const roots: Page[] = [];
  const checks: CheckView[] = [];
  const behaviors: BehaviorView[] = [];
  const relationships = new Map<string, RelationshipView>();
  const citations = new Map<string, InvestigationView[]>();
  function add(item: Item, record: {title: string; id: string; guidance?: string[]; manifest?: string}, parent?: Page, route?: string) {
    const path = route ?? (parent?.path ?? "#") + "/" + record.id;
    const page: Page = {
      ...item, title: record.title, parent, path, children: [], manifest: record.manifest ?? parent?.manifest,
      guidance: [...new Set([...(record.guidance ?? []), ...(parent?.guidance ?? [])])],
    };
    (parent?.children ?? roots).push(page);
    pages.set(path, page);
    return page;
  }
  function addChecks(owner: BehaviorView | InvestigationView, parent: Page) {
    for (const check of owner.checks) {
      add({kind: "check", check, owner}, check, parent);
      checks.push(check);
    }
  }
  for (const collection of collections) add({kind: "collection", collection}, {id: collection.toLowerCase(), title: collection});
  for (const dossier of catalog.dossiers) {
    const d = add({kind: "dossier", dossier, folders: homes.get(dossier.id) ?? [], participation: []}, dossier, roots[0]);
    for (const section of dossier.modules) {
      const m = add({kind: "section", section, dossier}, section, d);
      for (const behavior of section.behaviors) {
        behaviors.push(behavior);
        for (const row of behavior.relationships ?? []) {
          const link = describeRelationship(dossier, behavior, row);
          relationships.set(link.address, link);
        }
        addChecks(behavior, add({kind: "behavior", behavior, section, dossier}, behavior, m));
      }
    }
    for (const fact of catalog.evidence ?? []) if (fact.owner === dossier.id) {
      add({kind:"evidence", fact}, fact, d, hitPath(fact));
    }
  }
  // A focused dossier can consume a fact from another owner without
  // importing the rest of that owner's behaviors into this book.
  if (catalog.focus) for (const fact of catalog.evidence ?? []) {
    if (fact.owner !== catalog.focus && roots[0].children[0]) add({kind:"evidence",fact},fact,roots[0].children[0],hitPath(fact));
  }
  if (homes.size) {
    const rank = new Map([...homes.keys()].map((id, i) => ["#/dossiers/" + id, i]));
    roots[0].children.sort((a,b) => (rank.get(a.path) ?? rank.size) - (rank.get(b.path) ?? rank.size));
  }
  for (const behavior of behaviors) {
    for (const name of new Set(behavior.participants)) {
      const page = pages.get("#/dossiers/" + name);
      if (page?.kind === "dossier" && !behavior.address.startsWith(name + "/")) page.participation.push(behavior);
    }
  }
  for (const investigation of catalog.investigations) {
    addChecks(investigation, add({kind: "investigation", investigation}, investigation, roots[1]));
    for (const ref of investigation.references) {
      const users = citations.get(ref.address) ?? [];
      users.push(investigation);
      citations.set(ref.address, users);
    }
  }
  const guidance = catalog.guidance ?? [];
  // Folders are navigable views. Leaf URLs and citations always use the
  // workspace-wide ID, including when an entry is filed several levels deep.
  for (const entry of guidance) {
    let parent = roots[2];
    const parts = entry.manifest?.replace(/^(dossiers\/)?guidance\//, "").split("/").slice(0,-2) ?? [];
    let path = "#/guidance/folder";
    for (const id of parts) {
      path += "/" + encodeURIComponent(id);
      const title = id.charAt(0).toUpperCase() + id.slice(1).replace(/[-_]+/g," ");
      parent = pages.get(path) ?? add({kind: "collection", collection: "Guidance"}, {id, title}, parent, path);
    }
    add({kind: "guidance", entry}, entry, parent, "#/guidance/" + entry.id);
  }
  for (const page of pages.values()) {
    if (page.kind !== "collection" || page.collection !== "Guidance") continue;
    const rank = (p: Page) => p.path === "#/guidance/folder/foundations" ? 0 : p.kind === "collection" ? 1 : 2;
    page.children.sort((a,b) => rank(a) - rank(b) || a.title.localeCompare(b.title));
  }
  const waiting = guidance.filter(g => g.status !== "ready");
  const pending = (page?: Page) => page?.guidance.some(id => {
    const record = pages.get("#/guidance/" + id);
    return record?.kind !== "guidance" || record.entry.status !== "ready";
  }) ?? false;
  const reviews = new Map<string, {id:string;statement:string}[]>();
  for (const page of pages.values()) {
    if (page.kind !== "behavior") continue;
    const {behavior:b,dossier:d} = page;
    const items = b.propositions?.filter(p => passageState(d,b,catalog.evidence ?? [],p) === "review");
    if (items?.length) reviews.set(page.path,items);
  }
  const affected = (b: BehaviorView) => b.checks.some(changed) || reviews.has(hitPath(b)) || pending(pages.get(hitPath(b)));
  const impacted = checks.filter(changed);
  const studies = catalog.investigations.filter(i => i.conclusionStale || i.groupIssues?.length || [...i.references, ...i.checks].some(changed)
    || pending(pages.get("#/investigations/" + i.id)));
  const open = checks.filter(c => !changed(c) && (c.applicability.status === "unassessed" ||
    ["unrun", "error", "inconclusive"].includes(modelStatus(c))));
  const attention = new Set([
    ...reviews.keys(),
    ...catalog.dossiers.filter(d => d.certora?.some(run => run.changed.length ||
      run.rules.some(r => !["verified","violated"].includes(ruleStatus(run,r))))).map(d => "#/dossiers/" + d.id),
    ...(catalog.evidence ?? []).filter(v => !["proved","calculated","executed"].includes(v.status)).map(hitPath),
    ...[...impacted, ...open].map(checkPath),
    ...studies.map(i => "#/investigations/" + i.id),
    ...waiting.filter(g => g.status === "review" || g.usedBy.length).map(g => "#/guidance/" + g.id),
  ]);
  const alerts = attention.size;
  const uses = (list: CheckView[]) => [...new Set(list.flatMap(c => citations.get(c.address) ?? []))];
  const sourceFor = (c: CheckView) => {
    const page = pages.get(checkPath(c));
    return page?.kind === "check" && "sources" in page.owner ? page.owner.sources : undefined;
  };
  function resolve(path: string) {
    const page = pages.get(path === "#/changes/recent" ? "#/changes" : path || "#/dossiers");
    return page?.kind === "collection" && page.collection !== "Guidance" && page.children.length === 1 ? page.children[0] : page;
  }
  return {catalog, pages, roots, checks, reviews, behaviors, relationships, waiting, pending, affected, impacted, studies, alerts, attention, uses, sourceFor, resolve};
}
