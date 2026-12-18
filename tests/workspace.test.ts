import assert from "node:assert/strict";
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  renameSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { assess, recordPath } from "../src/assessment.ts";
import { digest } from "../src/files.ts";
import { freeze } from "../src/freeze.ts";
import { readCatalog, related } from "../src/query.ts";
import { report } from "../src/report.ts";
import type { Dossier, Snapshot } from "../src/types.ts";
import { catalogAt, execute, grounded, load, receiptPath, select, trial } from "../src/workspace.ts";

const access = "osm/quotes/read/access";
const observed = "osm/quotes/read/observed";
const updates = "osm/updates/poke/updates";
const advance = "osm/updates/poke/advance";
const controls = "osm/operations/stop/controls";
const baseline = "osm/operations/stop/validity";
const clear = "investigations/withdraw/clear";
const manifest = "dossiers/osm/dossier.json";
const inquiry = "dossiers/investigations/withdraw/investigation.json";
const source = "src/osm.sol";
const spec = "dossiers/osm/spock/osm.spock";
const checkpoint = "observations/checkpoint.json";
const trace = "observations/peek.jsonl";

function osm(t: TestContext, saved = false) {
  const root = mkdtempSync(join(tmpdir(), "dossier-osm-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(fileURLToPath(new URL("../examples/osm/", import.meta.url)), root, {
    recursive: true, filter: path => saved || !["results", "assessments"].includes(basename(path)),
  });
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  const write = (file: string, value: unknown) =>
    writeFileSync(join(root, file), typeof value === "string" ? value : JSON.stringify(value));
  const run = (selector?: string) => {
    const ws = load(root);
    const rows = select(ws, selector);
    assert.ok(rows.length, selector);
    execute(ws, rows);
    return load(root);
  };
  const view = (address: string) => {
    const row = load(root).views.get(address);
    assert.ok(row, address);
    return row;
  };
  return { root, read, write, run, view };
}

function behavior(dossier: Dossier, address: string) {
  const [, module, id] = address.split("/");
  const found = dossier.modules.find(m => m.id === module)?.behaviors.find(b => b.id === id);
  assert.ok(found, address);
  return found;
}

function modifiedTimes(root: string) {
  return readdirSync(root, { recursive: true, encoding: "utf8" }).sort().map(path =>
    [path, statSync(join(root, path), { bigint: true }).mtimeNs]);
}

test("a selected comparison includes the original stop and exposes both preserved quote slots", t => {
  const { root, read, write, run } = osm(t);
  const original = read(spec);
  const ws = load(root);
  assert.ok(select(ws).every(c => c.freshness === "unrun"));
  assert.deepEqual(select(ws, clear).map(c => c.address), [baseline, clear]);
  assert.deepEqual(select(ws, "investigations/with"), []);
  assert.throws(() => catalogAt(ws, "investigations/with"), /Unknown address/);
  const checked = run(clear);
  const study = checked.catalog.investigations.find(i => i.id === "withdraw")!;
  const [stop] = study.references;
  assert.equal(stop, checked.views.get(baseline));
  assert.equal(stop.result?.status, "violated");
  const steps = stop.result?.report.trace;
  assert.ok(Array.isArray(steps));
  assert.equal(steps.length, 2);
  assert.equal(steps[1].action, "Oracle::stop");
  assert.equal(steps[0].state.current, 714999886);
  assert.equal(steps[0].state.next, 720800000);
  assert.equal(steps[0].state.currentValid, true);
  assert.deepEqual(steps[1].state, { ...steps[0].state, stopped: true, last: "Stop" });
  assert.equal(checked.views.get(clear)?.result?.status, "holds");
  assert.equal(checked.views.get(observed)?.freshness, "unrun");
  assert.equal(read(spec), original);
  const before = modifiedTimes(root);
  assert.ok(select(load(root), clear).every(c => c.freshness === "current"));
  assert.deepEqual(modifiedTimes(root), before);
  const d: Dossier = JSON.parse(read(manifest));
  behavior(d, baseline).checks.find(c => c.id === "validity")!.assumptions = ["Reader remains authorized."];
  write(manifest, d);
  const revised = load(root);
  assert.ok(select(revised, clear).every(c => c.freshness === "current"));
  assert.notDeepEqual(revised.plans.get(baseline)!.implementation, checked.plans.get(baseline)!.implementation);
});

test("rerunning an unchanged model or old log cannot reassess a changed implementation", t => {
  const { root, read, write, run, view } = osm(t, true);
  const original = read(source);
  const assessment = recordPath(baseline, "assessments");
  const previous = read(assessment);
  assert.ok(load(root).catalog.investigations.find(i => i.id === "withdraw")?.conclusion);
  write(source, original.replace("function peek() external view toll", "function peek() external view toll stoppable"));
  for (const key of [access, observed, baseline, clear]) {
    assert.equal(view(key).freshness, "current", key);
    assert.equal(view(key).applicability.implementation?.status, "review");
    if (key !== access) assert.equal(view(key).applicability.operation?.status, "linked");
  }
  const ws = run();
  for (const [key, outcome] of [[access, "holds"], [observed, "matches"], [baseline, "violated"], [clear, "holds"]]) {
    const row = ws.views.get(key)!;
    assert.equal(row.result?.status, outcome, key);
    assert.equal(row.freshness, "current", key);
    assert.equal(row.applicability.status, "review", key);
    assert.ok(row.applicability.changed.some(k => k.includes(source)));
    assert.equal(grounded(row), false);
  }
  const study = ws.catalog.investigations.find(i => i.id === "withdraw")!;
  assert.equal(study.comparison, undefined);
  assert.equal(study.conclusion, undefined);
  assert.equal(study.conclusionStale, true);
  assert.equal(read(assessment), previous);
});

test("line citations limit source invalidation to the referenced ranges", t => {
  const { root, read, write, run, view } = osm(t);
  const d: Dossier = JSON.parse(read(manifest));
  behavior(d, access).sources = [source + "#L142-L153"];
  behavior(d, updates).sources = [source + "#L127-L140"];
  write(manifest, d);
  const current = run(access);
  assess(root, current.plans.get(access)!, current.views.get(access)!, "Reader guard checked against selected source.");
  run(updates);
  const original = read(source);
  write(source, original.replace("cur.has == 1);", "cur.has != 0);"));
  assert.deepEqual(view(access).applicability.changed, ["source:" + source + "#L142-L153"]);
  assert.equal(view(updates).freshness, "current");
  write(source, original);
  assert.equal(view(access).freshness, "current");
  write(source, original.split("\n").slice(0, 140).join("\n"));
  assert.match(view(access).applicability.changed.join(" "), /Missing source lines/);
  assert.equal(view(access).freshness, "current");
});

test("a changed measurement or transformation breaks the link even when the numbers agree", t => {
  const { root, read, write, run, view } = osm(t);
  const ws = run(observed);
  const row = ws.views.get(observed)!;
  const path = row.evidence!.find(path => path.endsWith("reads.json"))!;
  assert.ok(path);
  const plan = ws.plans.get(observed)!;
  assert.equal(row.applicability.status, "unassessed");
  assert.throws(() => assess(root, plan, row, " "), /correspondence/);
  assess(root, plan, row, "Only the projected calls and storage at the selected block.");
  assert.ok(grounded(view(observed)));
  write(path, read(path) + "\n");
  assert.ok(view(observed).applicability.operation!.changed.includes("evidence:" + path));
  assert.equal(view(observed).applicability.implementation?.status, "linked");
  assert.equal(view(observed).freshness, "current");
  const rerun = run(observed).views.get(observed)!;
  assert.equal(rerun.result?.status, "matches");
  assert.equal(rerun.applicability.status, "review");
  assert.equal(grounded(rerun), false);
});

test("bindings select snapshot values, while the recorded trace can independently diverge", t => {
  const { read, write, run, view } = osm(t);
  const d: Dossier = JSON.parse(read(manifest));
  behavior(d, observed).checks.find(c => c.id === "observed")!.maxStates = 5;
  write(manifest, d);
  run(observed);
  run(clear);
  run(updates);
  assert.equal(view(observed).result?.status, "matches");
  const snapshot: Snapshot = JSON.parse(read(checkpoint));
  snapshot.values.unused = "unrelated";
  write(checkpoint, snapshot);
  assert.equal(view(baseline).freshness, "current");
  assert.ok(!Object.hasOwn(view(observed).observation!.values, "unused"));
  write(trace, read(trace).replace("714999886", "1"));
  assert.deepEqual(view(observed).changed, ["file:" + trace]);
  assert.equal(view(baseline).freshness, "current");
  assert.equal(run(observed).views.get(observed)?.result?.status, "diverges");
  snapshot.values.ward = false;
  write(checkpoint, snapshot);
  for (const key of [baseline, clear, observed]) assert.equal(view(key).freshness, "stale", key);
  assert.equal(view(updates).freshness, "current");
  for (const row of select(run(clear), clear)) {
    assert.deepEqual(row.result?.report.outcome, { kind: "assumption", name: "can_compare" });
    assert.equal(row.result?.status, "inconclusive");
    assert.equal(row.freshness, "current");
  }
});

test("a malformed snapshot or another installation blocks execution before writing any result", t => {
  const { root, read, write, run, view } = osm(t);
  const s: Snapshot = JSON.parse(read(checkpoint));
  write(checkpoint, JSON.stringify(s).replace("714999886", "714999886.00000000000000001"));
  assert.throws(() => run(), /safe integer/);
  for (const values of [{}, { ...s.values, current: "1" }, { ...s.values, current: 1.5 }]) {
    write(checkpoint, { ...s, values });
    assert.equal(view(baseline).freshness, "stale");
    assert.match(view(clear).applicability.changed.join(" "), /Unavailable reference/);
    assert.throws(() => run(), /safe integer/);
  }
  for (const block of [{ address: "0x" + "1".repeat(40) }, { network: "other" }]) {
    write(checkpoint, { ...s, block: { ...s.block, ...block } });
    assert.throws(() => run(), /different deployment/);
  }
  write(checkpoint, { ...s, deployment: "elsewhere" });
  assert.throws(() => run(), /Unknown deployment/);
  assert.equal(existsSync(join(root, "dossiers/osm/results")), false);
});

test("an investigation resolves the named installation against its references", t => {
  const { root, read, write, run } = osm(t);
  const s: Snapshot = JSON.parse(read(checkpoint));
  const d: Dossier = JSON.parse(read(manifest));
  d.deployments!["pip-sky"].address = "0x" + "1".repeat(40);
  d.modules = [];
  delete d.conditions;
  mkdirSync(join(root, "dossiers/another"));
  write("dossiers/another/dossier.json", d);
  const ws = load(root);
  const probe = { title: "Timing", objective: "Establish the conditions for quote promotion.", checks: [ws.plans.get(advance)!.check] };
  assert.throws(() => trial(ws, probe), /Ambiguous deployment/);
  const scoped = trial(ws, { ...probe, uses: [access, controls] });
  assert.deepEqual(scoped.references.map(c => c.address), [access, controls]);
  assert.equal(scoped.checks[0].result?.status, "holds");

  const study = JSON.parse(read(inquiry));
  study.checks[0].snapshot = "alternate.json";
  write(inquiry, study);
  write("alternate.json", { ...s, block: { ...s.block, address: d.deployments!["pip-sky"].address } });
  assert.throws(() => run(clear), /different deployment/);
  assert.equal(existsSync(join(root, receiptPath(baseline))), false);
});

test("a scratch property can challenge the same checkpoint without a standing baseline or writes", t => {
  const { root, write } = osm(t);
  write("question.spock", [
    "impl Oracle { fn forced() -> Temporal { inevitably(fn(s: Oracle) { s.current == NEXT }) } }",
    "model force { ..advance; properties = [Oracle::forced]; }",
  ].join("\n"));
  const ws = load(root);
  const check = ws.plans.get(advance)!.check;
  const before = modifiedTimes(root);
  const answer = trial(ws, { title: "Progress", objective: "Test guaranteed quote promotion.",
    checks: [{ ...check, extension: "question.spock", model: "force", intent: "progress" }] });
  assert.deepEqual(answer.references, []);
  assert.equal(answer.checks[0].result?.status, "violated");
  assert.equal(answer.checks[0].applicability.status, "model-only");
  assert.equal(load(root).views.get(advance)?.freshness, "unrun");
  assert.deepEqual(modifiedTimes(root), before);
});

test("a same-block peer change invalidates its operational checks while keeping design independent", t => {
  const { root, read, write, run, view } = osm(t, true);
  const d: Dossier = JSON.parse(read(manifest));
  const s: Snapshot = JSON.parse(read(checkpoint));
  const feed = { ...d.deployments!["pip-sky"], name: "Test feed", address: "0x" + "ab".repeat(20) };
  d.deployments!.feed = feed;
  write(manifest, d);
  assert.ok(grounded(view(baseline)), "undeclared participants stay out of scope");
  s.block!.peers = { feed: "0x" + "AB".repeat(20) };
  write(checkpoint, s);
  const checked = run(clear);
  for (const row of select(checked, clear)) {
    assert.equal(row.freshness, "current");
    assert.equal(row.result?.inputs["deployment:feed"], undefined);
    assert.equal(checked.plans.get(row.address)!.operation["deployment:feed"], digest(feed));
    assess(root, checked.plans.get(row.address)!, row, "The peer is a test installation.", "operation");
  }
  feed.revision = "second revision";
  write(manifest, d);
  assert.deepEqual(view(baseline).applicability.operation?.changed, ["deployment:feed"]);
  assert.equal(view(clear).freshness, "current");
  assert.equal(view(clear).applicability.operation?.status, "review");
  assert.ok(grounded(view(controls)));
  const before = read(receiptPath(baseline));
  feed.network = "different";
  write(manifest, d);
  assert.throws(() => run(clear), /different deployment: feed/);
  feed.network = s.block!.network;
  feed.address = "0x" + "00".repeat(20);
  write(manifest, d);
  assert.throws(() => run(clear), /different deployment: feed/);
  for (const [id, reason] of [["missing", /Unknown deployment/], ["pip-sky", /repeat the primary/]] as const) {
    s.block!.peers = { [id]: feed.address };
    write(checkpoint, s);
    assert.throws(() => run(clear), reason);
  }
  assert.equal(read(receiptPath(baseline)), before);
  assert.ok(grounded(load(root).views.get(controls)!));
});

test("a standalone investigation resolves, freezes and replays all participating installations", t => {
  const { root, read, write, run } = osm(t, true);
  const s: Snapshot = JSON.parse(read(checkpoint));
  const d: Dossier = JSON.parse(read(manifest));
  const feed = { ...d.deployments!["pip-sky"], name: "Test feed", address: "CaseSensitive" };
  const writeFeed = (change: Partial<typeof feed>) => write("dossiers/feed/dossier.json",
    { ...d, modules: [], conditions: [], deployments: { feed: { ...feed, ...change } } });
  mkdirSync(join(root, "dossiers/feed"));
  writeFeed({});
  const check = { ...load(root).plans.get(advance)!.check, snapshot: "both.json" };
  const data = { title: "Joint reading", objective: "Test quote promotion.", checks: [check] };
  const peer = (address: string) => write("both.json", { ...s, block: { ...s.block, peers: { feed: address } } });
  peer("casesensitive");
  assert.throws(() => trial(load(root), data), /different deployment: feed/);
  peer(feed.address);
  assert.throws(() => trial(load(root), { ...data, uses: [access] }), /Unknown deployment: feed/);
  mkdirSync(join(root, "dossiers/investigations/joint"));
  write("dossiers/investigations/joint/investigation.json", data);
  const address = "investigations/joint/advance";
  const ws = run(address);
  const owners = readCatalog(root, address).investigations[0].checks[0].deploymentOwners!;
  assert.deepEqual(owners.map(o => o.dossier), ["feed", "osm"]);
  assert.equal(owners[0].manifest, "dossiers/feed/dossier.json");
  assert.ok(related(root, "feed").some(r => r.from === address && r.relation === "deployment"));
  assess(root, ws.plans.get(address)!, ws.views.get(address)!, "Synthetic identity check only. The model reads the original values.");
  const comparison = load(root).catalog.investigations.find(i => i.id === "joint")!.comparison;
  assert.ok(comparison);
  write("dossiers/investigations/joint/investigation.json", { ...data, conclusion: { text: "Promotion is possible.", comparison } });
  const out = freeze(load(root), "joint", join(root, "frozen"));
  const copy = load(out);
  assert.deepEqual(copy.catalog.dossiers.map(d => d.id), ["feed", "osm"]);
  assert.ok(grounded(copy.views.get(address)!));
  execute(copy, select(copy, address));
  assert.ok(grounded(load(out).views.get(address)!));

  const impact = (selector: string) => {
    const current = load(root);
    return report(current, select(current, selector), selector);
  };
  assert.deepEqual(impact("feed").withdrawnFindings, []);
  writeFeed({ revision: "revised feed" });
  assert.deepEqual(impact("feed").withdrawnFindings, ["joint"]);
  assert.deepEqual(impact("feed").checks, []);
  assert.deepEqual(impact("osm/quotes").withdrawnFindings, []);
  assert.deepEqual(load(root).views.get(address)!.applicability.operation?.changed, ["deployment:feed"]);
  assert.ok(related(root, "feed").some(r => r.from === address && r.relation === "deployment"));

  writeFeed({ address: "replacement" });
  const failed = readCatalog(root, address).investigations[0].checks[0];
  assert.equal(failed.observation, undefined);
  assert.match(failed.applicability.changed.join(" "), /different deployment: feed/);
  assert.deepEqual(impact("feed").withdrawnFindings, ["joint"]);
  assert.deepEqual(impact("osm").withdrawnFindings, ["joint"]);
  assert.ok(related(root, "feed").some(r => r.from === address && r.relation === "deployment"));
  assert.throws(() => run(address), /different deployment: feed/);

  writeFeed({});
  assert.deepEqual(impact("feed").withdrawnFindings, []);
  d.deployments!.feed = { ...feed, revision: "conflict" };
  write(manifest, d);
  assert.throws(() => trial(load(root), data), /Ambiguous deployment: feed/);
  assert.ok(!related(root, "feed").some(r => r.from === address && r.relation === "deployment"));
  assert.ok(grounded(load(out).views.get(address)!));
});

test("module dependencies stale on edits or removal, and explicit groups exclude unrelated files", t => {
  const { root, read, write, run, view } = osm(t);
  mkdirSync(join(root, "rules"));
  const dependency = "rules/read.spock";
  const original = read(spec);
  const entry = original.replace("if self.reader { Some((self.current,", "if self.reader && ACTIVE { Some((self.current,");
  assert.notEqual(entry, original);
  write(dependency, "const ACTIVE: Bool = true;");
  write("rules/alias.spock", "use rules::read::ACTIVE; const ENABLED: Bool = ACTIVE;");
  write(spec, "use rules::alias::ENABLED;\n// use ignored::EXTRA;\n" + entry.replace("&& ACTIVE", "&& ENABLED"));
  assert.equal(run(access).views.get(access)?.result?.status, "holds");
  write("ignored.spock", "const EXTRA: Int = 1;");
  assert.equal(view(access).freshness, "current");
  write(dependency, "const ACTIVE: Bool = false;");
  assert.deepEqual(view(access).changed, ["file:" + dependency]);
  assert.equal(view(access).result?.status, "holds");
  assert.equal(run(access).views.get(access)?.result?.status, "violated");
  unlinkSync(join(root, dependency));
  assert.equal(view(access).freshness, "stale");
  assert.equal(run(access).views.get(access)?.result?.status, "error");
  write(dependency, "const ACTIVE: Bool = true;");
  for (const clause of ["*", "{ACTIVE}"]) {
    write("rules.spock", "Unrelated text");
    write(spec, "use rules::read::" + clause + ";\n" + entry);
    const ws = run(access);
    assert.equal(ws.views.get(access)?.result?.status, "holds");
    assert.ok(!ws.sources.has("rules.spock"));
    write("rules.spock", "Changed unrelated text");
    assert.equal(view(access).freshness, "current");
  }
});

test("current describes the inputs even for incomplete searches and model errors", t => {
  const { root, read, write, run } = osm(t);
  const d: Dossier = JSON.parse(read(manifest));
  const checks = behavior(d, access).checks;
  const check = checks.find(c => c.id === "access")!;
  checks.push({ ...check, id: "missing", model: "absent" });
  check.maxStates = 1;
  write(manifest, d);
  const ws = run("osm/quotes");
  assert.equal(ws.views.get(access)?.result?.status, "inconclusive");
  assert.equal(ws.views.get("osm/quotes/read/missing")?.result?.status, "error");
  assert.ok(select(ws, "osm/quotes").every(c => c.freshness === "current"));
  assert.throws(() => assess(root, ws.plans.get(access)!, ws.views.get(access)!, "Incomplete"), /conclusive/);
  const permission = "osm/quotes/permissions";
  assert.equal(catalogAt(ws, permission).dossiers[0].modules[0].behaviors[0].checks.length, 0);
  assert.deepEqual(select(ws, permission), []);
});

test("damaged or misplaced receipts cannot supply results, and assessments have a separate checksum", t => {
  const { read, write, view } = osm(t, true);
  const path = receiptPath(access);
  const original = read(path);
  const modified = JSON.parse(original);
  modified.result.status = "violated";
  // A valid outer checksum must not hide a broken binding to the inputs.
  const unbound = JSON.parse(original);
  unbound.result.inputs = {};
  unbound.checksum = digest({ address: access, result: unbound.result });
  for (const bad of [modified, unbound, "{", read(receiptPath(controls))]) {
    write(path, bad);
    const check = view(access);
    assert.equal(check.freshness, "stale");
    assert.equal(check.result, undefined);
    assert.match(check.changed.join(" "), /Damaged or misplaced result|invalid JSON/);
  }
  const prior = JSON.parse(original);
  prior.result.engine = "0.16.0";
  prior.checksum = digest({ address: access, result: prior.result });
  write(path, prior);
  assert.deepEqual(view(access).changed, ["Spock version"]);
  write(path, original);
  assert.ok(grounded(view(access)));
  const assessment = recordPath(access, "assessments");
  const file = JSON.parse(read(assessment));
  file.assessment.implementation.basis = "Incorrectly broadened scope";
  write(assessment, file);
  assert.equal(view(access).freshness, "current");
  assert.equal(view(access).applicability.status, "review");
  assert.equal(grounded(view(access)), false);
});

test("symlinks cannot redirect spec reads or result writes", t => {
  const { root, run, view } = osm(t);
  const path = join(root, spec);
  const copy = join(root, "copy.spock");
  renameSync(path, copy);
  symlinkSync(copy, path);
  assert.match(view(access).changed.join(" "), /links/);
  assert.throws(() => run(access), /links/);
  unlinkSync(path);
  renameSync(copy, path);
  const target = join(root, "redirect");
  mkdirSync(target);
  symlinkSync(target, join(root, "dossiers/osm/results"), "dir");
  assert.throws(() => run(access), /links/);
  assert.deepEqual(readdirSync(target), []);
});

test("the workspace refuses ambiguous checks, bad paths and unknown references", t => {
  const { root, read, write } = osm(t);
  const original = read(manifest);
  const badChecks: [object, RegExp][] = [
    [{ unknown: true }, /Unexpected field/],
    [{ id: "observed" }, /Duplicate/],
    [{ spec: "../outside.spock" }, /relative workspace path/],
    [{ extension: spec }, /different native/],
    [{ intent: "verified" }, /Unknown intent/],
    [{ evidence: [receiptPath(access)] }, /Generated results/],
    [{ evidence: [recordPath(access, "assessments")] }, /Generated results/],
    [{ scope: "counterfactual" }, /investigations/],
    [{ scope: "operational" }, /require a snapshot/],
    [{ mode: "trace" }, /trace file/],
    [{ mode: "prove", maxStates: 5 }, /maxStates/],
  ];
  for (const [fields, reason] of badChecks) {
    const d: Dossier = JSON.parse(original);
    Object.assign(behavior(d, access).checks.find(c => c.id === "access")!, fields);
    write(manifest, d);
    assert.throws(() => load(root), reason);
  }
  write(manifest, "{");
  assert.throws(() => load(root), /invalid JSON/);
  const undeclared: Dossier = JSON.parse(original);
  behavior(undeclared, access).participants = ["Unlisted"];
  write(manifest, undeclared);
  assert.throws(() => load(root), /Unknown participant Unlisted/);
  behavior(undeclared, access).participants = ["Reader", "Reader"];
  write(manifest, undeclared);
  assert.throws(() => load(root), /Duplicate participant/);
  write(manifest, original);
  const study = JSON.parse(read(inquiry));
  write(inquiry, { ...study, uses: [baseline] });
  assert.throws(() => load(root), /Duplicate investigation reference/);
  write(inquiry, { ...study, baseline: "unknown/check/at/path", groups: [] });
  assert.throws(() => load(root), /Unknown dossier check/);
});
