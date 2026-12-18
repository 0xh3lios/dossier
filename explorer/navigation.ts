import { passages, stateOf } from "./reading.ts";
import { currentModel, inputBasis, linkedConditions } from "./views.ts";
import { addressOf, type Book, type Page } from "./reader.ts";

export type Filters = { text: string; type: string; status: string };
export const emptyFilters: Filters = { text: "", type: "", status: "" };

export function recordCount(page: Page): number {
  return page.kind === "collection" ? page.children.reduce((sum, p) => sum + recordCount(p), 0) : 1;
}

export function within(page: Page | undefined, ancestor: Page) {
  for (let current = page; current; current = current.parent) {
    if (current.path === ancestor.path) return true;
  }
  return false;
}

// These folders are disclosures, never addresses or extra records. The full
// reading order is assigned before filtering, so matching a leaf keeps its home.
export function navigationRows(items: Page[], depth = 0) {
  const records: Page[] = [];
  const folders = new Map<string, Page[]>();
  for (const item of items) {
    const title = item.kind === "dossier" ? item.folders[depth]
      : item.kind === "evidence" && !depth ? "Evidence" : undefined;
    if (!title) records.push(item);
    else {
      if (!folders.has(title)) folders.set(title, []);
      folders.get(title)!.push(item);
    }
  }
  return {records, folders};
}

export function guidanceEntries(page: Page): Extract<Page, {kind: "guidance"}>[] {
  if (page.kind === "guidance") return [page];
  if (page.kind !== "collection") return [];
  // Direct entries have no folder heading in this view. Keep them above the first subfolder.
  const direct = page.children.filter(child => child.kind === "guidance");
  const folders = page.children.filter(child => child.kind === "collection");
  return [...direct, ...folders.flatMap(guidanceEntries)];
}

// Filter a view of the navigation tree. The underlying book keeps every
// citation, source and result available, even when its row is filtered out.
export function filterTree(book: Book, root: Page, filters: Filters) {
  const {type, status} = filters;
  const words = filters.text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length && !type && !status) return root;

  function include(p: Page): boolean {
    if (p.kind === "evidence") return !status || status === "review" && book.attention.has(p.path);
    if (p.kind === "guidance") return (!type || p.entry.kind === type) && (!status || p.entry.status === status);
    if (p.kind === "investigation") {
      const i = p.investigation;
      const finding = i.conclusionStale ? "withdrawn" : i.conclusion ? "retained" : "open";
      return !status || status === finding;
    }
    if (p.kind === "check" && root.path === "#/dossiers" && status && status !== "review") {
      return status === "trace" ? p.check.mode === "trace" : inputBasis(p.check) === status;
    }
    if (p.kind === "dossier") return !type || type === p.dossier.kind;
    if (p.kind === "behavior" && status) {
      if (status === "unchecked") return !p.behavior.checks.length;
      if (status === "open") return !passages(p.behavior).length || passages(p.behavior).some(s =>
        stateOf(p.dossier,p.behavior,book.catalog.evidence ?? [],s) !== "documented");
      if (status === "review") return book.affected(p.behavior);
      return p.children.some(include);
    }
    return true;
  }

  function visit(page: Page, inherited: string): Page[] {
    if (!include(page)) return [];
    const goal = page.kind === "dossier" ? page.dossier.coverageGoal : page.kind === "section" ? page.section.coverageGoal : undefined;
    const extra = goal ? [goal.target, ...goal.remaining] :
      page.kind === "evidence" ? [page.fact.statement, page.fact.kind, page.fact.kind === "theorem" ? page.fact.declaration : page.fact.output] :
      page.kind === "guidance" ? [page.entry.owner,page.entry.summary] :
      page.kind === "behavior" ? [...passages(page.behavior).map(p => p.statement), ...page.behavior.participants ?? [], ...linkedConditions(page.dossier, page.behavior.address).map(c=>c.title)] :
      page.kind === "check" ? [
        page.check.model, page.check.spec, page.check.extension, page.check.mapping, inputBasis(page.check),
        currentModel(page.check)?.init, currentModel(page.check)?.next, currentModel(page.check)?.terminal,
        ...currentModel(page.check)?.properties.map(p=>p.name) ?? [],
        ...currentModel(page.check)?.actions.map(a=>a.name) ?? [],
      ] :
      page.kind === "investigation" ? [page.investigation.objective] : [];
    const haystack = words.length ? [inherited, page.title, addressOf(page), page.manifest,
      page.kind === "dossier" ? page.folders.join(" ") : "", ...extra].join(" ").toLowerCase() : "";
    const children = page.children.flatMap(child => visit(child, haystack));
    if (!children.length) {
      if (page.kind === "collection" || status && (page.kind === "dossier" || page.kind === "section")) return [];
      if (!words.every(word => haystack.includes(word))) return [];
    }
    return [{...page, children}];
  }

  return {...root, children: root.children.flatMap(child => visit(child, ""))};
}

export function visibleCollection(root: Page, page: Page): Page {
  if (page.kind !== "collection") return page;
  function find(item: Page): Page | undefined {
    if (item.path === page.path) return item;
    for (const child of item.children) {
      if (child.kind !== "collection") continue;
      const match = find(child);
      if (match) return match;
    }
  }
  return find(root) ?? {...page, children: []};
}
