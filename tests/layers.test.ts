import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { assess } from "../src/assessment.ts";
import { freeze } from "../src/freeze.ts";
import { related, search } from "../src/query.ts";
import { report } from "../src/report.ts";
import { buildIndex } from "../src/store.ts";
import { execute, load } from "../src/workspace.ts";
import type { Dossier, Layer } from "../src/types.ts";

const address = "osm/operations/stop/validity";
const alternative = "investigations/withdraw/clear";
const checkpoint = "observations/checkpoint.json";
const manifest = "dossiers/osm/dossier.json";

function project(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "dossier-layers-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, "host");
  cpSync(join(import.meta.dirname, "../examples/osm"), root, { recursive: true });
  const read = (path: string) => readFileSync(join(root, path), "utf8");
  const save = (path: string, data: unknown) => writeFileSync(join(root, path),
    typeof data === "string" ? data : JSON.stringify(data));
  const check = (id = address) => load(root).views.get(id)!;
  function renew(layer: Layer, basis: string) {
    const ws = load(root);
    assess(root, ws.plans.get(address)!, ws.views.get(address)!, basis, layer);
  }
  return { root, read, save, check, renew, out: join(dir, "handoff") };
}

test("a changed evidence file reopens its own assessment and a targeted renewal preserves its counterpart", t => {
  const { root, read, save, check, renew } = project(t);
  const original = check();
  const source = read("src/osm.sol");
  save("src/osm.sol", source.replace("function stop()", "function stop( )"));
  assert.equal(check().applicability.implementation?.status, "review");
  assert.deepEqual(check().applicability.operation, original.applicability.operation);
  renew("operation", "Reviewed the raw initial quotes against storage and getters.");
  assert.equal(check().applicability.implementation?.status, "review");
  const measured = check().applicability.operation;
  assert.equal(measured?.status, "linked");
  renew("implementation", "Only spacing changed in stop(). The slot writes are identical.");
  assert.deepEqual(check().applicability.operation, measured);
  const reviewed = check().applicability.implementation;
  assert.equal(reviewed?.status, "linked");
  save("observations/reads.json", read("observations/reads.json") + "\n");
  assert.deepEqual(check().applicability.implementation, reviewed);
  assert.equal(check().applicability.operation?.status, "review");
  renew("implementation", "Confirmed that stop() writes the flag alone.");
  assert.equal(check().applicability.operation?.status, "review");
  assert.deepEqual(check().result, original.result);
  assert.equal(check().freshness, "current");
  assert.equal(load(root).catalog.investigations[0].conclusionStale, true);
});

test("checkpoint provenance, bound values and trace inputs have distinct effects", t => {
  const { root, read, save, check } = project(t);
  const data = JSON.parse(read(checkpoint));
  data.source += " Revised attribution.";
  save(checkpoint, data);
  assert.equal(check().freshness, "current");
  assert.equal(check().applicability.operation?.status, "review");
  assert.equal(check().applicability.implementation?.status, "linked");
  data.values.stopped = true;
  save(checkpoint, data);
  assert.equal(check().freshness, "stale");
  assert.deepEqual(check().changed, ["@boundModel"]);
  assert.equal(check().applicability.implementation?.status, "review");
  assert.equal(check().applicability.operation?.status, "review");
  const trace = "osm/quotes/read/observed";
  assert.equal(check(trace).freshness, "stale");
});

test("a trace with its own constants keeps its native result if its provenance file disappears", t => {
  const { root, read, save, check } = project(t);
  const trace = "osm/quotes/read/observed";
  const d: Dossier = JSON.parse(read(manifest));
  const c = d.modules.flatMap(m => m.behaviors).flatMap(b => b.checks).find(item => item.id === "observed")!;
  const bound = load(root).plans.get(trace)!;
  save("independent.spock", bound.files.get(c.spec)!);
  c.spec = "independent.spock";
  c.model = bound.model;
  delete c.bind;
  delete c.mapping;
  save(manifest, d);
  const ws = load(root);
  execute(ws, [ws.views.get(trace)!]);
  const replay = load(root);
  const row = replay.views.get(trace)!;
  assert.equal(row.result?.status, "matches");
  assess(root, replay.plans.get(trace)!, row, "The same initial constants are explicit in the spec. The recorded getters agree.");
  assert.equal(check(trace).applicability.status, "linked");
  rmSync(join(root, checkpoint));
  assert.equal(check(trace).freshness, "current");
  assert.equal(check(trace).applicability.operation?.status, "review");
  assert.equal(check(trace).applicability.implementation?.status, "linked");
  assert.equal(check().freshness, "stale");
  const file = check(trace).trace!;
  save(file, read(file) + "\n");
  assert.equal(check(trace).freshness, "stale");
});

test("externalizing an installation preserves the finding and a missing record still leads to its consumers", t => {
  const { root, read, save, check, out } = project(t);
  const before = load(root).catalog.investigations[0].comparison;
  const data = JSON.parse(read(manifest));
  const file = "installation.json";
  const installation = data.deployments["pip-sky"];
  save(file, installation);
  data.deploymentFiles = { "pip-sky": file };
  delete data.deployments;
  save(manifest, data);
  const intact = load(root);
  assert.ok(before);
  assert.equal(intact.catalog.investigations[0].comparison, before);
  freeze(intact, "withdraw", out);
  assert.deepEqual(JSON.parse(readFileSync(join(out, file), "utf8")), installation);
  assert.equal(load(out).catalog.investigations[0].comparison, before);
  buildIndex(root);
  rmSync(join(root, file));
  const ws = load(root);
  const row = ws.views.get(alternative)!;
  assert.equal(row.freshness, "current");
  assert.equal(row.applicability.implementation?.status, "linked");
  assert.equal(row.applicability.operation?.status, "review");
  assert.equal(row.deploymentOwners?.[0].dossier, "osm");
  assert.match(ws.catalog.dossiers[0].deploymentIssues!["pip-sky"], /installation.json/);
  assert.throws(() => execute(ws, [row]), /Unavailable deployment/);
  assert.deepEqual(report(ws, [], "osm").withdrawnFindings, ["withdraw"]);
  for (const from of [address, alternative, "osm"]) {
    assert.ok(related(root, "file:" + file).some(link => link.from === from));
  }
  assert.equal(search(root, alternative)[0].operation, "review");
  save(file, { ...installation, revision: "different revision" });
  assert.equal(check().applicability.operation?.status, "review");
  assert.equal(check().applicability.implementation?.status, "linked");
  save(file, installation);
  assert.equal(load(root).catalog.investigations[0].comparison, before);
});
