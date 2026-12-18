import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readCatalog } from "../src/query.ts";
import { organize } from "../explorer/reader.ts";
import { feed, readActivity } from "../explorer/activity.ts";

const example = fileURLToPath(new URL("../examples/osm", import.meta.url));
const read = () => readCatalog(example);
const day = 86_400_000;
// Anchor the window to the fixture's saved work even after a fresh example run.
const at = Math.max(...organize(read()).checks.flatMap(c =>
  [c.result?.checkedAt, c.applicability.assessedAt].map(date => date ? Date.parse(date) : 0))) + 1000;

test("a current violation and unchecked behaviors do not enter Needs attention", () => {
  const book = organize(read());
  const activity = readActivity(book, at);
  assert.equal(book.resolve("#/changes/recent"), book.resolve("#/changes"));
  assert.equal(book.alerts, 0);
  assert.deepEqual(feed(book, activity, false), []);
  const recent = feed(book, activity, true);
  assert.equal(recent.length, book.checks.length + 1);
  assert.equal(recent.filter(row => row.model === "violated").length, 1);
  assert.equal(recent.some(row => row.page.kind === "investigation"), false);
  assert.equal(recent.some(row => row.event?.detected), false);
  assert(recent.every((row, i) => !i || recent[i-1].event!.at >= row.event!.at));
  assert.deepEqual(readActivity(book, at + day, activity).records, activity.records);
  const old = readActivity(book, at + 31 * day, activity);
  assert.deepEqual(feed(book, old, true), []);
  assert.equal(feed(book, old, true, true).length, recent.length);
});

test("editing a section coverage goal appears only on its own record in Recent changes", () => {
  const catalog = read();
  const before = readActivity(organize(catalog), at);
  const updates = catalog.dossiers[0].modules.find(m => m.id === "updates")!;
  updates.coverageGoal!.remaining.push("Check a source change during the wait.");
  const book = organize(catalog);
  const after = readActivity(book, at + day, before);
  assert.deepEqual(feed(book, after, true).filter(r => r.event?.detected).map(r => r.page.path),
    ["#/dossiers/osm/updates"]);
  assert.deepEqual(feed(book, after, false), []);
});

test("detected changes and a cleared review survive refresh but never become saved history", () => {
  const original = organize(read());
  const before = readActivity(original, at);
  const catalog = read();
  const check = catalog.dossiers[0].modules.flatMap(m => m.behaviors).flatMap(b => b.checks).find(c => c.id === "validity")!;
  check.freshness = "stale";
  check.result = undefined;
  check.applicability.status = "review";
  const study = catalog.investigations[0];
  study.conclusionStale = true;
  study.conclusion = undefined;
  const changed = organize(catalog);
  const during = readActivity(changed, at + day, before);
  const pending = feed(changed, during, false);
  assert.deepEqual(changed.reviews.get("#/dossiers/osm/operations/stop")?.map(p => p.id), ["validity"]);
  assert.equal(pending.length, 3);
  assert.equal(pending.length, changed.alerts);
  assert(pending.every(r => r.event?.detected && r.event.at === at + day));
  assert(pending.some(r => r.event?.previous === "violated" && r.model === "stale"));
  assert(pending.some(r => r.event?.label === "Finding withdrawn"));
  const restored = readActivity(original, at + 2 * day, during);
  assert.deepEqual(feed(original, restored, false), []);
  const recent = feed(original, restored, true);
  assert.equal(recent.filter(r => r.event?.label === "Review cleared").length, 3);
  assert(recent.some(r => r.event?.previous === "stale" && r.model === "violated"));
  assert.equal(feed(original, readActivity(original, at + 2 * day), true).some(r => r.event?.detected), false);
});

test("undated withdrawals and open checks remain actionable without inventing event dates", () => {
  const catalog = read();
  const study = catalog.investigations[0];
  study.conclusionStale = true;
  study.conclusion = undefined;
  const check = study.checks[0];
  check.freshness = "unrun";
  check.result = undefined;
  check.applicability = {status:"unassessed", changed:[]};
  const book = organize(catalog);
  const activity = readActivity(book, at);
  assert.equal(book.alerts, 2);
  assert.equal(feed(book, activity, false).filter(r => !r.event).length, 2);
  assert(!feed(book, activity, true).some(r => r.attention));
});

test("a failed shared binding requirement appears in Changes before a finding is saved", () => {
  const catalog = read();
  const study = catalog.investigations[0];
  delete study.comparison;
  delete study.conclusion;
  study.groupIssues = ["Alternative uses different bindings."];
  const book = organize(catalog);
  assert.equal(book.alerts, 1);
  assert.deepEqual(feed(book, readActivity(book, at), false).map(r => r.page.path), ["#/investigations/withdraw"]);
});

test("a later layer assessment supersedes an earlier model run without duplicating an address", () => {
  const catalog = read();
  const check = catalog.investigations[0].checks[0];
  check.result!.checkedAt = new Date(at - day).toISOString();
  check.applicability.implementation!.assessedAt = new Date(at - 10).toISOString();
  check.applicability.operation!.assessedAt = new Date(at - 5).toISOString();
  check.applicability.implementation!.status = "review";
  check.applicability.status = "review";
  const book = organize(catalog);
  const activity = readActivity(book, at);
  const matching = feed(book, activity, true).filter(r => r.page.kind === "check" && r.page.check === check);
  assert.equal(matching.length, 1);
  assert.equal(matching[0].event?.label, "Operation assessed");
  assert.equal(matching[0].event?.at, at - 5);
  assert.equal(matching[0].attention, true);
  assert.equal(feed(book, activity, false).length, book.alerts);
});

test("a reasoning review has its own date and a joint assessment produces one event", () => {
  const catalog = read();
  const check = catalog.investigations[0].checks[0];
  const a = check.applicability;
  const assessedAt = new Date(at).toISOString();
  a.reasoning = {status:"linked", changed:[], assessedAt, basis:"The arithmetic applies to these calls."};
  function labels() {
    const book = organize(catalog);
    return feed(book, readActivity(book, at), true)
      .filter(r => r.page.kind === "check" && r.page.check === check)
      .map(r => r.event?.label);
  }
  assert.deepEqual(labels(), ["Reasoning assessed"]);
  a.operation!.assessedAt = a.implementation!.assessedAt = assessedAt;
  assert.deepEqual(labels(), ["Assessments saved"]);
});
