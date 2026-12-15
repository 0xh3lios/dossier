import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { findCommands } from "../src/commands.ts";
import { compare, compareText, models, modelsText } from "../src/models.ts";
import { readCatalog } from "../src/query.ts";
import { buildIndex } from "../src/store.ts";

const root = join(import.meta.dirname, "../examples/osm");
const stop = "osm/operations/stop/validity";
const clear = "investigations/withdraw/clear";
const access = "osm/quotes/read/access";
const observed = "osm/quotes/read/observed";

test("model inventory groups authored selections and keeps the role and settings of each use", () => {
  assert.equal(findCommands("find reusable models")[0].command, "dossier models");
  assert.equal(findCommands("compare two checks")[0].command, "dossier compare");
  const catalog = readCatalog(root, "investigations/withdraw");
  const groups = models(catalog);
  assert.deepEqual(groups.map(g => g.model), ["stop", "clear"]);
  const baseline = groups[0].uses[0];
  assert.equal(baseline.address, stop);
  assert.equal(baseline.behavior, "osm/operations/stop");
  assert.deepEqual(baseline.roles.map(r => r.role), ["standing", "baseline"]);
  assert.equal(baseline.roles[1].investigation, "investigations/withdraw");
  assert.equal(groups[1].uses[0].roles[0].role, "local");
  assert.match(groups[1].uses[0].roles[0].alternatives![0].change, /void/);
  assert.equal(baseline.native?.init, "Oracle::checkpoint");
  assert.equal(baseline.native?.terminal, "Oracle::finished");
  assert.equal(baseline.status, "violated");
  assert.equal(baseline.bind?.CURRENT, "current");
  assert(!JSON.stringify(groups).includes('"report"'));
  assert.match(modelsText(groups), /Oracle::checkpoint → Oracle::request_stop/);

  // A second use of a declaration can have a different bound instance.
  const study = catalog.investigations[0];
  const c = study.checks[0];
  study.checks.push({...c, address: clear + "_two", id: "clear_two", freshness: "unrun", result: undefined},
    {...c, address: clear + "_three", id: "clear_three", extension: "other.spock", freshness: "unrun", result: undefined});
  const bySelection = models(catalog);
  assert.equal(bySelection.length, 3);
  assert.equal(bySelection[1].uses.length, 2);
  assert.equal(bySelection[1].uses[1].details, "unavailable");
  assert.equal(bySelection[2].extension, "other.spock");
});

test("compare isolates a changed action and distinguishes changes to the start, mode and stop rules", () => {
  const c = readCatalog(root);
  const action = compare(c, stop, clear);
  const changed = action.differences.map(d => d.field);
  assert(changed.includes("next") && changed.includes("actions"));
  assert(!changed.some(key => ["init", "snapshot", "properties"].includes(key) || key.startsWith("bind.")));
  assert.match(compareText(action), /Oracle::request_stop  →  Oracle::request_clear/);
  const pair = compare(c, access, observed);
  assert.deepEqual(pair.differences.find(d => d.field === "init"),
    {field: "init", left: "Oracle::cases", right: "Oracle::checkpoint"});
  for (const key of ["mode", "trace", "snapshot", "constant.CURRENT", "observed.current", "bind.CURRENT"]) {
    assert(pair.differences.some(d => d.field === key), key);
  }
  const alternate = c.investigations[0].checks[0];
  alternate.result!.native!.deadlock = false;
  delete alternate.result!.native!.terminal;
  alternate.maxStates = 20;
  const changes = compare(c, stop, clear).differences;
  for (const key of ["deadlock", "terminal", "maxStates"]) assert(changes.some(d => d.field === key), key);
  c.investigations[0].groupIssues = ["The comparison has inconsistent bindings."];
  assert.match(compareText(compare(c, stop, clear)), /inconsistent bindings/);
  assert.throws(() => compare(c, "osm", clear), /exact check address/);
});

test("a partial or absent native summary cannot justify transferring a result", () => {
  const c = readCatalog(root);
  const a = c.investigations[0].checks[0];
  a.result!.native!.truncated = true;
  assert.match(compareText(compare(c, stop, clear)), /truncated/);
  delete a.result!.native;
  const unavailable = compare(c, clear, clear);
  assert.equal(unavailable.differences.length, 0);
  assert.match(compareText(unavailable), /unavailable/);
  assert.match(compareText(unavailable), /cannot establish/);
  assert.match(modelsText(models(c)), /Native settings unavailable/);
});

test("read-only model queries use the current catalog with or without the disk index", t => {
  const copy = mkdtempSync(join(tmpdir(), "dossier-uses-"));
  t.after(() => rmSync(copy, {recursive: true, force: true}));
  cpSync(root, copy, {recursive: true, filter: p => !p.endsWith("/.scratch")});
  function query(code: number, ...args: string[]) {
    const run = spawnSync(process.execPath, [join(import.meta.dirname, "../bin/dossier"), "--root", copy, ...args, "--json"],
      {encoding: "utf8"});
    assert.equal(run.status, code, run.stderr + run.stdout.slice(0, 240));
    return JSON.parse(run.stdout);
  }
  const group = query(0, "models", "investigations/withdraw");
  const pair = query(0, "compare", stop, "--with", clear);
  assert.equal(pair.left, stop);
  assert.equal(pair.right, clear);
  assert.match(query(2, "compare", stop).error, /--with/);
  assert.equal(existsSync(join(copy, "dossiers/.scratch/index.sqlite")), false);
  buildIndex(copy);
  assert.deepEqual(query(0, "models", "investigations/withdraw"), group);
  assert.deepEqual(query(0, "compare", stop, "--with", clear), pair);
  appendFileSync(join(copy, group[0].spec), "\n// revised\n");
  const stale = query(0, "models", stop)[0].uses[0];
  assert.equal(stale.status, "stale");
  assert.equal(stale.native, undefined);
  assert.match(query(0, "compare", stop, "--with", clear).warnings.join(" "), /unavailable/);
});
