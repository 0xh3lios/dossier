import { existsSync } from "node:fs";
import { json, read, resolveFile } from "./files.ts";
import type { DossierView } from "./types.ts";

export const navigationFile = "dossiers/navigation.json";
export type Outline = { dossiers: string[]; groups: Group[] };
export type Group = Outline & { title: string };
export type Navigation = Outline & {
  file: string;
  mode: "curated" | "folders";
  issues: string[];
};
type Entry = Pick<DossierView, "id" | "manifest" | "title">;

// Keep navigation downstream of discovery. No path or ID in the outline can
// open a file, add a record, remove a record or change its logical address.
function curated(value: unknown, entries: Entry[]): Navigation {
  const issues: string[] = [];
  const known = new Set(entries.map(d => d.id));
  const placed = new Map<string, string>();
  function group(input: unknown, location: string, root = false): Group {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Expected a group at " + location);
    const row = input as Record<string, unknown>;
    const keys = [root ? "version" : "title", "groups", "dossiers"];
    for (const key of Object.keys(row)) if (!keys.includes(key)) throw Error("Unexpected field " + location + "." + key);
    if (root && row.version !== 1) throw Error("Expected navigation version 1");
    const title = root ? "Dossiers" : row.title;
    if (typeof title !== "string" || !title.trim() || title.trim() !== title || /[\x00-\x1f]/.test(title)) {
      throw Error("Expected a readable title at " + location);
    }
    const {groups = [], dossiers = []} = row;
    if (!Array.isArray(groups) || !Array.isArray(dossiers)) throw Error("Expected arrays for groups and dossiers at " + location);
    if (!groups.length && !dossiers.length) issues.push("Empty group at " + location);
    const ids: string[] = [];
    for (const id of dossiers) {
      if (typeof id !== "string" || !id.trim()) throw Error("Expected a dossier ID at " + location);
      if (!known.has(id)) issues.push("Unknown dossier " + id + " at " + location);
      else if (placed.has(id)) issues.push("Duplicate dossier " + id + " at " + location + " and " + placed.get(id));
      else {
        placed.set(id, location);
        ids.push(id);
      }
    }
    const names = new Set(root ? ["unfiled"] : []);
    const children = groups.map((child, i) => {
      const nested = group(child, location + ".groups[" + i + "]");
      const name = nested.title.toLowerCase();
      if (names.has(name)) throw Error("Duplicate or reserved group title “" + nested.title + "” at " + location);
      names.add(name);
      return nested;
    }).filter(g => g.groups.length || g.dossiers.length);
    return {title, groups:children, dossiers:ids};
  }
  const {groups, dossiers} = group(value, navigationFile, true);
  const unfiled = [...known].filter(id => !placed.has(id)).sort();
  if (unfiled.length) {
    issues.push("Unfiled dossiers: " + unfiled.join(", "));
    groups.push({title:"Unfiled", groups:[], dossiers:unfiled});
  }
  return {file:navigationFile, mode:"curated", issues, groups, dossiers};
}

// Omit the leaf ID and collection markers. Trim shared scaffolding above
// scattered collections, keeping the parent category and each owner's name.
function folders(entries: Entry[], issues: string[] = []): Navigation {
  const tree: Navigation = {file:navigationFile, mode:"folders", issues, groups:[], dossiers:[]};
  const rows = entries.map(({id, manifest}) => ({id, parts:manifest?.split("/").slice(0, -2) ?? []}));
  const scattered = rows.filter(r => r.parts[0] !== "dossiers").map(r => r.parts);
  let skip = 0;
  while (scattered.length && scattered.every(p => p[skip] === scattered[0][skip] &&
    p[skip + 2] && p[skip + 1] !== "dossiers" && p[skip + 2] !== "dossiers")) skip++;
  for (const {id, parts} of rows.sort((a,b) => a.id.localeCompare(b.id, "en"))) {
    let parent: Outline = tree;
    const path = parts.slice(parts[0] === "dossiers" ? 0 : skip).filter(p => p !== "dossiers");
    for (const [i, part] of path.entries()) {
      const title = i === 0 ? part[0].toUpperCase() + part.slice(1).replace(/[-_]+/g, " ") : part;
      let child = parent.groups.find(g => g.title === title);
      if (!child) {
        child = {title, groups:[], dossiers:[]};
        parent.groups.push(child);
      }
      parent = child;
    }
    parent.dossiers.push(id);
  }
  function sort(node: Outline) {
    node.groups.sort((a,b) => Number(b.title === "Systems") - Number(a.title === "Systems") || a.title.localeCompare(b.title, "en"));
    node.groups.forEach(sort);
  }
  sort(tree);
  return tree;
}

export function readNavigation(root: string, entries: Entry[]): Navigation {
  try {
    if (!existsSync(resolveFile(root, navigationFile))) return folders(entries);
    return curated(json(read(root, navigationFile), navigationFile), entries);
  } catch (error) {
    return folders(entries, [error instanceof Error ? error.message : String(error)]);
  }
}

export function navigationText(nav: Navigation, entries: Entry[]) {
  const titles = new Map(entries.map(d => [d.id, d.title]));
  const lines = [nav.mode === "curated" ? nav.file : "Folder order (no usable " + nav.file + ")"];
  function visit(node: Outline, indent: string) {
    for (const id of node.dossiers) lines.push(indent + id + "  " + titles.get(id));
    for (const group of node.groups) {
      lines.push(indent + group.title);
      visit(group, indent + "  ");
    }
  }
  visit(nav, "");
  return [...lines, ...nav.issues.map(s => "Review  " + s)].join("\n");
}
