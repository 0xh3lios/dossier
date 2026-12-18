import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { changedPath, digest, read, readOnce } from "../src/files.ts";
import { sourceDigest } from "../src/inputs.ts";
import { cacheSources, restoreSources, resolveSource, sourceStatus } from "../src/sources.ts";
import { buildIndex, indexStatus } from "../src/store.ts";

const path = "src/Oracle.sol", ref = "@oracle/" + path;
const code = "contract Oracle {\r\n  // €\r\n}\r\n";
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const repository = "https://example.org/contracts/oracle", commit = "a".repeat(40);
const entry = { repository, commit, files: { [path]: hash(code) } };
const blob = "dossiers/.scratch/sources/" + hash(code);

function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "dossier pins "));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, "project"), from = join(dir, "source tree");
  mkdirSync(join(root, "dossiers"), { recursive: true });
  mkdirSync(join(from, "src"), { recursive: true });
  writeFileSync(join(from, path), code);
  const pin = (record: unknown) => writeFileSync(join(root, "dossiers/sources.json"),
    JSON.stringify({ version: 1, sources: { oracle: record } }));
  return { root, from, pin };
}

test("shared digests preserve JSON text, source ranges and independent workspace reads", t => {
  const a = fixture(t), b = fixture(t);
  const source = "quote.sol";
  const first = 'string value = "€";\r\n', second = "uint count;\n";
  const text = first + second;
  writeFileSync(join(a.root, source), text);
  writeFileSync(join(b.root, source), second);
  const line = source + "#L1";
  const expected = sourceDigest(a.root, line);
  const { stamps } = readOnce(a.root, () => {
    const value = read(a.root, source);
    const expectedHash = hash(JSON.stringify(text));
    assert.deepEqual([digest(value), digest(text)], [expectedHash, expectedHash]);
    assert.notEqual(digest(text.slice(0, -1)), digest(value));
    const record = { value };
    const before = digest(record);
    record.value += first;
    assert.notEqual(digest(record), before);
    assert.equal(sourceDigest(a.root, line), expected);
    assert.notEqual(sourceDigest(a.root, source), expected);
    assert.notEqual(sourceDigest(a.root, source + "#L2"), expected);
    readOnce(b.root, () => assert.notEqual(sourceDigest(b.root, line), expected));
    assert.equal(sourceDigest(a.root, line), expected);
  });
  assert.equal(changedPath(a.root, stamps), undefined);
  writeFileSync(join(a.root, source), second);
  assert.equal(changedPath(a.root, stamps), source);
  assert.notEqual(readOnce(a.root, () => sourceDigest(a.root, line)).value, expected);
});

test("a repeated citation still watches the pin and the missing checkout", t => {
  const {root, from, pin} = fixture(t);
  pin({...entry, checkout: "module/source-cache"});
  cacheSources(root, "oracle", from);
  const lookup = () => sourceDigest(root, ref + "#L1");
  const {stamps, value} = readOnce(root, () => [lookup(), lookup()]);
  assert.equal(value[0], value[1]);
  assert.ok(stamps.has("dossiers/sources.json"));
  assert.ok(stamps.has("module/source-cache/" + path));
  assert.ok(stamps.has(blob));
  pin({...entry, commit:"f".repeat(40), checkout:"module/source-cache"});
  assert.equal(changedPath(root, stamps), "dossiers/sources.json");
  assert.notEqual(readOnce(root, lookup).value, value[0]);
  mkdirSync(join(root, "module/source-cache/src"), { recursive:true });
  writeFileSync(join(root, "module/source-cache", path), code + " ");
  assert.throws(() => readOnce(root, lookup), /SHA-256 mismatch/);
});

test("workspace import verifies the whole selection, reads the donor cache and preserves both checkouts",t=>{
  const {root,from,pin}=fixture(t);
  const donor=fixture(t);
  pin(entry);
  donor.pin(entry);
  cacheSources(donor.root,"oracle",donor.from);
  const registry=join(root,"dossiers/sources.json");
  const save=(sources:unknown)=>writeFileSync(registry,JSON.stringify({version:1,sources}));
  const alias={...entry,checkout:"src/checkout"};
  save({alias, other:{...entry,commit:"c".repeat(40)}});
  assert.throws(()=>restoreSources(root,donor.root),/No matching workspace pin/);
  assert(!existsSync(join(root,blob)));
  save({alias:{...alias,repository:repository+"-fork"}});
  assert.throws(()=>restoreSources(root,donor.root),/No matching/);
  save({alias});
  const cache=join(donor.root,blob);
  writeFileSync(cache,"different");
  assert.throws(()=>restoreSources(root,donor.root),/mismatch/);
  assert(!existsSync(join(root,blob)));
  writeFileSync(cache,code);
  const copied=restoreSources(root,donor.root,"alias");
  assert.equal(copied[0].status,"available");
  assert.equal(copied[0].location,blob);
  assert.equal(readFileSync(cache,"utf8"),code);
  const file=join(root,alias.checkout,path);
  mkdirSync(join(root,alias.checkout,"src"),{recursive:true});
  writeFileSync(file,"local edit");
  assert.throws(()=>restoreSources(root,donor.root),/mismatch/);
  assert.equal(readFileSync(file,"utf8"),"local edit");
  assert.equal(readFileSync(join(from,path),"utf8"),code);
});

test("local sources stay local and a declared pin needs matching bytes from one of its two locations", t => {
  const { root, from, pin } = fixture(t);
  assert.deepEqual(sourceStatus(root), []);
  writeFileSync(join(root, "host.sol"), code);
  assert.deepEqual(resolveSource(root, "host.sol"), { location: "host.sol", text: code });
  assert.throws(() => resolveSource(root, ref), /Unknown source/);
  pin({ ...entry, checkout: "module/source-cache" });
  assert.equal(sourceStatus(root, "oracle")[0].status, "missing");
  assert.throws(() => resolveSource(root, ref), /Missing pinned source/);
  assert.throws(() => resolveSource(root, "@oracle/other.sol"), /Undeclared/);
  assert.ok(!existsSync(join(root, "dossiers/.scratch")));

  const checkout = join(root, "module/source-cache");
  mkdirSync(join(checkout, "src"), { recursive: true });
  writeFileSync(join(checkout, path), code);
  const identity = { id: "oracle", repository, commit, path, sha256: hash(code) };
  assert.deepEqual(resolveSource(root, ref), { location: "module/source-cache/" + path, pin: identity, text: code });
  const original = sourceDigest(root, ref + "#L1");
  assert.ok(!existsSync(join(root, "dossiers/.scratch")));
  cacheSources(root, "oracle", from);
  writeFileSync(join(checkout, path), code.trimEnd());
  assert.equal(sourceStatus(root)[0].status, "mismatch");
  assert.throws(() => sourceDigest(root, ref + "#L1"), /SHA-256 mismatch/);
  rmSync(join(checkout, path));
  assert.deepEqual(resolveSource(root, ref), { location: blob, pin: identity, text: code });
  assert.equal(sourceDigest(root, ref + "#L1"), original);
  pin({ ...entry, commit: "b".repeat(64) });
  assert.notEqual(sourceDigest(root, ref + "#L1"), original);
  pin({ ...entry, repository: repository + "-fork" });
  assert.notEqual(sourceDigest(root, ref + "#L1"), original);
});

test("offline import validates every selected file before publishing, keeps exact bytes and repairs a damaged cache", t => {
  const { root, from, pin } = fixture(t);
  const dir = join(root, "dossiers/.scratch/sources");
  writeFileSync(join(from, "extra"), "unlisted file");
  pin({ ...entry, files: { ...entry.files, "other.sol": hash(code) } });
  writeFileSync(join(from, "other.sol"), code.replaceAll("\r\n", "\n"));
  assert.throws(() => cacheSources(root, "oracle", from), /SHA-256 mismatch/);
  assert.ok(!existsSync(dir));
  const ignore = join(root, "dossiers/.gitignore");
  assert.ok(!existsSync(ignore));
  writeFileSync(ignore, "other-output/");
  writeFileSync(join(from, "other.sol"), code);
  const rows = cacheSources(root, "oracle", from);
  assert.equal(rows.length, 2);
  assert.ok(rows.every(r => r.status === "available" && r.location === blob));
  assert.deepEqual(readdirSync(dir), [hash(code)]);
  assert.deepEqual(readFileSync(join(root, blob)), readFileSync(join(from, path)));
  writeFileSync(join(root, blob), "corrupt");
  assert.equal(sourceStatus(root)[0].status, "mismatch");
  cacheSources(root, "oracle", from);
  assert.equal(readFileSync(ignore, "utf8"), "other-output/\n/.scratch/\n");
  assert.equal(resolveSource(root, ref).text, code);
  readOnce(root, () => {
    resolveSource(root, ref);
    assert.throws(() => read(root, blob), /hidden/);
  });
  rmSync(dir, { recursive: true });
  assert.equal(sourceStatus(root)[0].status, "missing");
  assert.throws(() => resolveSource(root, ref), /Missing pinned source/);
  writeFileSync(join(from, path), new Uint8Array([0xff]));
  assert.throws(() => cacheSources(root, "oracle", from), /UTF-8/);
});

test("malformed source identities, hidden and generated files cannot become pins", t => {
  const { root, pin } = fixture(t);
  for (const patch of [
    { commit: "main" }, { repository: "file:///other" }, { repository: "https://user@example.org/code" },
    { repository: "https://example.org/code?version=main" }, { unknown: true }, { checkout: "/absolute" },
    { checkout: "local/../tree" }, { files: { [path]: "short" } }, { files: {} },
    ...["../src", ".git/config", "/etc", "scratch/.scratch/item", "x\\y", "dossiers/results/a.json",
      "node_modules/a", "guidance/entry/review.json", "guidance/foundations/entry/review.json",
      "src/Test#L1"].map(file => ({ files: { [file]: hash(code) } })),
  ]) {
    pin({ ...entry, ...patch });
    assert.throws(() => sourceStatus(root));
  }
  pin(entry);
  assert.throws(() => changedPath(root, new Map([["dossiers/.scratch/sources/../index.sqlite", "-"]])));
  assert.throws(() => changedPath(root, new Map([["dossiers/.scratch/index.sqlite", "-"]])));
});

test("source paths never follow links through checkouts, offline imports or scratch", t => {
  const { root, from, pin } = fixture(t);
  pin({ ...entry, checkout: "checkout" });
  symlinkSync(from, join(root, "checkout"));
  assert.equal(sourceStatus(root)[0].status, "error");
  assert.throws(() => resolveSource(root, ref), /links/);
  assert.throws(() => cacheSources(root, "oracle", join(root, "checkout")), /directory/);
  pin(entry);
  symlinkSync(from, join(root, "dossiers/.scratch"));
  assert.throws(() => cacheSources(root, "oracle", from), /local directories/);
  assert.ok(!existsSync(join(from, "sources")));
  unlinkSync(join(root, "dossiers/.scratch"));
  mkdirSync(join(root, "dossiers/.scratch/sources"), { recursive: true });
  symlinkSync(join(from, path), join(root, blob));
  assert.equal(sourceStatus(root)[0].status, "error");
  assert.throws(() => cacheSources(root, "oracle", from), /regular file/);
  unlinkSync(join(root, blob));
  rmSync(join(from, path));
  symlinkSync(join(root, "dossiers/sources.json"), join(from, path));
  assert.throws(() => cacheSources(root, "oracle", from), /links/);
});

test("a missing, populated or deleted blob invalidates relevant SQLite views independently of index writes", t => {
  const { root, from, pin } = fixture(t);
  pin(entry);
  mkdirSync(join(root, "dossiers/prices"));
  writeFileSync(join(root, "prices.spock"), "// No execution in this index exercise\n");
  writeFileSync(join(root, "dossiers/prices/dossier.json"), JSON.stringify({
    kind: "codebase", title: "Oracle", revision: commit, summary: "Quote access",
    modules: [{ id: "quotes", title: "Quotes", behaviors: [{
      id: "read", title: "Readers can inspect quotes", description: "A reader sees the quote.", sources: [ref + "#L1"],
      checks: [{ id: "access", title: "Only readers receive quotes", scope: "design", spec: "prices.spock", model: "access" }],
    }] }],
  }));
  buildIndex(root);
  assert.equal(indexStatus(root).status, "current");
  cacheSources(root, "oracle", from);
  assert.equal(indexStatus(root).status, "stale");
  buildIndex(root);
  assert.equal(indexStatus(root).status, "current");
  writeFileSync(join(root, "dossiers/.scratch/another-output"), "");
  assert.equal(indexStatus(root).status, "current");
  rmSync(join(root, blob));
  assert.equal(indexStatus(root).status, "stale");
  buildIndex(root);
  assert.equal(indexStatus(root).status, "current");
});
