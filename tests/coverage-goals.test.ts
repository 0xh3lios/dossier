import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { pretty, read, replace } from "../src/files.ts";
import { freeze } from "../src/freeze.ts";
import { readCatalog, search } from "../src/query.ts";
import { participant, report } from "../src/report.ts";
import { dossier } from "../src/schema.ts";
import { buildIndex } from "../src/store.ts";
import type { Catalog } from "../src/types.ts";
import { load, select } from "../src/workspace.ts";

const manifest = "dossiers/osm/dossier.json";
const overall = { target: "Describe downstream reliance.", remaining: [] };
const controls = { target: "Cover administrative handovers.", remaining: ["Exercise revocation during suspension."] };

function copy(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "dossier-goals-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(import.meta.dirname, "../examples/osm"), root, { recursive: true });
  const doc = dossier(JSON.parse(read(root, manifest)));
  delete doc.coverageGoal;
  for (const m of doc.modules) delete m.coverageGoal;
  const save = () => replace(root, manifest, pretty(doc));
  save();
  return { root, doc, save };
}

test("goals require a target and an explicit list of distinct remaining items", () => {
  const doc = { kind: "system", title: "Oracle", summary: "Quote delivery.", revision: "1", modules: [] };
  const section = { id: "operations", title: "Operations", behaviors: [] };
  for (const coverageGoal of [
    { remaining: [] }, { target: " ", remaining: [] }, { target: "Reads" },
    { ...overall, remaining: [" "] }, { ...overall, remaining: ["Reads", " Reads "] }, { ...overall, done: true },
  ]) {
    assert.throws(() => dossier({ ...doc, coverageGoal }));
    assert.throws(() => dossier({ ...doc, modules: [{ ...section, coverageGoal }] }));
  }
});

test("search and catalog keep goals with whole owners and omit them from partial views", t => {
  const { root, doc, save } = copy(t);
  doc.coverageGoal = overall;
  doc.modules.find(m => m.id === "operations")!.coverageGoal = controls;
  save();
  function goals(catalog: Catalog) {
    const [d] = catalog.dossiers;
    return [d, ...d.modules].flatMap(owner => owner.coverageGoal ? [[owner.id, owner.coverageGoal]] : []);
  }
  for (const indexed of [false, true]) {
    if (indexed) buildIndex(root);
    assert.deepEqual(search(root, "reliance").map(r => r.address), ["osm"]);
    assert.deepEqual(search(root, "handovers revocation").map(r => r.address), ["osm/operations"]);
    assert.deepEqual(goals(readCatalog(root, "osm")), [["osm", overall], ["operations", controls]]);
    assert.deepEqual(goals(readCatalog(root, "osm/operations")), [["operations", controls]]);
    for (const scope of ["osm/operations/stop", "osm/operations/stop/validity", "investigations/withdraw"]) {
      assert.deepEqual(goals(readCatalog(root, scope)), [], scope);
    }
    assert.deepEqual(goals(participant(readCatalog(root), "Ward")), []);
  }
  const frozen = freeze(load(root), "withdraw", join(root, "saved"));
  assert.deepEqual(goals(load(frozen).catalog), []);
});

test("editing goals preserves receipts, reviews, retained findings and inventory gaps", t => {
  const { root, doc, save } = copy(t);
  const before = load(root);
  const original = report(before, select(before));
  assert.equal(original.coverageGoals, undefined);
  assert.ok(before.catalog.investigations[0].conclusion);
  assert.ok(select(before).every(c => c.freshness === "current" && c.applicability.status === "linked"));
  doc.coverageGoal = overall;
  doc.modules.find(m => m.id === "operations")!.coverageGoal = controls;
  save();
  const after = load(root);
  assert.deepEqual(select(after), select(before));
  assert.deepEqual(after.catalog.investigations, before.catalog.investigations);
  assert.deepEqual(report(after, select(after)), {
    ...original,
    coverageGoals: [{ address: "osm", ...overall }, { address: "osm/operations", ...controls }],
  });
});

test("CLI reports separate author goals from missing checks and exit status", t => {
  const { root, doc, save } = copy(t);
  const updates = doc.modules.find(m => m.id === "updates")!;
  updates.behaviors = updates.behaviors.filter(b => b.id !== "clock");
  for (const c of doc.conditions ?? []) c.behaviors = c.behaviors.filter(ref => ref !== "updates/clock");
  updates.coverageGoal = { target: "Describe retries.", remaining: ["Try repeated failures."] };
  doc.modules.push({ id: "future", title: "Future work", coverageGoal: overall, behaviors: [] });
  save();
  function run(command: string, scope: string, status: number) {
    const cli = join(import.meta.dirname, "../bin/dossier");
    const child = spawnSync(process.execPath, [cli, "--root", root, "--json", command, scope], { encoding: "utf8" });
    assert.equal(child.status, status, child.stderr + child.stdout.slice(0, 500));
    return JSON.parse(child.stdout);
  }
  for (const command of ["impact", "verify"]) {
    const data = run(command, "osm/updates", 0);
    assert.deepEqual(data.coverageGoals, [{ address: "osm/updates", ...updates.coverageGoal }]);
    assert.deepEqual(data.gaps, []);
  }
  const empty = run("check", "osm/future", 2);
  assert.deepEqual(empty.coverageGoals, [{ address: "osm/future", ...overall }]);
  assert.deepEqual(empty.gaps, ["osm/future has no behaviors"]);
});
