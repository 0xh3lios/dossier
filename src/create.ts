import { existsSync, lstatSync, mkdirSync } from "node:fs";
import { posix } from "node:path";
import { ensureIgnored, pretty, resolveFile, write } from "./files.ts";
import { checkGuidancePath, collectionFor, defaultGuidanceGroup, discover, nestedWorkspace, workspaceFile } from "./layout.ts";
import { dossier, heading, investigation, slug } from "./schema.ts";
import { load } from "./workspace.ts";
import { blankEntry } from "./guidance.ts";

export function init(root: string) {
  const before = discover(root);
  if (!before.configured) {
    const after = discover(root, ["dossiers"]);
    for (const [key, path] of before.locations) {
      if (after.locations.get(key) !== path) {
        throw new Error("Initialization would hide " + path + ". Move standalone guidance and investigations under dossiers/ first.");
      }
    }
  }
  const dirs = ["dossiers/guidance/" + defaultGuidanceGroup, "dossiers/investigations"].map(dir => resolveFile(root, dir));
  if (nestedWorkspace(root, "dossiers/guidance")) throw new Error("Nested workspace at dossiers/guidance");
  for (const dir of dirs) {
    if (existsSync(dir) && !lstatSync(dir).isDirectory()) throw new Error("Expected a directory: " + dir);
  }
  ensureIgnored(root);
  for (const dir of dirs) mkdirSync(dir, { recursive: true });
  if (!before.configured) write(root, workspaceFile, pretty({ version: 1, collections: [] }));
}

type Draft = { title?: string; parent?: string; objective?: string; question?: string; baseline?: string };

export function draft(root: string, kind: string, name: string, options: Draft = {}) {
  const id = slug(name);
  const { parent, baseline, objective, question } = options;
  const label = id.replace(/[-_]+/g, " ").trim();
  const title = heading(options.title ?? label[0].toUpperCase() + label.slice(1), kind + " title");
  const layout = discover(root);
  const study = kind === "investigation";
  const guidance = kind === "guidance";
  if (!study && !guidance && kind !== "codebase" && kind !== "system") {
    throw new Error("Choose guidance, codebase, system or investigation");
  }
  if (!study && (baseline || objective || question)) throw new Error("Only investigations accept a baseline, objective or original question");
  if (!study && !guidance && (id === "guidance" || id === "evidence" || id === "investigations")) throw new Error("Reserved dossier id: " + id);
  if (parent !== undefined && !guidance && !layout.configured) {
    throw new Error("--in for a dossier or investigation requires " + workspaceFile);
  }
  const key = (guidance ? "guidance/" : study ? "investigations/" : "") + id;
  const used = layout.locations.get(key);
  if (used) throw new Error("Already exists: " + used);
  const investigations = layout.configured ? "dossiers/investigations" : "investigations";
  const folder = parent ?? (guidance ? layout.guidance + "/" + defaultGuidanceGroup : study ? investigations : "dossiers");
  const dir = folder + "/" + id;
  if (guidance) checkGuidancePath(layout.guidance, folder, id);
  if (existsSync(resolveFile(root, dir))) throw new Error("Already exists: " + dir);
  if (layout.configured || guidance) {
    const collection = guidance ? layout.guidance : collectionFor(layout.collections, folder);
    if (!guidance) collectionFor(layout.collections, dir);
    const manifests = guidance ? ["entry.json"] : ["dossier.json", "investigation.json"];
    for (let p = folder; p !== "."; p = posix.dirname(p)) {
      // Creating a directory at the workspace marker would also hide the record.
      if (p.toLowerCase().endsWith("/" + workspaceFile) || nestedWorkspace(root, p)) {
        throw new Error("Cannot create a record inside a nested workspace: " + p);
      }
      if (p.startsWith(collection + "/") && manifests.some(file => existsSync(resolveFile(root, p + "/" + file)))) {
        throw new Error("Cannot create a record inside another record: " + p);
      }
    }
  }
  if (study && objective === undefined) throw new Error("Use --objective to describe the decision or comparison. See docs/how-to/write.md.");
  if (study && baseline && (baseline.startsWith("investigations/") || !load(root, layout).plans.has(baseline))) {
    throw new Error("Unknown dossier check: " + baseline);
  }
  const path = dir + (guidance ? "/entry.json" : study ? "/investigation.json" : "/dossier.json");
  const data = guidance ? blankEntry(title) : study
    ? investigation({ title, objective, question, baseline, checks: [] })
    : dossier({ kind, title, revision: "unrecorded", summary: "Scope pending", modules: [] });
  return {path, record:data};
}

export function create(root: string, kind: string, name: string, options: Draft = {}): string {
  const {path, record} = draft(root, kind, name, options);
  write(root, path, pretty(record));
  return path;
}
