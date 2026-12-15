import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { buildIndex, indexStatus } from "../src/store.ts";
import { readCatalog, related, search } from "../src/query.ts";
import { catalogAt, load } from "../src/workspace.ts";

const check = "osm/operations/stop/validity";
const study = "investigations/withdraw";
const checkpoint = "observations/checkpoint.json";
function copy(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "dossier lookup "));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(import.meta.dirname, "../examples/osm"), root, { recursive: true });
  return root;
}

test("selected catalog and search are identical with or without the persistent index", t => {
  const root = copy(t);
  const ws = load(root);
  const before = search(root, "", { limit: 200 });
  assert.equal(indexStatus(root).status, "missing");
  assert.ok(!existsSync(join(root, "dossiers/.scratch")));
  const info = buildIndex(root);
  assert.equal(info.records, before.length);
  assert.equal(indexStatus(root).status, "current");
  assert.deepEqual(search(root, "", { limit: 200 }), before);
  assert.match(readFileSync(join(root, "dossiers/.gitignore"), "utf8"), /^\/\.scratch\/$/m);
  for (const selector of [undefined, "osm", "osm/operations", check, "investigations", study, study + "/clear"]) {
    assert.deepEqual(readCatalog(root, selector), JSON.parse(JSON.stringify(catalogAt(ws, selector))));
  }
  for (const hit of before) {
    assert.doesNotThrow(() => readCatalog(root, hit.address));
    assert.equal(search(root, hit.address, { limit: 1 })[0]?.address, hit.address);
  }
  assert.equal(readCatalog(root, "guidance/authority-scope").guidance![0].status, "ready");
  assert.throws(() => readCatalog(root, check + "/more"), /Unknown address/);
  assert.equal(search(root, '"PErmis" : *', { kind: "behavior" }).some(b => b.status === "unchecked"), true);
  assert.deepEqual(search(root, "!!!"), []);
  assert.deepEqual(search(root, "expectation_matched"), []);
  assert.deepEqual(search(root, "", {limit: 3, offset: 2}), before.slice(2, 5));
  for (const options of [{limit: 201}, {offset: -1}, {kind: "table"}]) assert.throws(() => search(root, "", options));
});

test("related follows direct consumers, owner subtrees and file citations in both directions", t => {
  const root = copy(t);
  buildIndex(root);
  const rows = related(root, check);
  assert.deepEqual(rows.find(r => r.relation === "baseline"), {from: study, relation: "baseline", to: check});
  assert.deepEqual(related(root, check, {limit: 2, offset: 1}), rows.slice(1, 3));
  assert.ok(related(root, "osm/operations", {limit: 200}).some(r => r.from === study && r.to === check));
  assert.ok(related(root, "guidance/authority-scope").some(r => r.relation === "guidance"));
  assert.ok(related(root, "file:" + checkpoint).some(r => r.from === check && r.relation === "input"));
  assert.ok(related(root, "file:src/osm.sol").some(r => r.from === check && r.relation === "source"));
  assert.throws(() => related(root, "osm/*"), /Unknown address/);
});

test("an edit with restored mtime withdraws the decision without updating the saved database", t => {
  const root = copy(t);
  const db = join(root, buildIndex(root).path);
  const saved = readFileSync(db);
  const file = join(root, checkpoint);
  const text = readFileSync(file, "utf8");
  const times = statSync(file);
  const replacement = text.replace(/(0x)[a-fA-F0-9]/, (_, prefix: string) => prefix + "Z");
  assert.notEqual(text, replacement);
  writeFileSync(file, replacement);
  utimesSync(file, times.atime, times.mtime);
  assert.equal(indexStatus(root).status, "stale");
  const hit = search(root, check)[0];
  assert.equal(hit.status, "violated");
  assert.equal(hit.applicability, "review");
  const selected = readCatalog(root, study).investigations[0];
  assert.ok(selected.conclusionStale);
  assert.equal(selected.conclusion, undefined);
  assert.equal(search(root, study)[0].status, "withdrawn");
  assert.deepEqual(readFileSync(db), saved);
  writeFileSync(file, text);
  assert.equal(search(root, study)[0].status, "retained");
  assert.equal(indexStatus(root).status, "stale");
  buildIndex(root);
  assert.equal(indexStatus(root).status, "current");
});

test("a failed rebuild preserves the last complete file and reads report invalid authored content", t => {
  const root = copy(t);
  const db = join(root, buildIndex(root).path);
  const saved = readFileSync(db);
  const manifest = join(root, "dossiers/osm/dossier.json");
  const text = readFileSync(manifest);
  writeFileSync(manifest, "{");
  assert.throws(() => buildIndex(root), /invalid JSON/);
  assert.throws(() => readCatalog(root), /invalid JSON/);
  assert.deepEqual(readFileSync(db), saved);
  assert.deepEqual(readdirSync(join(root, "dossiers/.scratch")), ["index.sqlite"]);
  writeFileSync(manifest, text);
  writeFileSync(db, "damaged");
  assert.equal(indexStatus(root).status, "invalid");
  assert.equal(search(root, check)[0].status, "violated");
  assert.equal(readFileSync(db, "utf8"), "damaged");
  buildIndex(root);
  assert.equal(indexStatus(root).status, "current");
  rmSync(db);
  assert.equal(readCatalog(root, study).investigations[0].id, "withdraw");
  assert.equal(indexStatus(root).status, "missing");
});

test("a newly added collection, record or receipt invalidates the corresponding read snapshot", t => {
  const root = copy(t);
  const receipt = join(root, "dossiers/osm/results/operations/stop/validity.json");
  renameSync(receipt, receipt + ".saved");
  buildIndex(root);
  assert.equal(search(root, check)[0].status, "unrun");
  renameSync(receipt + ".saved", receipt);
  assert.equal(indexStatus(root).status, "stale");
  assert.equal(search(root, check)[0].status, "violated");
  buildIndex(root);
  writeFileSync(join(root, "dossiers/workspace.json"), JSON.stringify({version:1, collections:["modules/*/dossiers"]}));
  assert.equal(indexStatus(root).status, "stale");
  buildIndex(root);
  const dir = join(root, "modules/new/dossiers/first");
  mkdirSync(dir, {recursive:true});
  writeFileSync(join(dir, "dossier.json"), JSON.stringify({kind:"system", title:"First", revision:"1", summary:"Example", modules:[]}));
  assert.equal(indexStatus(root).status, "stale");
  assert.equal(search(root, "First", {kind:"dossier"})[0].address, "first");
  buildIndex(root);
  renameSync(dir, join(dir, "../second"));
  assert.equal(indexStatus(root).status, "stale");
  assert.throws(() => readCatalog(root, "first"), /Unknown/);
  assert.ok(readCatalog(root, "second").dossiers[0].manifest?.endsWith("second/dossier.json"));
});

test("a partial projection cannot silently lose an owner, link or search hit", t => {
  const root = copy(t);
  for (const table of ["records", "words", "edges", "owners"]) {
    const db = new DatabaseSync(join(root, buildIndex(root).path));
    try {
      const saved = db.prepare("SELECT body FROM owners WHERE address=?").get(study)!;
      assert.deepEqual(JSON.parse(String(saved.body)).references, [check]);
      db.exec("DELETE FROM " + table);
    } finally { db.close(); }
    assert.equal(indexStatus(root).status, "invalid");
    assert.equal(search(root, check)[0].status, "violated");
    assert.equal(readCatalog(root, study).investigations[0].references[0].result?.status, "violated");
  }
});

test("an index cannot be built through linked scratch paths", t => {
  const root = copy(t);
  const scratch = join(root, "dossiers/.scratch");
  symlinkSync(join(root, "dossiers/osm"), scratch, "dir");
  assert.throws(() => buildIndex(root), /scratch/);
  assert.ok(!existsSync(join(root, "dossiers/osm/index.sqlite")));
});

test("CLI supports lookup across invocations and validates options before writing", t => {
  const root = copy(t);
  const cli = join(import.meta.dirname, "../bin/dossier");
  function run(status: number, ...args: string[]) {
    const child = spawnSync(process.execPath, [cli, "--root", root, "--json", ...args], { encoding: "utf8" });
    assert.equal(child.status, status, child.stdout.slice(0, 500) + child.stderr);
    return JSON.parse(child.stdout);
  }
  assert.match(run(2, "index", "--limit", "2").error, /Invalid/);
  assert.equal(run(0, "index", "--status").status, "missing");
  assert.equal(run(0, "index").status, "current");
  assert.equal(run(0, "index", "--status").status, "current");
  assert.deepEqual(run(0, "search", "stop", "--kind", "check", "--limit", "1"), search(root, "stop", {kind:"check", limit:1}));
  assert.deepEqual(run(0, "related", check), related(root, check));
  assert.match(run(2, "search", "stop", "--status").error, /index/);
  assert.match(run(2, "search", "stop", "--offset", "-2").error, /offset/);
  assert.match(run(2, "related", check, "--limit", "0").error, /limit/);
  assert.equal(run(0, "catalog", study).investigations[0].id, "withdraw");
});
