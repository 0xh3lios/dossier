import assert from "node:assert/strict";
import { appendFileSync, cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { outcome } from "../src/assessment.ts";
import { digest, pretty, replace, write } from "../src/files.ts";
import { freeze } from "../src/freeze.ts";
import { readCatalog, search } from "../src/query.ts";
import { buildIndex } from "../src/store.ts";
import { execute, inspectModel, load, receiptPath, trial } from "../src/workspace.ts";

function copy(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "dossier-native-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, "example");
  cpSync(join(import.meta.dirname, "../examples/osm"), root, {recursive: true});
  return {dir, root};
}

const spec = "dossiers/osm/spock/osm.spock";
const seed = "osm/updates/seed/first_two";
const stop = "osm/operations/stop/validity";

test("explicit execution saves selected Spock settings and indexes only current symbols", t => {
  const {root} = copy(t);
  const ws = load(root);
  execute(ws, [ws.views.get(seed)!]);
  const result = load(root).views.get(seed)!.result!;
  assert.equal(result.status, "holds");
  const native = result.native!;
  assert.equal(native.model, "first_two");
  assert.equal(native.next, "Oracle::seed");
  assert.equal(native.terminal, "Oracle::first_quote");
  assert.deepEqual(native.predicates, ["Oracle::first_quote"]);
  assert.deepEqual(native.properties, [
    {name: "Oracle::reads_agree", kind: "invariant"},
    {name: "Oracle::first_staged", kind: "invariant"},
    {name: "Oracle::promotion", kind: "temporal"},
  ]);
  assert.equal(native.fields.find(f => f.name === "nextValid")?.type, "Bool");
  const poke = native.actions.find(a => a.name === "Oracle::poke")!;
  assert.deepEqual(poke.parameters, [{name:"sample",type:"Int"}, {name:"valid",type:"Bool"}]);
  assert.deepEqual(native.actions.find(a => a.name === "Oracle::wait")?.guards, ["self.now < self.zzz + HOP"]);
  assert.equal(native.opportunities, undefined);
  assert.ok(native.actions.some(a => a.name === native.next));
  assert.ok(!native.actions.some(a => a.name === "Oracle::request_stop"));
  assert.equal(native.truncated, false);
  const find = () => search(root, "Oracle first_staged", {kind: "check"}).map(c => c.address);
  assert.ok(find().includes(seed));
  buildIndex(root);
  assert.ok(find().includes(seed));
  const d = readCatalog(root, seed).dossiers[0];
  assert.deepEqual(d.modules[0].behaviors[0].checks[0].result?.native, native);
  appendFileSync(join(root, spec), "\n// Revised inputs\n");
  assert.ok(!find().includes(seed));
  const stale = load(root).views.get(seed)!;
  assert.equal(stale.freshness, "stale");
  assert.deepEqual(stale.result?.native, native);
});

test("trial inspection resolves the extension and bound constants without persisting the trial", t => {
  const {root} = copy(t);
  const extension = "override.spock";
  write(root, extension, `
type Policy = | Standard | Early
const POLICY: Policy;
model standard {
    ..first_two;
    const POLICY = Standard;
}
model early {
    ..standard;
    const POLICY = Early;
}
`);
  const ws = load(root);
  const before = ws.views.get(seed)!.result;
  const study = trial(ws, {
    title: "Model constants", objective: "Read a derived policy at a selected checkpoint.",
    checks: [{id:"early", title:"The policy admits promotion", scope:"counterfactual",
      spec, extension, model:"early", snapshot:"observations/checkpoint.json", bind:{HOP:"hop"}}],
  });
  const c = study.checks[0];
  assert.ok(c.result?.native, c.result?.detail);
  const native = c.result.native;
  assert.equal(native.model, "dossier_snapshot");
  assert.equal(native.constants.find(s => s.name === "POLICY")?.value, "Early");
  assert.equal(native.constants.find(s => s.name === "HOP")?.value, String(c.observation!.values.hop));
  assert.deepEqual(load(root).views.get(seed)?.result, before);
});

test("missing native detail leaves an explicitly required initializer open without changing the verdict", t => {
  const {dir, root} = copy(t);
  const ws = load(root);
  const plan = ws.plans.get(stop)!;
  assert.equal(inspectModel(undefined), undefined);
  assert.equal(inspectModel({...plan, blocked:"missing guidance"}), undefined);
  const native = inspectModel(plan)!;
  assert.deepEqual(native.assumptions, ["can_compare"]);
  const original = ws.views.get(stop)!.result!;
  const serialized = (details: unknown) => {
    const result = {...original, native: details};
    replace(root, receiptPath(stop, plan.manifest), pretty({result, checksum: digest({address: stop, result})}));
    return load(root);
  };
  const ready = serialized(native);
  assert.equal(ready.catalog.investigations[0].comparison, ws.catalog.investigations[0].comparison);
  const out = join(dir, "archive");
  freeze(ready, "withdraw", out);
  assert.deepEqual(load(out).views.get(stop)!.result?.native, ready.views.get(stop)!.result?.native);
  for (const details of [undefined, {...native, model:"different"}, {...native, actions:[{parameters:[null]}]}]) {
    const after = serialized(details);
    const row = after.views.get(stop)!;
    assert.equal(row.result?.native, undefined);
    assert.equal(row.freshness, "current");
    assert.equal(outcome(row.result!), outcome(original));
    assert.equal(row.applicability.implementation?.status, "linked");
    assert.equal(row.applicability.operation?.status, "review");
    assert.match(row.start?.issues.join(" ") ?? "", /initializer/);
    assert.equal(after.catalog.investigations[0].comparison, undefined);
  }
});
