import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { create, init } from "../src/create.ts";
import { freeze } from "../src/freeze.ts";
import { reviewEntry } from "../src/guidance.ts";
import { workspaceFile } from "../src/layout.ts";
import { input } from "../src/schema.ts";
import { catalogAt, grounded, load, select } from "../src/workspace.ts";

const cli = fileURLToPath(new URL("../bin/dossier", import.meta.url));
const example = fileURLToPath(new URL("../examples/osm/", import.meta.url));
const config = { version: 1, collections: ["modules/*/dossiers", "team/reviews"] };
const group = "modules/prices/dossiers/oracles/live";
const study = "investigations/withdraw";
const baseline = "osm/operations/stop/validity";

function standalone(t: TestContext) {
  const copy = temporary(t);
  cpSync(example, copy.root, { recursive: true, filter: path =>
    path !== join(example, workspaceFile) && path !== join(example, "dossiers/.gitignore") });
  copy.move("dossiers/guidance", "guidance");
  copy.move("dossiers/investigations", "investigations");
  return copy;
}

test("a standalone comparison saved in a collection remains a separate workspace", t => {
  const { root, path } = temporary(t);
  init(root);
  const original = load(standalone(t).root);
  const frozen = freeze(original, "withdraw", path("dossiers/archive"));
  assert.deepEqual(load(root).catalog, { dossiers: [], investigations: [] });
  assert.equal(load(frozen).catalog.investigations[0].manifest, "dossiers/investigations/withdraw/investigation.json");
  assert.equal(load(frozen).catalog.investigations[0].comparison, original.catalog.investigations[0].comparison);
});

function temporary(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "dossier-collections-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = (file: string) => join(root, file);
  const read = (file: string) => readFileSync(path(file), "utf8");
  function write(file: string, data: unknown) {
    mkdirSync(dirname(path(file)), { recursive: true });
    writeFileSync(path(file), typeof data === "string" ? data : JSON.stringify(data));
  }
  function move(from: string, to: string) {
    mkdirSync(dirname(path(to)), { recursive: true });
    renameSync(path(from), path(to));
  }
  function run(status: number, ...args: string[]) {
    const child = spawnSync(process.execPath, [cli, "--root", root, "--json", ...args], { encoding: "utf8" });
    assert.equal(child.status, status, args.join(" ") + "\n" + child.stderr + child.stdout.slice(0, 700));
    return JSON.parse(child.stdout);
  }
  return { root, path, read, write, move, run };
}

test("an incompatible root cannot look empty or receive new records or scratch files", t => {
  const { path, read, write, run } = temporary(t);
  write("dossiers/dossier.json", { version: "legacy" });
  const before = read("dossiers/dossier.json");
  for (const args of [["search"], ["guidance"], ["init"], ["new", "system", "mix"], ["index"]]) {
    assert.match(run(2, ...args).error, /Incompatible workspace: dossiers\/dossier\.json.*--root.*migration/);
  }
  assert.equal(read("dossiers/dossier.json"), before);
  for (const name of [workspaceFile, "dossiers/.gitignore", "dossiers/.scratch", "dossiers/mix"]) {
    assert.ok(!existsSync(path(name)));
  }
});

test("a stale index reports the owner and field of a broken investigation reference", t => {
  const { root, write, run, move } = temporary(t);
  cpSync(example, root, { recursive: true });
  move("dossiers/investigations", "dossiers/group/reviews");
  init(root);
  run(0, "index");
  const file = "dossiers/group/reviews/withdraw/investigation.json";
  const missing = "osm/operations/stop/renamed";
  for (const [field, ref] of [["baseline", { baseline: missing }], ["uses[0]", { uses: [missing] }]] as const) {
    write(file, { title: "Reading", objective: "Establish quote validity.", checks: [], ...ref });
    assert.equal(run(2, "catalog").error, file + " " + field + ": Unknown dossier check: " + missing);
  }
});

test("init protects standalone records, preserves ignore rules and checks destinations before writing", t => {
  const { root, path, write, read, move } = standalone(t);
  const comparison = load(root).catalog.investigations[0].comparison;
  assert.ok(comparison);
  assert.throws(() => init(root), /would hide/);
  assert.ok(!existsSync(path(workspaceFile)));
  assert.ok(!existsSync(path("dossiers/.gitignore")));
  move("guidance", "dossiers/guidance");
  move("investigations", "dossiers/investigations");
  write("dossiers/.gitignore", "local/");
  init(root);
  init(root);
  assert.deepEqual(JSON.parse(read(workspaceFile)), { version: 1, collections: [] });
  assert.equal(read("dossiers/.gitignore"), "local/\n/.scratch/\n");
  assert.equal(load(root).catalog.investigations[0].comparison, comparison);

  const other = temporary(t);
  other.write("dossiers/investigations", "occupied");
  assert.throws(() => init(other.root), /directory/);
  assert.ok(!existsSync(other.path("dossiers/guidance")));
  assert.ok(!existsSync(other.path("dossiers/.gitignore")));
  assert.ok(!existsSync(other.path(workspaceFile)));
});

test("nested groups are physical paths, with one logical identity per kind", t => {
  const { root, path, write } = temporary(t);
  init(root);
  write(workspaceFile, config);
  init(root);
  assert.equal(create(root, "system", "cross"), "dossiers/cross/dossier.json");
  assert.equal(create(root, "investigation", "cross", { objective: "Test a delay." }), "dossiers/investigations/cross/investigation.json");
  assert.equal(create(root, "codebase", "osm", { parent: group }), group + "/osm/dossier.json");
  assert.equal(create(root, "investigation", "tick", { parent: group, objective: "Identify the first eligible tick." }), group + "/tick/investigation.json");
  assert.equal(create(root, "system", "second", { parent: "team/reviews" }), "team/reviews/second/dossier.json");
  assert.throws(() => create(root, "system", "osm"), /Already exists/);
  assert.throws(() => create(root, "investigation", "tick"), /Already exists/);
  for (const dir of ["elsewhere", group + "/osm/details", "dossiers/guidance", "dossiers/.scratch", "modules/*/dossiers"]) {
    assert.throws(() => create(root, "codebase", "extra", { parent: dir }));
    assert.ok(!existsSync(path(dir + "/extra")));
  }
  for (const dir of ["other", "modules/*/dossiers", group + "/osm", "dossiers/guidance", "dossiers/.scratch",
      group + "/results", group + "/assessments", group + "/node_modules"]) write(dir + "/noise/dossier.json", "{");
  symlinkSync(path("other"), path(group + "/link"), "dir");
  const ws = load(root);
  assert.deepEqual([...ws.locations.keys()].sort(), ["cross", "investigations/cross", "investigations/tick", "osm", "second"]);
  assert.equal(ws.locations.get("osm"), group + "/osm/dossier.json");
  assert.equal(catalogAt(ws, "investigations/tick").investigations[0].manifest, group + "/tick/investigation.json");
  write("modules/other/dossiers/archive/osm/dossier.json", {});
  assert.throws(() => load(root), /Duplicate dossier id osm.*other.*prices/);
});

test("module-local workspace boundaries apply to discovery and new --in alike", t => {
  const { root, path, write, run } = temporary(t);
  write(workspaceFile, { ...config, collections: [...config.collections, "modules/*/local/docs"] });
  write("modules/owned/" + workspaceFile, { version: 1, collections: ["local/docs"] });
  const local = path("modules/owned");
  create(local, "codebase", "owner");
  create(local, "system", "other", { parent: "local/docs" });
  symlinkSync(path("modules/owned"), path("modules/linked"), "dir");
  mkdirSync(path("modules/redirect"));
  symlinkSync(path("modules/owned/dossiers"), path("modules/redirect/dossiers"), "dir");
  assert.equal(load(root).locations.size, 0);
  for (const dir of ["modules/owned/dossiers", "modules/owned/local/docs/deeper", "modules/redirect/dossiers"]) {
    assert.match(run(2, "new", "system", "extra", "--in", dir).error, /nested workspace|links/);
    assert.ok(!existsSync(path(dir + "/extra")));
  }
  assert.deepEqual([...load(local).locations.keys()], ["owner", "other"]);
});

test("invalid config, ambiguous records and generated inputs fail before use", t => {
  const { root, write } = temporary(t);
  init(root);
  for (const collections of [["dossiers"], ["dossiers/team"], ["*"], ["modules/**/dossiers"], ["modules/a*"],
      ["../out"], ["/absolute"], ["modules/.hidden"], ["modules/node_modules"], ["x/results"],
      ["modules/*/dossiers", "modules/a/dossiers/deeper"], ["team", "team"], [7], null]) {
    write(workspaceFile, { version: 1, collections });
    assert.throws(() => load(root));
  }
  for (const malformed of ["{", {}, { ...config, version: 2 }, { ...config, extra: true }]) {
    write(workspaceFile, malformed);
    assert.throws(() => load(root), /workspace.json/);
  }
  for (const generated of [group + "/osm/results/a/b/c.json", "team/reviews/tick/assessments/ok.json",
      "dossiers/guidance/rule/entry.json", "dossiers/guidance/rule/review.json", "dossiers/.scratch/index.sqlite",
      "dossiers/guidance/accounting/debt/rule/entry.json", "dossiers/guidance/accounting/debt/rule/review.json"]) {
    assert.throws(() => input(generated));
  }
  write(workspaceFile, config);
  write(group + "/same/investigation.json", {});
  write(group + "/same/dossier.json", {});
  assert.throws(() => load(root), /Both dossier.json and investigation.json/);
});

test("moving records preserves the comparison, routes writes and freezes only participating collections", t => {
  const { root, path, read, write, move, run } = temporary(t);
  cpSync(example, root, { recursive: true });
  const comparison = load(root).catalog.investigations[0].comparison;
  const owner = group + "/osm";
  const inquiry = "team/reviews/decisions/withdraw";
  move("dossiers/" + study, inquiry);
  for (const file of ["dossier.json", "certora", "results", "assessments"]) move("dossiers/osm/" + file, owner + "/" + file);
  write(workspaceFile, { ...config, collections: [...config.collections, "unrelated"] });
  create(root, "system", "sibling", { parent: group });
  create(root, "guidance", "draft");
  create(root, "investigation", "witness", { baseline: "osm/updates/seed/first_two", objective: "Identify the first valid price." });
  write("dossiers/.scratch/index.sqlite", "disposable");
  reviewEntry(root, "authority-scope");
  const ws = load(root);
  assert.deepEqual(ws.catalog.dossiers.find(d => d.id === "osm")!.certora![0].changed, []);
  const comparisonView = catalogAt(ws, study).investigations[0];
  assert.equal(comparisonView.comparison, comparison);
  assert.ok(comparisonView.conclusion);
  assert.ok(select(ws, study).every(grounded));
  assert.equal(ws.locations.get("guidance/authority-scope"), "dossiers/guidance/foundations/authority-scope/entry.json");
  const witness = load(freeze(ws, "witness", path("dossiers/portable")));
  assert.equal(witness.catalog.guidance?.length, 1);
  assert.equal(witness.catalog.guidance?.[0].status, "ready");
  assert.ok(grounded(witness.views.get("osm/updates/seed/first_two")!));
  for (const destination of ["dossiers/saved", group + "/saved"]) {
    const out = freeze(ws, "withdraw", path(destination));
    const copy = load(out);
    assert.equal(copy.catalog.investigations[0].comparison, comparison);
    assert.equal(copy.catalog.dossiers.length, 1);
    assert.equal(copy.catalog.guidance, undefined);
    assert.deepEqual([...copy.views.keys()], [baseline, study + "/clear"]);
    assert.deepEqual(JSON.parse(read(destination + "/" + workspaceFile)).collections, ["modules/prices/dossiers", "team/reviews"]);
    assert.ok(!existsSync(join(out, "dossiers/.scratch")));
    assert.deepEqual(load(root).locations, ws.locations);
    assert.throws(() => create(root, "system", "extra", { parent: destination }), /nested workspace/);
  }

  const receipt = owner + "/results/operations/stop/validity.json";
  const basis = inquiry + "/assessments/clear.json";
  const previous = JSON.parse(read(basis)).assessment;
  rmSync(path(receipt));
  rmSync(path(basis));
  assert.equal(run(2, "verify", study).checks[0].freshness, "unrun");
  run(2, "check", study);
  assert.ok(existsSync(path(receipt)));
  assert.ok(!existsSync(path(basis)));
  for (const layer of ["implementation", "operation"]) {
    run(0, "assess", study + "/clear", "--basis", previous[layer].basis, "--layer", layer);
  }
  assert.ok(existsSync(path(basis)));
  assert.ok(!existsSync(path("dossiers/osm/results")));
  assert.ok(!existsSync(path("dossiers/" + study)));
  assert.equal(run(1, "verify", study).checks[0].result.status, "violated");
  assert.equal(run(0, "new", "investigation", "again", "--objective", "Repeat the original comparison.", "--baseline", baseline, "--in", group).path,
    group + "/again/investigation.json");
});
