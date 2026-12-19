import { lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { changedPath, digest, ensureIgnored, readOnce, resolveFile } from "./files.ts";
import type { Stamps } from "./files.ts";
import { project } from "./records.ts";
import { checkRoot } from "./layout.ts";
import { version } from "./spock.ts";
import { load } from "./workspace.ts";

const format = 17;
const path = "dossiers/.scratch/index.sqlite";
type Header = { format: number; engine: string; root: string; builtAt: string; records: number; links: number; owners: number };
type Snapshot = { db: DatabaseSync; header: Header; stamps: Stamps };
type Inspect = { status: "missing" | "invalid" | "stale"; reason?: string } | { status: "current"; snapshot: Snapshot };

// Keep scratch access separate from resolveFile, which rejects hidden authored inputs.
function databasePath(root: string): string {
  const scratch = join(resolveFile(root, "dossiers"), ".scratch");
  const dir = lstatSync(scratch, { throwIfNoEntry: false });
  if (dir && !dir.isDirectory()) throw new Error("Expected a local dossiers/.scratch directory");
  const file = join(scratch, "index.sqlite");
  const existing = lstatSync(file, { throwIfNoEntry: false });
  if (existing && !existing.isFile()) throw new Error("Expected a regular file at " + path);
  return file;
}

function open(file: string, readOnly = false): DatabaseSync {
  const sqlite: typeof import("node:sqlite") = createRequire(import.meta.url)("node:sqlite");
  return new sqlite.DatabaseSync(file, { readOnly });
}

function counts(db: DatabaseSync) {
  const row = db.prepare("SELECT (SELECT count(*) FROM records) AS records, (SELECT count(*) FROM owners) AS owners, " +
    "(SELECT count(*) FROM edges) AS links, (SELECT count(*) FROM words) AS terms").get()!;
  if (row.records !== row.terms) throw new Error("Incomplete search index");
  return { records: Number(row.records), owners: Number(row.owners), links: Number(row.links) };
}

function populate(root: string, file: string, focus?: string): Snapshot {
  const { value: ws, stamps } = readOnce(root, () => load(root, undefined, focus));
  const db = open(file);
  try {
    db.exec("BEGIN; CREATE TABLE snapshot (header TEXT, inputs TEXT, checksum TEXT);");
    project(db, ws);
    const header = { format, engine: version, root, builtAt: new Date().toISOString(), ...counts(db) };
    const inputs = JSON.stringify([...stamps]);
    db.prepare("INSERT INTO snapshot VALUES (?,?,?)").run(JSON.stringify(header), inputs, digest([header, inputs]));
    db.exec("COMMIT; PRAGMA query_only=ON");
    const changed = changedPath(root, stamps);
    if (changed) throw new Error("Workspace changed during indexing. Retry after changes to " + changed);
    return { db, header, stamps };
  } catch (e) {
    db.close();
    throw e;
  }
}

function inspect(root: string): Inspect {
  let db: DatabaseSync | undefined;
  try {
    const file = databasePath(root);
    if (!lstatSync(file, { throwIfNoEntry: false })) return { status: "missing" };
    db = open(file, true);
    const row = db.prepare("SELECT * FROM snapshot").get()!;
    const header = JSON.parse(String(row.header)) as Header;
    if (digest([header, row.inputs]) !== row.checksum) return { status: "invalid", reason: "Damaged index metadata" };
    if (header.format !== format || header.root !== root || header.engine !== version) {
      return { status: "stale", reason: "Different workspace, index format or Spock version" };
    }
    const stamps: Stamps = new Map(JSON.parse(String(row.inputs)));
    const changed = changedPath(root, stamps);
    if (changed) return { status: "stale", reason: changed };
    const size = counts(db);
    if (size.owners !== header.owners || size.records !== header.records || size.links !== header.links) {
      return { status: "invalid", reason: "Incomplete index" };
    }
    const snapshot = { db, header, stamps };
    db = undefined;
    return { status: "current", snapshot };
  } catch (e) {
    return { status: "invalid", reason: e instanceof Error ? e.message : String(e) };
  } finally { db?.close(); }
}

export function indexStatus(root: string) {
  const state = inspect(root);
  if (state.status !== "current") return { path, ...state };
  const { header, db } = state.snapshot;
  db.close();
  return { path, status: state.status, ...header };
}

// Build beside the destination. Concurrent readers see a complete old or new file.
export function buildIndex(root: string) {
  checkRoot(root);
  const file = databasePath(root);
  ensureIgnored(root);
  mkdirSync(dirname(file), { recursive: true });
  const dir = mkdtempSync(join(dirname(file), "build-"));
  try {
    const staged = join(dir, "index.sqlite");
    const { db, header } = populate(root, staged);
    db.close();
    renameSync(staged, file);
    return { path, status: "current" as const, ...header };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Long-lived readers reuse at most one in-memory fallback. Disk writes are explicit.
let memory: (Snapshot & {focus?: string}) | undefined;
export function query<T>(root: string, read: (db: DatabaseSync) => T, focus?: string): T {
  // Focused sessions never serve unrelated rows from the workspace index.
  const state = focus ? undefined : inspect(root);
  if (state?.status === "current") {
    const { db } = state.snapshot;
    try { return read(db); }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ERR_SQLITE_ERROR" && !(e instanceof SyntaxError)) throw e;
    } finally { db.close(); }
  }
  if (memory && (memory.header.root !== root || memory.focus !== focus || changedPath(root, memory.stamps))) {
    memory.db.close();
    memory = undefined;
  }
  memory ??= {...populate(root, ":memory:", focus), focus};
  return read(memory.db);
}
