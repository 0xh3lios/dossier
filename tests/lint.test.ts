import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

function copy(t: TestContext, name: string) {
  const dir = mkdtempSync(join(tmpdir(), "dossier diagnostics "));
  t.after(() => rmSync(dir, { recursive:true, force:true }));
  cpSync(join(import.meta.dirname,"../examples",name),dir, {
    recursive:true, filter:path => !/\/(\.lake|\.scratch)$/.test(path),
  });
  return dir;
}

test("lint follows the selected model and preserves receipts, including when an input fails", t => {
  const root = copy(t, "osm");
  const before = () => readdirSync(root, {recursive:true, withFileTypes:true}).filter(e => e.isFile())
    .map(e => [e.parentPath,e.name,readFileSync(join(e.parentPath,e.name),"utf8")]);
  const run = (exit: number,...args: string[]) => {
    const result = spawnSync(process.execPath,[join(import.meta.dirname,"../bin/dossier"),
      "--root",root,"lint",...args,"--json"],{encoding:"utf8"});
    assert.equal(result.status,exit,result.stderr+result.stdout);
    return JSON.parse(result.stdout);
  };
  const files = before();
  const [seed] = run(0,"osm/updates/seed");
  assert.equal(seed.model,"first_two");
  assert.equal(seed.maxDistinct,100000);
  assert.equal(seed.search,true);
  assert.equal(seed.report.model,seed.model);
  assert.equal(seed.report.lints[0].code,"dead-arm");
  assert.match(seed.report.lints[0].message,/updates/);
  const [bound] = run(0,"osm/quotes/read/observed","--no-search");
  assert.equal(bound.model,"dossier_snapshot");
  assert.equal(bound.search,false);
  assert.equal(bound.maxDistinct,undefined);
  assert.deepEqual(files,before());
  writeFileSync(join(root,"dossiers/osm/spock/osm.spock"),"invalid specification");
  const broken = before();
  const [result] = run(2,"osm/updates/seed");
  assert(result.error);
  assert.equal(result.report,undefined);
  assert.deepEqual(broken,before());
});

test("a model-driven test uses the host and identifies a one-unit discrepancy", t => {
  const cwd = copy(t, "pool");
  const run = (exit: number, ...options: string[]) => {
    const spock = join(import.meta.dirname,"../node_modules/.bin/spock");
    const result = spawnSync(spock,["test","--local","--root",".","--json",...options,"drive/check.spock"],
      { cwd,encoding:"utf8",timeout:30_000 });
    assert.equal(result.status,exit,result.stderr+result.stdout);
    const reports = JSON.parse(result.stdout);
    assert.equal(reports.length,1);
    return reports[0];
  };
  const good = run(0);
  assert.equal(good.actual,"ok");
  assert.equal(good.seeds_run,8);
  assert.equal(good.actions_covered,3);
  assert.equal(good.fields_covered,4);
  const file = join(cwd,"pool.mjs");
  const source = readFileSync(file,"utf8");
  writeFileSync(file,source.replace("this.#due -= amount;", "this.#due -= amount - 1n;"));
  const bad = run(1);
  assert.equal(bad.passed,false);
  assert.equal(bad.actual,"diverges");
  assert.match(bad.detail,/Pool::pay/);
  assert.equal(run(1,"--seed",String(bad.failed_seed)).actual,"diverges");
});
