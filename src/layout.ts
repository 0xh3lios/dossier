import { existsSync, lstatSync, readdirSync } from "node:fs";
import { join, posix, relative, resolve } from "node:path";
import { json, local, read, resolveFile, watch } from "./files.ts";
import { slug } from "./schema.ts";

export const workspaceFile = "dossiers/workspace.json";
export const defaultGuidanceGroup = "foundations";
export type Layout = {
  configured: boolean;
  collections: string[];
  guidance: string;
  locations: Map<string, string>;
};

const reserved = /^(guidance|results|assessments)$/i;
function allowed(part: string, guidance = false) {
  return !part.startsWith(".") && !/[\\:\x00-\x1f#*?\[\]{}]/.test(part) &&
    !/^node_modules$/i.test(part) && !reserved.test(part) &&
    !(guidance && /^(entry|review)\.json$/i.test(part));
}

function segments(path: string, pattern = false) {
  const parts = local(path).split("/");
  if (parts.some(p => !allowed(p) && !(pattern && p === "*"))) {
    throw new Error("Invalid collection path: " + path);
  }
  return parts;
}

// A pre-0.5 project may put its own manifest at the collection root.
// A flat scan would silently show no work and let new writes mix formats.
export function checkRoot(root: string) {
  for (const name of ["dossier.json", "investigation.json"]) {
    const file = "dossiers/" + name;
    if (existsSync(resolveFile(root, file))) {
      throw new Error("Incompatible workspace: " + file + " occupies the collection root. " +
        "Use --root with a separate project or plan an explicit migration. See docs/how-to/workspace.md.");
    }
  }
}

// Reject intersections before they depend on which modules have been created.
export function configuration(root: string): string[] | undefined {
  checkRoot(root);
  if (!existsSync(resolveFile(root, workspaceFile))) return;
  const data = json(read(root, workspaceFile), workspaceFile) as { version?: unknown; collections?: unknown };
  if (data?.version !== 1 || !Array.isArray(data.collections) ||
      Object.keys(data).some(key => key !== "version" && key !== "collections")) {
    throw new Error(workspaceFile + " requires version 1 and a collections array");
  }
  const roots = ["dossiers"];
  for (const pattern of data.collections) {
    if (typeof pattern !== "string" || !pattern.trim()) throw new Error("Expected a collection path in " + workspaceFile);
    const parts = segments(pattern, true);
    for (const previous of roots) {
      const other = previous.split("/");
      if (parts.every((p, i) => !other[i] || p === "*" || other[i] === "*" || p.toLowerCase() === other[i].toLowerCase())) {
        throw new Error("Overlapping collections: " + previous + " and " + pattern);
      }
    }
    roots.push(pattern);
  }
  return roots;
}

// Return the concrete collection matching a group, including groups yet to be created.
export function collectionFor(collections: string[], parent: string) {
  const parts = segments(parent);
  for (const pattern of collections) {
    const prefix = pattern.split("/");
    if (parts.length >= prefix.length && prefix.every((p, i) => p === "*" || p === parts[i])) {
      return parts.slice(0, prefix.length).join("/");
    }
  }
  throw new Error("Outside configured collections: " + parent);
}

// The shared library is separate from dossier collections. Existing entries
// directly below it remain readable, but new entries need a concrete group.
export function checkGuidancePath(library: string, parent: string, id: string) {
  const prefix = library + "/";
  if (!parent.startsWith(prefix) || parent === prefix) {
    throw new Error("Choose a guidance folder below " + prefix + " with --in");
  }
  const parts = local(parent.slice(prefix.length)).split("/");
  if (!allowed(id) || parts.some(part => !allowed(part, true))) {
    throw new Error("Invalid guidance path: " + parent + "/" + id);
  }
}

function children(root: string, parent: string) {
  const dir = resolveFile(root, parent);
  watch(root, parent);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
}

// Check each literal step without following links. Wildcards enumerate just
// the immediate children of an already selected directory.
function inspect(root: string, path: string) {
  watch(root, path);
  return lstatSync(join(root, path), { throwIfNoEntry: false });
}

export function nestedWorkspace(root: string, dir: string) {
  return inspect(root, dir + "/dossiers")?.isDirectory() && existsSync(resolveFile(root, dir + "/" + workspaceFile));
}

function expand(root: string, pattern: string): string[] {
  let parents = [""];
  for (const part of pattern.split("/")) {
    parents = parents.flatMap(parent => {
      if (parent && nestedWorkspace(root, parent)) return [];
      if (part === "*") {
        // A leading wildcard would overlap the central collection.
        return children(root, parent).filter(c => c.isDirectory() && allowed(c.name)).map(c => parent + "/" + c.name);
      }
      const path = parent ? parent + "/" + part : part;
      const stat = inspect(root, path);
      if (!stat || stat.isSymbolicLink()) return [];
      if (!stat.isDirectory()) throw new Error("Expected a collection directory: " + path);
      return [path];
    });
  }
  return parents;
}

export function discover(root: string, configured = configuration(root)): Layout {
  const locations = new Map<string, string>();
  const guidance = configured ? "dossiers/guidance" : "guidance";
  function add(dir: string, file: string) {
    const id = slug(posix.basename(dir));
    const manifest = dir + "/" + file;
    const kind = file === "dossier.json" ? "dossier" : file === "entry.json" ? "guidance" : "investigation";
    if (kind === "dossier" && (id === "investigations" || id === "guidance" || id === "evidence")) {
      throw new Error("Reserved dossier id: " + id);
    }
    const key = kind === "dossier" ? id : (kind === "guidance" ? "guidance/" : "investigations/") + id;
    const previous = locations.get(key);
    if (previous) throw new Error("Duplicate " + kind + " id " + id + ": " + previous + " and " + manifest);
    locations.set(key, manifest);
  }

  function flat(parent: string, file: string) {
    for (const child of children(root, parent)) {
      if (!child.isDirectory() || child.name.startsWith(".") || child.name === "node_modules") continue;
      const dir = parent + "/" + child.name;
      if (existsSync(resolveFile(root, dir + "/" + file))) add(dir, file);
    }
  }

  function walk(dir: string, collection: string) {
    const entries = children(root, dir);
    // Frozen workspaces own their own inventory, even inside another collection.
    if (dir !== "dossiers" && entries.some(e => e.name === "dossiers" && e.isDirectory()) && nestedWorkspace(root, dir)) return;
    const manifests = entries.filter(e => collection === guidance
      ? e.name === "entry.json"
      : e.name === "dossier.json" || e.name === "investigation.json");
    if (manifests.length) {
      if (dir === collection) throw new Error("Place records below the collection: " + dir);
      if (manifests.length > 1) throw new Error("Both dossier.json and investigation.json in " + dir);
      if (!manifests[0].isSymbolicLink()) add(dir, manifests[0].name);
      return;
    }
    for (const child of entries) {
      if (!child.isDirectory()) continue;
      const path = dir + "/" + child.name;
      // The flat library accepted these names as IDs. Never descend through
      // them as groups or hide an existing entry during initialization.
      const legacy = dir === guidance && reserved.test(child.name) && inspect(root, path + "/entry.json")?.isFile();
      if (allowed(child.name, collection === guidance) || legacy) walk(path, collection);
    }
  }

  walk(guidance, guidance);
  if (configured) {
    for (const pattern of configured) for (const collection of expand(root, pattern)) walk(collection, collection);
  } else {
    flat("dossiers", "dossier.json");
    flat("investigations", "investigation.json");
  }
  return { configured: !!configured, collections: configured ?? ["dossiers"], guidance, locations };
}

// A path selects a discovered owner. It never grants access to an arbitrary file.
export function dossierId(root: string, selector: string) {
  const path = relative(root, resolve(root, selector));
  for (const [id, manifest] of discover(root).locations) {
    if (id.includes("/")) continue;
    if (selector === id || path === manifest || path === posix.dirname(manifest)) return id;
  }
  throw new Error("Unknown dossier: " + selector + ". Use its ID or a dossier folder inside --root.");
}
