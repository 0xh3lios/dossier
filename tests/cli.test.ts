import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { load, select } from "../src/workspace.ts";

const cli = fileURLToPath(new URL("../bin/dossier", import.meta.url));
const example = fileURLToPath(new URL("../examples/osm/", import.meta.url));
const study = "investigations/withdraw";
const baseline = "osm/operations/stop/validity";
function workspace(t: TestContext, copy = true) {
  const root = mkdtempSync(join(tmpdir(), "dossier-cli-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  if (copy) cpSync(example, root, { recursive: true });
  return root;
}

function run(root: string, status: number, ...args: string[]) {
  const child = spawnSync(process.execPath, [cli, "--root", root, "--json", ...args], { encoding: "utf8" });
  assert.equal(child.status, status, args.join(" ") + "\n" + child.stderr + child.stdout.slice(0, 700));
  return JSON.parse(child.stdout);
}

test("first use creates empty inventory and allows an inquiry without a baseline", t => {
  const root = workspace(t, false);
  assert.equal(run(root, 0, "doctor").spock, "0.18.0");
  run(root, 0, "init");
  assert.deepEqual(run(root, 0, "catalog"), { dossiers: [], investigations: [] });
  assert.equal(run(root, 2, "verify").checks.length, 0);
  run(root, 0, "new", "codebase", "osm");
  assert.match(run(root, 2, "new", "system", "osm").error, /Already exists/);
  assert.deepEqual(run(root, 0, "catalog", "osm").dossiers[0].modules, []);
  run(root, 0, "new", "investigation", "freshness", "--title", "Quote age", "--objective", "Establish the maximum quote age.", "--question", "How old can a valid quote be?");
  const inquiry = run(root, 2, "investigate", "freshness");
  assert.deepEqual(inquiry.references, []);
  assert.deepEqual(inquiry.checks, []);
  assert.equal(inquiry.title, "Quote age");
  assert.equal(inquiry.objective, "Establish the maximum quote age.");
  assert.match(inquiry.question, /How old/);
  assert.match(run(root, 2, "check", "--out", root).error, /Invalid/);
});

test("verification of a module cannot hide an unchecked behavior behind passing checks", t => {
  const root = workspace(t);
  run(root, 0, "verify", "osm/quotes/read");
  const data = run(root, 2, "verify", "osm/quotes");
  assert.deepEqual(data.gaps, ["osm/quotes/permissions has no checks"]);
  assert.equal(data.coverage.length, 2);
  assert.equal(data.coverage[0].recorded.length, 1);
  assert.equal(data.coverage[0].design.length, 1);
  const byActor = run(root, 0, "catalog", "--participant", "Reader");
  assert.equal(byActor.dossiers[0].modules.length, 3);
  assert.equal(byActor.investigations[0].baseline, baseline);
  assert.match(run(root, 2, "verify", "osm/quot").error, /Unknown address/);
});

test("a focused reading gives the rule, refusal, checkpoint and model boundary without raw reports", t => {
  const root = workspace(t);
  const read = (address: string) => spawnSync(process.execPath, [cli, "--root", root, "catalog", address, "--text"], { encoding: "utf8" }).stdout;
  const page = read("osm/operations/stop");
  assert.match(page, /Condition  Updates stopped/);
  assert.match(page, /Spock references  Oracle::control_effects/);
  assert.match(page, /Actions  .*Oracle::stop/);
  assert.match(page, /Refusal .*reverts/);
  assert.match(page, /Unchanged .*both values/);
  assert.match(page, /recorded .*pip-sky.*26038516/);
  assert.match(page, /Stopping makes the current quote invalid/);
  assert.match(page, /counterexample assumes the ward calls stop\(\)/);
  assert.doesNotMatch(page, /@boundModel|expectation_matched|elapsed\s*[:=]|"seconds"\s*:|digest/);
  assert.match(read("osm/updates/clock"), /remain unmodeled/);
  const answer = read("investigations/withdraw/clear");
  assert(answer.startsWith("investigations/withdraw/clear  "));
  assert.match(answer, /Full comparison  catalog investigations\/withdraw/);
  assert.match(answer, /Comparison  Effect of the ward action/);
  assert.match(answer, /investigations\/withdraw\/clear  Stop updates and clear both slots/);
  assert.match(answer, /holds .*Spock check  Clearing/);
  assert.match(answer, /Assumes  Both cases use the same/);
  assert.match(answer, /Basis  /);
  assert.match(answer, /0x337a7dab/);
  assert.doesNotMatch(answer, /@boundModel|expectation_matched|elapsed\s*[:=]|"seconds"\s*:|digest/);
});

test("an otherwise passing investigation with a withdrawn finding requires its own review", t => {
  const root = workspace(t);
  const id = "reading", address = "investigations/" + id;
  const check = "osm/quotes/read/access";
  const path = join(root, "dossiers", address, "investigation.json");
  mkdirSync(join(root, "dossiers", address));
  const inquiry = { title: "Reading", objective: "Verify access for a permitted reader.", question: "Can the permitted reader read?", uses: [check], checks: [] };
  writeFileSync(path, JSON.stringify(inquiry));
  const comparison = run(root, 0, "investigate", id).comparison;
  const conclusion = { text: "A permitted reader can read.", comparison };
  writeFileSync(path, JSON.stringify({ ...inquiry, conclusion }));
  run(root, 0, "verify", address);
  writeFileSync(path, JSON.stringify({ ...inquiry, conclusion, title: "Read access", question: "Can this reader read?" }));
  run(root, 0, "verify", address);
  writeFileSync(path, JSON.stringify({ ...inquiry, conclusion, objective: "Verify access for all callers." }));
  const result = run(root, 2, "verify", address);
  assert.match(result.gaps[0], /withdrawn finding/);
  assert.equal(result.checks[0].result.status, "holds");
  assert.equal(run(root, 2, "investigate", id).conclusionStale, true);
  assert.deepEqual(run(root, 0, "verify", check).withdrawnFindings, [id]);
  writeFileSync(path, JSON.stringify(inquiry));
  run(root, 0, "verify", address);
});

test("portable comparison includes replay, evidence and source license, without unrelated checks", t => {
  const root = workspace(t);
  const scoped = run(root, 0, "catalog", study);
  const behavior = scoped.dossiers[0].modules[0].behaviors[0];
  assert.equal(behavior.checks.length, 1);
  assert.equal(behavior.checks[0].address, baseline);
  const rows = run(root, 1, "verify", study).checks;
  const out = join(root, "saved");
  run(root, 0, "freeze", "withdraw", "--out", out);
  assert.match(run(root, 2, "freeze", "withdraw", "--out", out).error, /already exists/);
  for (const f of ["src/osm.sol", "src/LICENSE", "observations/reads.json", "observations/decode.mjs", "dossiers/osm/evm/OSM.t.sol"]) {
    assert.ok(existsSync(join(out, f)), f);
  }
  assert.ok(existsSync(join(out, "observations/peek.jsonl")));
  assert.ok(existsSync(join(out, "dossiers/osm/starts/checkpoint.json")));
  assert.equal(select(load(out)).length, 2);
  writeFileSync(join(root, "dossiers/osm/spock/osm.spock"), "changed");
  const checked = run(out, 1, "investigate", "withdraw");
  assert.equal(checked.references[0].result.status, "violated");
  assert.ok(checked.conclusion);
  assert.equal(checked.comparison, scoped.investigations[0].comparison);
  assert.equal(checked.checks[0].result.status, "holds");
  assert.deepEqual(checked.references[0].result.report.trace, rows[0].result.report.trace);
  assert.equal(checked.checks[0].result.digest, rows[1].result.digest);
});

test("storage and getter paths reproduce the pinned snapshot and log independently", () => {
  for (const trace of [false, true]) {
    const dir = join(example, "observations");
    const child = spawnSync(process.execPath, ["decode.mjs", ...(trace ? ["--trace"] : [])], { cwd: dir, encoding: "utf8" });
    assert.equal(child.status, 0, child.stderr);
    assert.equal(child.stdout, readFileSync(join(dir, trace ? "peek.jsonl" : "checkpoint.json"), "utf8"));
  }
});

test("a changed read rule withdraws the conclusion even with a new passing model run", t => {
  const root = workspace(t);
  const path = join(root, "src/osm.sol");
  writeFileSync(path, readFileSync(path, "utf8").replace("function peek() external view toll", "function peek() external view toll stoppable"));
  const scope = "osm/quotes/read";
  const repeated = run(root, 2, "check", scope);
  assert.equal(repeated.checks[0].result.status, "holds");
  assert.equal(repeated.checks[1].result.status, "matches");
  const impact = run(root, 0, "impact");
  assert.deepEqual(impact.withdrawnFindings, ["withdraw"]);
  assert.deepEqual(run(root, 0, "impact", baseline).withdrawnFindings, ["withdraw"]);
  assert.deepEqual(run(root, 0, "impact", scope).withdrawnFindings, []);
  const report = impact.checks.find((r: {address:string}) => r.address === scope + "/observed");
  assert.equal(report.applicability, "review");
  assert.match(report.changes.join(" "), /osm.sol/);
  assert.match(report.actions.join(" "), /revised implementation/);
  const rerun = run(root, 2, "investigate", "withdraw");
  assert.equal(rerun.conclusion, undefined);
  assert.equal(rerun.conclusionStale, true);
  assert.match(run(root, 2, "freeze", "withdraw", "--out", join(root, "copy")).error, /assessments/);
  assert.equal(existsSync(join(root, "copy")), false);
});

test("selecting a replacement installation preserves design work and withdraws dependent conclusions", t => {
  const root = workspace(t);
  const path = join(root, "dossiers/osm/dossier.json");
  const d = JSON.parse(readFileSync(path, "utf8"));
  d.deployments["pip-sky"].address = "0x1111111111111111111111111111111111111111";
  writeFileSync(path, JSON.stringify(d));
  const impact = run(root, 0, "impact", "osm/operations/stop");
  assert.deepEqual(impact.withdrawnFindings, ["withdraw"]);
  assert.equal(impact.checks[0].applicability, "linked");
  assert.equal(impact.checks[1].freshness, "current");
  assert.equal(impact.checks[1].operation, "review");
  assert.equal(impact.checks[1].implementation, "linked");
  assert.match(impact.checks[1].actions.join(" "), /selected checkpoint/);
  run(root, 0, "verify", "osm/operations/stop/controls");
  run(root, 2, "verify", study);
});

test("an investigation without a baseline can use a new native model, then be kept and replayed", t => {
  const root = workspace(t);
  const { check } = load(root).plans.get("osm/updates/poke/advance")!;
  const path = "question.json";
  writeFileSync(join(root, path), JSON.stringify({title:"Clock",objective:"Determine whether a staged quote can become current.", checks:[check]}));
  const probe = run(root, 0, "trial", path);
  assert.equal(probe.checks[0].applicability.status, "model-only");
  assert.equal(load(root).catalog.investigations.length, 1);
  mkdirSync(join(root,"dossiers/investigations/clock"));
  cpSync(join(root,path), join(root,"dossiers/investigations/clock/investigation.json"));
  const response = run(root, 2, "investigate", "clock");
  assert.equal(response.checks[0].applicability.status, "unassessed");
  run(root, 0, "assess", "investigations/clock/advance", "--basis", "The recorded clock agrees with the getter. This is conditional on a future valid sample.");
  const out = join(root, "standalone");
  run(root, 0, "freeze", "clock", "--out", out);
  assert.deepEqual(run(out, 2, "verify").gaps, ["osm has no inventory"]);
  assert.equal(run(out, 0, "verify", "investigations/clock").checks[0].result.status, "holds");
  assert.equal(run(out, 0, "investigate", "clock").checks[0].result.status, "holds");
});

test("multi-dossier references keep their identity in a portable inquiry", t => {
  const root = workspace(t);
  const second = fileURLToPath(new URL("./fixtures/vat/dossiers/settlement/", import.meta.url));
  cpSync(second, join(root,"dossiers/settlement"), {recursive:true});
  const inquiry = join(root, "dossiers/investigations", "separate");
  mkdirSync(inquiry);
  writeFileSync(join(inquiry, "investigation.json"), JSON.stringify({
    title: "Independent checks", objective: "Identify local rules checked separately.",
    uses: ["osm/quotes/read/access","settlement/fees/credit/balance"], checks: [],
  }));
  const answer = run(root, 0, "investigate", "separate");
  assert.equal(answer.references.length, 2);
  assert.equal(answer.checks.length, 0);
  const out = join(root, "study");
  run(root, 0, "freeze", "separate", "--out", out);
  assert.equal(load(out).catalog.dossiers.length, 2);
  assert.equal(run(out, 0, "investigate", "separate").comparison, answer.comparison);
});
