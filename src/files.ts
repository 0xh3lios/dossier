import { isUtf8 } from "node:buffer";
import { createHash, randomUUID } from "node:crypto";
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

// One synchronous load shares reads across checks. Record absent files too, so
// adding a result, previously missing input or native import invalidates a snapshot.
export type Stamps = Map<string, string>;
type Reading = {
  root: string;
  stamps: Stamps;
  text: Map<string, string>;
  hashes: Map<string, string>;
  citations: Map<string, string>;
};
let active: Reading | undefined;

export function readOnce<T>(root: string, fn: () => T): { value: T; stamps: Stamps } {
  const previous = active;
  if (active?.root !== root) {
    active = { root, stamps: new Map(), text: new Map(), hashes: new Map(), citations: new Map() };
  }
  const { stamps } = active;
  try { return { value: fn(), stamps }; }
  finally { active = previous; }
}

// Repeated citations use the same pin, checkout and lines within a load.
// The first resolution still watches every dependency, including missing files.
export function citationDigest(root: string, ref: string, compute: () => string): string {
  const cache = active?.root === root ? active.citations : undefined;
  const known = cache?.get(ref);
  if (known) return known;
  const result = compute();
  cache?.set(ref, result);
  return result;
}

// Only digest-named source blobs may appear in the stamp set under .scratch.
// Watching .scratch itself would invalidate the index each time we publish it.
const cache = "dossiers/.scratch/sources/";
function cacheParentSafe(root: string, path: string) {
  if (!/^[a-f0-9]{64}$/.test(path.slice(cache.length))) throw new Error("Invalid source cache path");
  for (const part of ["dossiers", "dossiers/.scratch", "dossiers/.scratch/sources"]) {
    const stat = lstatSync(join(root, part), { throwIfNoEntry: false });
    if (stat && !stat.isDirectory()) return false;
  }
  return true;
}

function stamp(root: string, path: string): string {
  if (path.startsWith(cache) && !cacheParentSafe(root, path)) return "blocked";
  const s = lstatSync(join(root, path), { bigint: true, throwIfNoEntry: false });
  return s ? [s.dev, s.ino, s.mode, s.size, s.mtimeNs, s.ctimeNs].join("/") : "-";
}

export function watch(root: string, path: string): void {
  if (active?.root === root && !active.stamps.has(path)) active.stamps.set(path, stamp(root, path));
}

export function changedPath(root: string, stamps: Stamps): string | undefined {
  for (const [path, expected] of stamps) {
    if (path && path !== "." && !path.startsWith(cache)) local(path);
    if (stamp(root, path) !== expected) return path || ".";
  }
}

export function rootPath(path: string): string {
  const root = realpathSync(resolve(path));
  if (!lstatSync(root).isDirectory()) throw new Error("Expected a workspace directory");
  return root;
}

export function local(name: string): string {
  if (!name || /[\\:\x00-\x1f#]/.test(name) ||
      name.split("/").some(p => !p || p.startsWith(".") || p === "node_modules")) {
    throw new Error("Use a relative workspace path with no hidden segments: " + name);
  }
  return name;
}

// Check intermediate directories on writes too.
export function resolveFile(root: string, path: string): string {
  const parts = local(path).split("/");
  let file = root;
  let current = "";
  for (const part of parts) {
    file = join(file, part);
    current = current ? current + "/" + part : part;
    watch(root, current);
    if (lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new Error("Workspace links are unsupported: " + path);
    }
  }
  return file;
}

export function ensureIgnored(root: string) {
  const dir = resolveFile(root, "dossiers");
  const path = join(dir, ".gitignore");
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat && !stat.isFile()) throw new Error("Expected a regular file at dossiers/.gitignore");
  const text = stat ? readFileSync(path, "utf8") : "";
  if (!text.split(/\r?\n/).includes("/.scratch/")) {
    mkdirSync(dir, { recursive: true });
    appendFileSync(path, (text && !text.endsWith("\n") ? "\n" : "") + "/.scratch/\n");
  }
}

export function sourceBlob(root: string, sha256: string) {
  const location = cache + sha256;
  watch(root, location);
  if (!cacheParentSafe(root, location)) throw new Error("Expected local directories under " + cache);
  const file = join(root, location);
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (stat && !stat.isFile()) throw new Error("Expected a regular file at " + location);
  return { location, file, exists: !!stat };
}

function readText(root: string, path: string, blob?: string): string {
  const texts = active?.root === root ? active.text : undefined;
  const existing = texts?.get(path);
  if (existing !== undefined) return existing;
  const file = blob ?? resolveFile(root, path);
  if (!lstatSync(file, { throwIfNoEntry: false })?.isFile()) throw new Error("Missing input file: " + path);
  const bytes = readFileSync(file);
  if (!isUtf8(bytes)) throw new Error("Expected UTF-8 text at " + path);
  const text = bytes.toString("utf8");
  texts?.set(path, text);
  return text;
}

export function read(root: string, path: string) {
  // Recheck the authored path even when identical bytes were read as a blob.
  return readText(root, local(path));
}

export function readBlob(root: string, sha256: string) {
  const { exists, location, file } = sourceBlob(root, sha256);
  return exists ? { location, text: readText(root, location, file) } : undefined;
}

export function json(text: string, name: string, integersOnly = false): unknown {
  try {
    if (!integersOnly) return JSON.parse(text);
    // Node exposes the source token. Reject rounding such as 1.00000000000000001 -> 1.
    return JSON.parse(text, (_, value, context?: { source?: string }) => {
      if (typeof value === "number" && (!Number.isSafeInteger(value) || !/^-?\d+$/.test(context?.source ?? ""))) {
        throw new Error("Use a safe integer literal or a quoted value");
      }
      return value;
    });
  }
  catch (error) { throw new Error(name + " has invalid JSON: " + String(error)); }
}

export function write(root: string, path: string, text: string): void {
  const file = resolveFile(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text, { flag: "wx" });
}

export function replace(root: string, path: string, text: string): void {
  const file = resolveFile(root, path);
  const temp = file + "-" + randomUUID();
  mkdirSync(dirname(file), { recursive: true });
  try {
    writeFileSync(temp, text, { flag: "wx" });
    renameSync(temp, file);
  } finally {
    if (existsSync(temp)) rmSync(temp);
  }
}

export function digest(data: unknown): string {
  // Many checks share identical evidence text. Cache it for this load only.
  // Objects can mutate between calls, so always serialize them again.
  if (typeof data === "string" && active) {
    const saved = active.hashes.get(data);
    if (saved) return saved;
    const hash = createHash("sha256").update(JSON.stringify(data)).digest("hex");
    active.hashes.set(data, hash);
    return hash;
  }
  const stable = JSON.stringify(data, (_, value) => value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a === b ? 0 : a < b ? -1 : 1))
    : value);
  return createHash("sha256").update(stable).digest("hex");
}
export const pretty = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
