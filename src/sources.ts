import { createHash, randomUUID } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { ensureIgnored, json, read, readBlob, resolveFile, rootPath, sourceBlob } from "./files.ts";
import { input, slug } from "./schema.ts";

export const sourcesFile = "dossiers/sources.json";
export type SourcePin = { id: string; repository: string; commit: string; path: string; sha256: string };
export type ResolvedSource = { text: string; pin?: SourcePin; location: string };
export type SourceStatus = {
  ref: string;
  repository: string;
  commit: string;
  sha256: string;
  status: "available" | "missing" | "mismatch" | "error";
  location?: string;
  problem?: string;
};

type Entry = { pin: SourcePin; ref: string; checkout?: string };
type Registry = Map<string, Map<string, Entry>>;

function object(value: unknown, fields?: string[]): asserts value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (fields && Object.keys(value).some(key => !fields.includes(key)))) {
    throw new Error("Invalid fields in " + sourcesFile);
  }
}

function filePath(path: unknown) {
  if (typeof path !== "string" || path.startsWith("@")) throw new Error("Expected a relative path in " + sourcesFile);
  return input(path);
}

// The locator can change when a host moves its checkout or freezes a decision.
// The identity travels with the evidence and never includes the local locator.
function parse(contents: string): Registry {
  const data = json(contents, sourcesFile);
  object(data, ["version", "sources"]);
  if (data.version !== 1) throw new Error("Expected version 1 in " + sourcesFile);
  object(data.sources);
  const registry: Registry = new Map();
  for (const [id, record] of Object.entries(data.sources)) {
    slug(id);
    object(record, ["repository", "commit", "checkout", "files"]);
    const { repository, commit, checkout, files } = record;
    const url = typeof repository === "string" && URL.canParse(repository) ? new URL(repository) : undefined;
    if (typeof repository !== "string" || !url || url.protocol !== "https:" || url.username || url.password ||
        url.pathname === "/" || !/^https:\/\/[^/]/.test(repository) || /[\s?#\\]/.test(repository)) {
      throw new Error("Expected an HTTPS repository URL without credentials, query or fragment for " + id);
    }
    if (typeof commit !== "string" || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(commit)) {
      throw new Error("Expected a full lowercase Git commit for " + id);
    }
    const base = checkout === undefined ? undefined : filePath(checkout);
    object(files);
    const entries = new Map<string, Entry>();
    for (const [path, sha256] of Object.entries(files)) {
      const ref = "@" + id + "/" + filePath(path);
      if (typeof sha256 !== "string" || !/^[a-f0-9]{64}$/.test(sha256)) {
        throw new Error("Expected a lowercase SHA-256 digest for " + ref);
      }
      entries.set(path, { ref, pin: { id, repository, commit, path, sha256 },
        checkout: base === undefined ? undefined : filePath(base + "/" + path) });
    }
    if (!entries.size) throw new Error("Declare at least one file for " + id);
    registry.set(id, entries);
  }
  return registry;
}

// A catalog load can cite the same registry hundreds of times. Cache only its
// last parsed text. Each load still watches the file and checks the source bytes.
let last: { contents: string; entries: Registry } | undefined;
function registry(root: string): Registry {
  if (!existsSync(resolveFile(root, sourcesFile))) return new Map();
  const contents = read(root, sourcesFile);
  if (last?.contents !== contents) last = { contents, entries: parse(contents) };
  return last.entries;
}

function filesFor(sources: Registry, id: string) {
  const files = sources.get(slug(id));
  if (!files) throw new Error("Unknown source @" + id + " in " + sourcesFile);
  return files;
}

function matches(entry: Entry, text: string) {
  return createHash("sha256").update(text).digest("hex") === entry.pin.sha256;
}

// Only a missing checkout file permits a cache lookup. A changed local file
// must stay visible to a reviewer even if a good copy remains in the cache.
function locate(root: string, entry: Entry): { info: SourceStatus; text?: string } {
  const { ref, checkout, pin: { repository, commit, sha256 } } = entry;
  const base = { ref, repository, commit, sha256 };
  try {
    const file = checkout && existsSync(resolveFile(root, checkout))
      ? { location: checkout, text: read(root, checkout) }
      : readBlob(root, sha256);
    if (!file) return { info: { ...base, status: "missing", problem: "Missing pinned source " + ref } };
    const { text, location } = file;
    if (!matches(entry, text)) return { info: { ...base, location, status: "mismatch",
      problem: "SHA-256 mismatch for " + ref + " at " + location } };
    return { info: { ...base, location, status: "available" }, text };
  } catch (error) {
    return { info: { ...base, status: "error", problem: ref + ": " + (error instanceof Error ? error.message : String(error)) } };
  }
}

export function resolveSource(root: string, path: string): ResolvedSource {
  if (!path.startsWith("@")) return { location: path, text: read(root, input(path)) };
  const [id, ...parts] = path.slice(1).split("/");
  const entry = filesFor(registry(root), id).get(filePath(parts.join("/")));
  if (!entry) throw new Error("Undeclared file " + path + " in " + sourcesFile);
  const { info, text } = locate(root, entry);
  if (text === undefined || !info.location) throw new Error(info.problem);
  return { text, pin: { ...entry.pin }, location: info.location };
}

// A handoff may carry license files only from the declared, verified set.
export function pinnedLicenses(root: string, pin: SourcePin) {
  const entries = filesFor(registry(root), pin.id);
  return [...new Set(["LICENSE", dirname(pin.path) + "/LICENSE"])]
    .flatMap(path => entries.get(path)?.ref ?? []);
}

export function sourceStatus(root: string, id?: string): SourceStatus[] {
  const sources = registry(root);
  const selected = id === undefined ? [...sources.values()] : [filesFor(sources, id)];
  return selected.flatMap(files => [...files.values()].map(entry => locate(root, entry).info));
}

// Explicit offline import. Validate the entire selection before publishing any
// files. Replacing a blob is atomic for readers and leaves checkouts untouched.
export function cacheSources(root: string, id: string, from: string): SourceStatus[] {
  const files = filesFor(registry(root), id);
  if (!from.trim() || !lstatSync(resolve(from)).isDirectory()) throw new Error("Use --from with a local directory");
  const source = rootPath(from);
  const writes = new Map<string, string>();
  for (const entry of files.values()) {
    const text = read(source, entry.pin.path);
    if (!matches(entry, text)) throw new Error("SHA-256 mismatch for " + entry.ref + " in the supplied directory");
    writes.set(sourceBlob(root, entry.pin.sha256).file, text);
  }
  return publish(root, writes, id);
}

// A new checkout can recover the exact source selection from another
// workspace without treating its generated index as an input or importing
// unrelated files. A different local alias is harmless, a different pin is not.
export function restoreSources(root:string, from:string, id?:string):SourceStatus[] {
  if (!from.trim() || !lstatSync(resolve(from)).isDirectory()) throw new Error("Use --from-workspace with a local directory");
  const source = rootPath(from);
  const donor = registry(source);
  const available = new Map<string,Entry[]>();
  const identity = (pin:SourcePin) => JSON.stringify([pin.repository,pin.commit,pin.path,pin.sha256]);
  for (const group of donor.values()) for (const entry of group.values()) {
    const key = identity(entry.pin);
    const entries = available.get(key) ?? [];
    entries.push(entry);
    available.set(key,entries);
  }
  const wanted = registry(root);
  const groups = id ? [filesFor(wanted,id)] : [...wanted.values()];
  const writes = new Map<string,string>();
  for (const group of groups) for (const entry of group.values()) {
    const current = locate(root,entry).info;
    if (current.status === "available") continue;
    if (current.status !== "missing") throw new Error(current.problem);
    const matches = available.get(identity(entry.pin));
    if (!matches) throw new Error("No matching workspace pin for " + entry.ref);
    let text: string | undefined;
    for (const match of matches) {
      const file = locate(source,match);
      if (file.info.status === "missing") continue;
      if (file.info.status !== "available") throw new Error(file.info.problem);
      text = file.text;
      break;
    }
    if (text === undefined) throw new Error("Missing source in the supplied workspace: " + entry.ref);
    writes.set(sourceBlob(root,entry.pin.sha256).file,text);
  }
  return publish(root,writes,id);
}

function publish(root:string, writes:Map<string,string>, id?:string) {
  if (writes.size) ensureIgnored(root);
  for (const [file, text] of writes) {
    mkdirSync(dirname(file), { recursive: true });
    const temp = file + "-" + randomUUID();
    try {
      writeFileSync(temp, text, { flag: "wx" });
      renameSync(temp, file);
    } finally {
      rmSync(temp, { force: true });
    }
  }
  return sourceStatus(root, id);
}
