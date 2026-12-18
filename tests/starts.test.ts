import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { assess } from "../src/assessment.ts";
import { freeze } from "../src/freeze.ts";
import { readCatalog, related } from "../src/query.ts";
import { report } from "../src/report.ts";
import { investigation, mapping } from "../src/schema.ts";
import { buildIndex, indexStatus } from "../src/store.ts";
import { execute, load, select, trial } from "../src/workspace.ts";

const example = join(import.meta.dirname, "../examples/osm");
const snapshot = "observations/checkpoint.json";
const startTrace = "observations/peek.jsonl";
const mapPath = "dossiers/osm/starts/checkpoint.json";
const spec = "dossiers/osm/spock/osm.spock";
const clear = "investigations/withdraw/clear";
const stop = "osm/operations/stop/validity";
const study = "dossiers/investigations/withdraw/investigation.json";
const comparison = {
  title:"Oracle initial conditions", objective:"Compare the same invariant under two initializers.",
  checks:["observed","access"].map(model => ({
    id:model, title:"Reads agree with stored quotes", snapshot, mapping:mapPath, startTrace, spec, model,
  })),
};
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "dossier-start-"));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  cpSync(example, root, {recursive:true});
  const read = (file:string) => JSON.parse(readFileSync(join(root, file),"utf8"));
  const save = (file:string, data:unknown) => writeFileSync(join(root, file), JSON.stringify(data));
  return { root, read, save };
}

test("the same ten constants allow a passing invariant with an incompatible initial observation", () => {
  const child = spawnSync(process.execPath, [join(import.meta.dirname, "../bin/dossier"),
    "trial","-","--root",example,"--json"], { input:JSON.stringify(comparison), encoding:"utf8" });
  assert.equal(child.status, 2, child.stderr);
  const {checks:[a,b], comparison:key} = JSON.parse(child.stdout);
  assert.equal(key, undefined);
  assert.equal(Object.keys(a.bind).length, 10);
  assert.deepEqual(a.bind,b.bind);
  assert.deepEqual(a.result.native.constants,b.result.native.constants);
  assert.deepEqual(a.result.native.properties,b.result.native.properties);
  assert.equal(a.result.native.next,b.result.native.next);
  assert.equal(a.scope,"operational");
  assert.equal(a.result.status,"holds");
  assert.equal(b.result.status,"holds");
  assert.equal(a.start.compatibility,"matches");
  assert.equal(b.start.compatibility,"diverges");
  assert.match(b.start.issues.join(" "), /Oracle::cases/);
  assert.equal(a.applicability.status,"model-only");
  assert.equal(b.applicability.status,"model-only");
  assert.equal(a.result.startReplay.report.behavior[0].state.current,714999886);
  assert.equal(b.result.startReplay.report.outcome.line,1);
});

test("a corrected getter trace reopens only operational support and a failed replay cannot be assessed away", t => {
  const {root,read,save} = fixture(t);
  buildIndex(root);
  for (const path of [mapPath,startTrace]) {
    const rows = related(root, "file:" + path);
    assert.equal(rows.filter(r=>r.relation === "input").length,4);
  }
  const changed = read(startTrace);
  changed.state.current++;
  save(startTrace,changed);
  assert.equal(indexStatus(root).status, "stale");
  const stale = readCatalog(root,"investigations/withdraw").investigations[0];
  assert.equal(stale.conclusionStale,true);
  assert.equal(stale.checks[0].start?.compatibility,undefined);
  assert.match(stale.checks[0].start!.issues.join(" "),/changed/);
  const ws = load(root);
  assert.equal(ws.views.get("osm/quotes/read/observed")!.freshness,"stale");
  execute(ws,select(ws,clear));
  const after = load(root);
  const c = after.views.get(clear)!;
  assert.equal(c.freshness,"current");
  assert.equal(c.result?.status,"holds");
  assert.equal(c.start?.compatibility,"diverges");
  assert.equal(c.applicability.implementation?.status,"linked");
  assert.equal(c.applicability.operation?.status,"review");
  assert.throws(()=>assess(root,after.plans.get(clear)!,c,"Rechecked the readings.","operation"), /diverges/);
  assert.throws(()=>freeze(after,"withdraw",join(root,"export")),/assessments/);
});

test("a property with branching time can replay its start separately, even after a mapping edit", t => {
  const {root,read,save} = fixture(t);
  const key = "osm/updates/poke/advance";
  const before = load(root).views.get(key)!;
  assert.equal(before.result?.status,"holds");
  assert.equal(before.start?.compatibility,"matches");
  assert.equal(before.result?.startReplay?.report.model,"dossier_start");
  const table = read(mapPath);
  table.unknowns = ["A keeper might never call."];
  save(mapPath,table);
  const revised = load(root).views.get(key)!;
  assert.equal(revised.freshness,"current");
  assert.equal(revised.applicability.operation?.status,"review");
  assert.equal(revised.applicability.implementation?.status,"linked");
  assert.deepEqual(revised.start?.unknowns,table.unknowns);
  table.init="Oracle::cases";
  save(mapPath,table);
  const other = load(root).views.get(key)!;
  assert.match(other.start!.issues.join(" "),/Expected initializer/);
  assert.equal(other.start?.compatibility,"matches");
  table.bind.CURRENT="next";
  save(mapPath,table);
  assert.equal(load(root).views.get(key)!.freshness,"stale");
  assert.equal(load(root).views.get("osm/quotes/read/access")!.freshness,"current");
});

test("a comparison can require common inputs and disclose inherited constants", t => {
  const {root,read,save} = fixture(t);
  const data = read(study);
  const c = data.checks[0];
  delete c.mapping;
  delete c.startTrace;
  c.bind={HOP:"hop"};
  const answer = trial(load(root),data);
  assert.equal(answer.checks[0].result?.status,"holds");
  assert(answer.checks[0].start?.defaults.includes("CURRENT"));
  assert.match(answer.groupIssues!.join(" "),/matching snapshots/);
  assert.equal(answer.comparison,undefined);
  save(study,data);
  const w = load(root);
  assert(report(w,select(w,clear),clear).gaps.some(s=>s.includes("matching snapshots")));
  assert.equal(w.views.get(stop)?.applicability.status,"linked");
  delete data.groups[0].sameBindings;
  assert.equal(trial(w,data).groupIssues,undefined);
  data.groups[0].sameBindings="yes";
  assert.throws(()=>investigation(data),/boolean/);
});

test("mapping extensions are disjoint and observe only the selected keys", t => {
  const {root,read,save} = fixture(t);
  const table = read(mapPath);
  const {CURRENT, ...shared} = table.bind;
  const base = comparison.checks[0];
  const check = {...base,bind:{CURRENT}};
  const query = {...comparison,checks:[check]};
  assert.throws(()=>trial(load(root),query),/Duplicate binding/);
  save(mapPath,{...table,bind:shared});
  const row = trial(load(root),query).checks[0];
  assert.equal(row.start?.compatibility,"matches");
  assert.deepEqual(row.start?.defaults,[]);
  assert.equal(row.bind?.CURRENT,"current");
  assert.throws(()=>mapping({...table,init:"bad-name"}),/identifier/);
  assert.throws(()=>mapping({...table,bind:{}}),/nonempty/);
  assert.throws(()=>investigation({...comparison,checks:[{...base,mode:"trace",trace:startTrace}]}),/startTrace/);
  assert.throws(()=>investigation({...comparison,checks:[{...base,mapping:"../wrong.json"}]}),/relative/);
  rmSync(join(root,mapPath));
  const missing = load(root).views.get(clear)!;
  assert.equal(missing.freshness,"stale");
  assert.match(missing.start!.issues.join(" "), /Cannot load mapping/);
});

test("an unavailable or malformed start trace cannot support an operational answer", t => {
  const {root,save} = fixture(t);
  for (const data of [undefined,{state:{}},{state:{current:null}},{state:{reader:true},action:"Oracle::stop"}]) {
    if (!data) rmSync(join(root,startTrace));
    else save(startTrace,data);
    const row = load(root).views.get(clear)!;
    assert.equal(row.applicability.implementation?.status,"linked");
    assert.equal(row.applicability.operation?.status,"review");
    assert.equal(row.start?.compatibility,undefined);
    assert.match(row.start!.issues.join(" "),/unavailable/);
  }
});
