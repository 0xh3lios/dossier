import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { create, init } from "../src/create.ts";
import { freeze } from "../src/freeze.ts";
import { blankEntry, reviewEntry } from "../src/guidance.ts";
import { discover, workspaceFile } from "../src/layout.ts";
import { readCatalog, related, search } from "../src/query.ts";
import { buildIndex, indexStatus } from "../src/store.ts";
import { grounded, load } from "../src/workspace.ts";

const library = "dossiers/guidance";
const group = library + "/accounting/debt";

function project(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "dossier-folders-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = (file: string) => join(root, file);
  function write(file: string, value: unknown) {
    mkdirSync(dirname(path(file)), { recursive: true });
    writeFileSync(path(file), JSON.stringify(value));
  }
  const cli = (...args: string[]) => execFileSync(process.execPath,
    [join(import.meta.dirname, "../bin/dossier"), "--root", root, ...args], { encoding: "utf8" });
  return { root, path, write, cli };
}

test("guidance placement requires a real group inside the active library", t => {
  const { root, path, write, cli } = project(t);
  init(root);
  const entry = group + "/rounding/entry.json";
  assert.equal(JSON.parse(cli("new", "guidance", "rounding", "--in", group, "--json")).path, entry);
  assert.ok(cli("guidance").includes(entry));
  assert.ok(cli("guidance", "rounding").includes(entry));
  assert.throws(() => create(root, "guidance", "rounding"), /Already exists/);
  for (const parent of [library, "guidance/terms", "dossiers/guidance-other/terms", "dossiers/terms",
      group + "/rounding/more", group + "/.hidden", group + "/../other", group + "/entry.json", group + "/" + workspaceFile,
      group + "/node_modules", group + "/*", group + "/results", group + "/assessments", group + "/review.json"]) {
    assert.throws(() => create(root, "guidance", "extra", { parent }));
    assert.ok(!existsSync(path(parent + "/extra")));
  }
  write(library + "/rounding/entry.json", blankEntry("Rounding"));
  assert.throws(() => discover(root), /Duplicate guidance id rounding: .*accounting.* and .*guidance\/rounding/);
});

test("discovery stops at entries, links, excluded groups and nested workspaces", t => {
  const { root, path, write } = project(t);
  init(root);
  create(root, "guidance", "units", { parent: group });
  for (const folder of ["units/details", "results", "assessments", "review.json", ".hidden", "node_modules", "archive"]) {
    write(group + "/" + folder + "/noise/entry.json", {});
  }
  write(group + "/archive/" + workspaceFile, { version: 1, collections: [] });
  write("outside/rule/entry.json", blankEntry("Other"));
  symlinkSync(path("outside"), path(group + "/link"), "dir");
  mkdirSync(path(group + "/linked"));
  symlinkSync(path("outside/rule/entry.json"), path(group + "/linked/entry.json"));
  assert.deepEqual([...discover(root).locations.keys()], ["guidance/units"]);
  for (const folder of ["link", "linked", "archive", "units"]) {
    const parent = group + "/" + folder + "/more";
    assert.throws(() => create(root, "guidance", "extra", { parent }), /links|nested workspace|another record/);
    assert.ok(!existsSync(path(parent)));
  }
  write(library + "/entry.json", blankEntry("Misplaced"));
  assert.throws(() => discover(root), /below the collection/);

  const separate = project(t);
  separate.write(library + "/" + workspaceFile, { version: 1, collections: [] });
  assert.throws(() => init(separate.root), /Nested workspace/);
  assert.ok(!existsSync(separate.path(library + "/foundations")));
  assert.ok(!existsSync(separate.path(workspaceFile)));
});

test("flat IDs stay visible alongside standalone groups and initialization protects both", t => {
  const { root, write, path } = project(t);
  write("guidance/units/entry.json", blankEntry("Units"));
  write("guidance/results/entry.json", blankEntry("Results"));
  assert.equal(create(root, "guidance", "scale"), "guidance/foundations/scale/entry.json");
  assert.equal(create(root, "guidance", "digits", { parent: "guidance/accounting/debt" }),
    "guidance/accounting/debt/digits/entry.json");
  assert.throws(() => create(root, "guidance", "other", { parent: group }));
  assert.deepEqual([...load(root).guidance.keys()].sort(), ["digits", "results", "scale", "units"]);
  assert.throws(() => init(root), /would hide guidance\/accounting\/debt/);
  assert.ok(!existsSync(path(workspaceFile)));
});

test("moving a reviewed entry refreshes lookup without changing dependent work or frozen evidence", t => {
  const { root, path } = project(t);
  cpSync(join(import.meta.dirname, "../examples/osm"), root, { recursive: true });
  const address = "guidance/authority-scope";
  const check = "osm/updates/seed/first_two";
  create(root, "investigation", "readers", { baseline: check, objective: "Identify the first valid quote." });
  const before = load(root);
  const original = dirname(before.locations.get(address)!);
  const comparison = before.catalog.investigations.find(i => i.id === "readers")!.comparison;
  assert.ok(comparison);
  const index = path(buildIndex(root).path);
  const saved = readFileSync(index);
  const target = library + "/access/readers/authority-scope";
  mkdirSync(dirname(path(target)), { recursive: true });
  renameSync(path(original), path(target));
  assert.equal(indexStatus(root).status, "stale");
  const [hit] = search(root, "access/readers", { kind: "guidance" });
  assert.equal(hit.address, address);
  assert.equal(hit.manifest, target + "/entry.json");
  assert.equal(hit.status, "ready");
  assert.deepEqual(related(root, address).filter(r => r.from === check), [{ from: check, relation: "guidance", to: address }]);
  assert.deepEqual(readFileSync(index), saved);

  renameSync(path(target), path("pending"));
  const missing = readCatalog(root, address).guidance![0];
  assert.equal(missing.manifest, undefined);
  assert.deepEqual(missing.changed, ["Missing " + address]);
  assert.equal(search(root, address)[0].manifest, undefined);
  renameSync(path("pending"), path(target));
  assert.equal(readCatalog(root, address).guidance![0].status, "ready");
  reviewEntry(root, "authority-scope");
  assert.ok(grounded(load(root).views.get(check)!));

  // A standalone handoff adds only the central prefix to the shared path.
  rmSync(path(workspaceFile));
  renameSync(path(library), path("guidance"));
  renameSync(path("dossiers/investigations"), path("investigations"));
  const copy = load(freeze(load(root), "readers", path("bundle")));
  assert.equal(copy.catalog.investigations[0].comparison, comparison);
  assert.equal(copy.locations.get(address), target + "/entry.json");
  assert.equal(copy.catalog.guidance![0].status, "ready");
  assert.ok(grounded(copy.views.get(check)!));
});
