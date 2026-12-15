import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { assess } from "../src/assessment.ts";
import { pretty, replace } from "../src/files.ts";
import { freeze } from "../src/freeze.ts";
import { readCatalog, search } from "../src/query.ts";
import { participant } from "../src/report.ts";
import { dossier, investigation } from "../src/schema.ts";
import { buildIndex } from "../src/store.ts";
import type { ComparisonGroup, Condition, Investigation } from "../src/types.ts";
import { catalogAt, execute, load, select, trial } from "../src/workspace.ts";

const manifest = "dossiers/settlement/dossier.json";
const decision = "investigations/repayment";
const inquiry = decision + "/investigation.json";
const baseline = "settlement/fees/credit/automatic";
const fixture = join(import.meta.dirname, "fixtures/vat");
const condition: Condition = {
  id: "settled", title: "Debt extinguished", meaning: "No debt remains with the Vow.",
  behaviors: ["fees/credit", "fees/release"], predicates: ["Ledger::settled"],
  limits: ["Only the Vow carries unbacked debt in this model."],
};
const group: ComparisonGroup = {
  id: "timing", title: "Timing of repayment", premises: ["One mature batch."], outcomes: ["Outstanding balance"],
  alternatives: [
    { check: baseline, change: "Test immediate repayment at accrual." },
    { check: "path", change: "Allow subsequent calls and test reachability." },
  ],
};

function records() {
  const doc = dossier(JSON.parse(readFileSync(join(fixture, manifest), "utf8")));
  const [behavior] = doc.modules[0].behaviors;
  const [balance, immediate, path] = behavior.checks;
  behavior.checks = [immediate];
  doc.modules[0].behaviors.push(
    { id: "release", title: "Debt release", description: "Release frees a batch.", checks: [] },
    { id: "identity", title: "Debt identity", description: "The ledger balances.", checks: [balance] },
  );
  doc.conditions = [structuredClone(condition)];
  const study: Investigation = {
    title: "Repayment timing", objective: "Compare immediate and reachable settlement.",
    baseline, checks: [path], groups: [structuredClone(group)],
  };
  return { doc, study };
}

function setup(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "dossier-conditions-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(fixture, "dossiers/settlement"), join(root, "dossiers/settlement"), { recursive: true });
  const { doc, study } = records();
  const save = () => {
    replace(root, manifest, pretty(doc));
    replace(root, inquiry, pretty(study));
  };
  save();
  return { root, doc, study, save };
}

test("conditions and comparisons require distinct members and explicit local links", () => {
  const { doc, study } = records();
  const describe = (...conditions: unknown[]) => dossier({ ...doc, conditions });
  const compare = (...groups: unknown[]) => investigation({ ...study, groups });
  assert.throws(() => describe(condition, condition), /Duplicate condition id/);
  assert.throws(() => describe({ ...condition, title: "Paid?" }), /declarative/);
  assert.throws(() => describe({ ...condition, meaning: " " }), /meaning/);
  assert.throws(() => describe({ ...condition, behaviors: [] }), /condition behavior/);
  assert.throws(() => describe({ ...condition, behaviors: ["fees/credit", "fees/credit"] }), /Duplicate/);
  assert.throws(() => describe({ ...condition, behaviors: ["fees/unknown"] }), /Unknown behavior/);
  assert.throws(() => describe({ ...condition, predicates: ["Ledger::settled()"] }), /predicate name/);
  assert.throws(() => describe({ ...condition, guard: "vow_sin == 0" }), /Unexpected field/);
  assert.throws(() => compare(group, group), /Duplicate comparison group id/);
  assert.throws(() => compare({ ...group, outcomes: [] }), /outcome/);
  assert.throws(() => compare({ ...group, premises: [] }), /premise/);
  assert.throws(() => compare({ ...group, alternatives: [group.alternatives[0]] }), /two alternatives/);
  const alternative = (check: string, change = "Changed") => compare({
    ...group, alternatives: [group.alternatives[0], { check, change }],
  });
  assert.throws(() => alternative(baseline), /Duplicate alternative/);
  assert.throws(() => alternative("path", " "), /alternative change/);
  assert.throws(() => alternative("settlement/fees/identity/balance"), /Unknown check/);
  assert.throws(() => alternative("missing"), /Unknown check/);
  assert.doesNotThrow(() => investigation({ ...study, checks: [], uses: ["settlement/fees/identity/balance"],
    groups: [{ ...group, alternatives: [group.alternatives[0], { check: "settlement/fees/identity/balance", change: "Check accounting." }] }] }));
});

test("conditions are discoverable from unchecked behaviors and scoped with the selected records", t => {
  const { root, doc, study, save } = setup(t);
  study.checks.push({ ...study.checks[0], id: "other" });
  save();
  const ws = load(root);
  for (const indexed of [false, true]) {
    if (indexed) buildIndex(root);
    assert.deepEqual(search(root, "extinguished", { kind: "behavior" }).map(b => b.address).sort(),
      ["settlement/fees/credit", "settlement/fees/release"]);
    assert.deepEqual(search(root, "mature batch", { kind: "investigation" }).map(i => i.address), [decision]);
    assert.deepEqual(readCatalog(root, baseline).dossiers[0].conditions, [{ ...condition, behaviors: ["fees/credit"] }]);
    assert.deepEqual(participant(readCatalog(root), "Jug").dossiers[0].conditions, [{ ...condition, behaviors: ["fees/credit"] }]);
    assert.deepEqual(readCatalog(root, decision + "/path").investigations[0].groups, [group]);
    assert.equal(readCatalog(root, decision + "/other").investigations[0].groups, undefined);
  }
  assert.deepEqual(catalogAt(ws, "settlement").dossiers[0].conditions, doc.conditions);
  assert.deepEqual(ws.catalog.dossiers[0].conditions, doc.conditions);
  assert.deepEqual(trial(ws, study).groups, [group]);
  assert.throws(() => trial(ws, { ...study, baseline: undefined }), /Unknown check/);
});

test("groups bind findings and condition edits reopen just the relevant implementation reviews", t => {
  const { root, doc, study, save } = setup(t);
  for (const b of doc.modules[0].behaviors) b.sources = ["accounting.txt"];
  replace(root, "accounting.txt", "One mature batch and one rate change.");
  save();
  const ws = load(root);
  execute(ws, select(ws));
  const ran = load(root);
  for (const c of ran.views.values()) assess(root, ran.plans.get(c.address)!, c, "Single-batch fixture.");
  const original = load(root).catalog.investigations[0];
  assert.ok(original.comparison);
  study.conclusion = { text: "Later calls can settle the debt.", comparison: original.comparison };
  save();
  const saved = load(root);
  assert.equal(saved.catalog.investigations[0].conclusion, study.conclusion.text);
  const frozen = load(freeze(saved, "repayment", join(root, "copy")));
  assert.equal(frozen.catalog.investigations[0].comparison, original.comparison);
  assert.deepEqual(frozen.catalog.dossiers[0].conditions, [{ ...condition, behaviors: ["fees/credit"] }]);
  assert.deepEqual(frozen.catalog.investigations[0].groups, [group]);
  study.groups![0].alternatives[0].change = "Consider a separate payment.";
  save();
  const regrouped = load(root);
  assert.ok(regrouped.catalog.investigations[0].conclusionStale);
  assert.ok(select(regrouped).every(c => c.freshness === "current" && c.applicability.status === "linked"));
  study.groups = [group];
  doc.conditions![0].behaviors = ["fees/credit"];
  save();
  assert.equal(load(root).catalog.investigations[0].comparison, original.comparison);
  doc.conditions![0].meaning = "No debt remains at any account.";
  save();
  const revised = load(root);
  assert.ok(select(revised).every(c => c.freshness === "current"));
  assert.equal(revised.views.get(baseline)?.applicability.status, "review");
  assert.equal(revised.views.get(decision + "/path")?.applicability.status, "review");
  assert.equal(revised.views.get("settlement/fees/identity/balance")?.applicability.status, "linked");
  assert.ok(revised.catalog.investigations[0].conclusionStale);
});
