import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readCatalog } from "../src/query.ts";
import { emptyFilters, filterTree, guidanceEntries, recordCount, visibleCollection, within } from "../explorer/navigation.ts";
import { helpFor } from "../explorer/help.ts";
import { organize } from "../explorer/reader.ts";
import { study } from "./fixtures/allocator/study.ts";

// Exercise the browser's projection of native evidence without a browser dependency.
const reader = {
  ...await import(new URL("../explorer/reader.ts", import.meta.url).href),
  ...await import(new URL("../explorer/evidence.ts", import.meta.url).href),
  ...await import(new URL("../explorer/api.ts", import.meta.url).href),
};

test("Explorer keeps the return to state zero in a native progress counterexample", () => {
  const { checks } = study();
  const progress = checks.find(c => c.id === "progress")!.result!.report;
  assert.equal(reader.traceLoop(progress.trace, progress), "State 1 → Buffer::decline → State 0");
  const shared = checks.find(c => c.id === "shared")!.result!.report;
  assert.equal(reader.traceLoop(shared.trace, shared), undefined);
  const loop = { back_to: 1, back_step: { action: "State::wait", args: [false, 0] } };
  assert.equal(reader.traceLoop(progress.trace, loop), "State 1 → State::wait(false, 0) → State 1");
});

test("deferred trace ranges preserve every step and compare with the preceding native state", () => {
  const steps = Array.from({ length: 5001 }, (_, n) => ({ state: { n, ready: false } }));
  const ranges = reader.traceRanges(steps.length);
  assert.ok(ranges.some((r: { deferred: boolean }) => r.deferred));
  assert.equal(ranges[0].deferred, false);
  assert.equal(ranges.at(-1).deferred, false);
  let expected = 0;
  for (const { first, last } of ranges) {
    assert.equal(first, expected);
    assert.ok(last >= first);
    expected = last + 1;
    if (first) assert.deepEqual(reader.stateDelta(steps, first), {
      changes: ["n = " + (first - 1) + " → " + first], same: ["ready = false"],
    });
  }
  assert.equal(expected, steps.length);
  assert.deepEqual(reader.stateDelta([{ state: { old: 0 } }, { state: { value: null } }], 1),
    { changes: ["old = 0 → ∅", "value = ∅ → null"], same: [] });
});

test("Explorer groups by folder and keeps search links stable when a manifest moves", () => {
  const osm = { kind: "dossier", address: "osm", manifest: "modules/prices/dossiers/live/osm/dossier.json" };
  const feed = { ...osm, address: "feed", manifest: "modules/prices/dossiers/live/feed/dossier.json" };
  const vat = { ...osm, address: "vat", manifest: "modules/ledger/dossiers/live/vat/dossier.json" };
  const groups = reader.byFolder([osm, vat, feed]);
  assert.deepEqual([...groups], [["modules/prices/dossiers/live", [osm, feed]], ["modules/ledger/dossiers/live", [vat]]]);
  assert.equal(reader.hitPath(osm), "#/dossiers/osm");
  assert.equal(reader.hitPath({ ...osm, manifest: "dossiers/osm/dossier.json" }), "#/dossiers/osm");
  for (const [kind, address, path] of [
    ["section", "osm/quotes", "dossiers/osm/quotes"],
    ["behavior", "osm/quotes/read", "dossiers/osm/quotes/read"],
    ["check", "osm/quotes/read/access", "dossiers/osm/quotes/read/access"],
    ["investigation", "investigations/withdraw", "investigations/withdraw"],
    ["check", "investigations/withdraw/clear", "investigations/withdraw/clear"],
    ["guidance", "guidance/unit", "guidance/unit"],
  ]) assert.equal(reader.hitPath({ kind, address }), "#/" + path);
});

test("search labels use the query's current status even if the open page still has an older result", () => {
  const page = { type: "Check", record: { freshness: "current", result: { status: "holds" } } };
  assert.equal(reader.hitLabel({ kind: "check", status: "stale", applicability: "review" }, page),
    "Spock check · stale · Needs review");
  assert.equal(reader.hitLabel({ kind: "guidance", status: "review" }), "guidance · Needs review");
});

test("a current proposition retains its operational basis through an implementation review", () => {
  const check = {
    freshness: "current", result: { status: "violated" },
    applicability: {
      status: "review",
      implementation: { status: "review", assessedAt: "2026-06-01", basis: "Checked the guards." },
      operation: { status: "linked", assessedAt: "2026-06-02", basis: "Reproduced both reads." },
    },
    snapshot: "observations/block.json", evidence: ["observations/reads.json"], implementationEvidence: ["test/guards.t.sol"],
  };
  assert.equal(reader.recordLabel({ type: "Check", record: check }), "Spock check · violated · Needs review");
  assert.deepEqual(reader.assessment(check, "implementation"), {
    ...check.applicability.implementation, name: "Implementation", basisLabel: "Previous basis",
  });
  assert.deepEqual(reader.assessment(check, "operation"), {
    ...check.applicability.operation, name: "Operation", basisLabel: "Author’s basis",
  });
  assert.deepEqual(reader.supportingFiles(check, "implementation"), check.implementationEvidence);
  assert.deepEqual(reader.supportingFiles(check, "operation"), check.evidence);
  check.applicability.implementation.status = "linked";
  check.applicability.operation.status = "review";
  assert.equal(reader.assessment(check, "implementation").basisLabel, "Author’s basis");
  assert.equal(reader.assessment(check, "operation").basisLabel, "Previous basis");
  const design = { evidence: ["test/guards.t.sol"], applicability: { status: "unassessed" } };
  assert.deepEqual(reader.supportingFiles(design, "implementation"), design.evidence);
  assert.equal(reader.supportingFiles(design, "operation"), undefined);
  assert.equal(reader.assessment(design, "operation"), undefined);
});

test("source identity belongs to a verified response and missing ranges keep navigable references", () => {
  const repository = "https://example.org/oracles";
  const commit = "a".repeat(40);
  const hash = "b".repeat(64);
  const headers = new Headers({
    "X-Dossier-Repository": encodeURIComponent(repository), "X-Dossier-Commit": commit, "X-Dossier-SHA256": hash,
  });
  assert.deepEqual(reader.sourceIdentity(headers), { repository, commit, hash });
  headers.delete("X-Dossier-SHA256");
  assert.equal(reader.sourceIdentity(headers), undefined);
  const ref = "source:@oracles/src/osm.sol#L1-L2";
  assert.deepEqual(reader.changedInputs([ref + " · Missing pinned source", ref, "evidence:observations/reads.json"]), [
    { name: ref, path: "@oracles/src/osm.sol#L1-L2", problem: "Missing pinned source" },
    { name: "evidence:observations/reads.json", path: "observations/reads.json", problem: "" },
  ]);
});

test("check links and search results label Spock checks with their exact current outcome or freshness", () => {
  for (const status of ["holds", "violated", "matches", "diverges", "proved", "inconclusive", "error", "stale", "unrun"]) {
    const freshness = ["stale", "unrun"].includes(status) ? status : "current";
    const result = status === "unrun" ? undefined : { status: status === "stale" ? "holds" : status };
    const applicability = status === "stale" ? "review" : "unassessed";
    const record = { freshness, result, applicability: { status: applicability } };
    const expected = "Spock check · " + status + (applicability === "review" ? " · Needs review" : "");
    assert.equal(reader.recordLabel({ type: "Check", record }), expected);
    assert.equal(reader.hitLabel({ kind: "check", status, applicability }), expected);
  }
});

const example = fileURLToPath(new URL("../examples/osm", import.meta.url));

test("page help follows resolved records, nested folders and the active Changes view", () => {
  const book = organize(readCatalog(example));
  const help = (path: string) => helpFor(book.resolve(path), path === "#/changes/recent");
  assert.equal(help("#/dossiers").title, "Dossier");
  assert.equal(help("#/investigations").title, "Investigation");
  assert.equal(help("#/guidance").title, "Guidance");
  assert.equal(help("#/guidance/folder/foundations").title, "Guidance folders");
  assert.equal(help("#/guidance/authority-scope").title, "Guidance entry");
  assert.equal(help("#/changes").title, "Needs attention");
  assert.equal(help("#/changes/recent").title, "Recent changes");
  assert.equal(help("#/missing").title, "Record unavailable");
  for (const page of book.pages.values()) {
    const {topics} = helpFor(page, false);
    assert.ok(topics.length > 0, page.path);
    assert.equal(new Set(topics.map(([name]) => name)).size, topics.length, page.path);
  }
});

test("check help distinguishes recorded starts and counterexamples from matching traces", () => {
  const book = organize(readCatalog(example));
  const topics = (path: string) => {
    const page = book.resolve("#/dossiers/osm/" + path);
    assert(page?.kind === "check");
    return helpFor(page, false).topics.map(([name]) => name);
  };
  const stop = topics("operations/stop/validity");
  const read = topics("quotes/read/observed");
  assert.ok(stop.includes("Recorded checkpoint") && stop.includes("Counterexample"));
  assert.ok(!stop.includes("Trace coverage"));
  assert.ok(read.includes("Trace coverage") && !read.includes("Divergence"));
  assert.ok(!read.includes("Recorded checkpoint") && !read.includes("Counterexample"));
});

test("the pool search counts three states but returns only its starting state", () => {
  const pool = fileURLToPath(new URL("../examples/pool", import.meta.url));
  const page = organize(readCatalog(pool)).resolve("#/dossiers/pool/claims/payment/short");
  assert(page?.kind === "check" && page.check.result);
  const result = page.check.result;
  assert.equal(result.report.distinct, 3);
  const [path] = reader.modelPaths(result);
  assert.equal(path.steps.length, 1);
  assert.equal(path.title, "Starting state where the property fails");
  const topics = helpFor(page, false).topics.map(([name]) => name);
  assert.ok(topics.includes("Search and trace") && !topics.includes("Counterexample"));
});

test("Explorer distinguishes the violated proposition from its behavior and from changes to its evidence", () => {
  const catalog = readCatalog(example);
  const book = organize(catalog);
  const article = book.resolve("#/dossiers/osm/operations/stop");
  assert(article?.kind === "behavior");
  assert.equal(book.resolve("")?.path, "#/dossiers/osm");
  assert.equal(book.resolve("#/dossiers/osm/missing"), undefined);
  assert.equal(book.resolve("#/investigations")?.path, "#/investigations/withdraw");
  assert.equal(book.resolve("#/guidance")?.path, "#/guidance");
  assert.equal(book.resolve("#/guidance/authority-scope")?.parent?.path, "#/guidance/folder/foundations");
  assert.equal(book.alerts, 0);
  assert.equal(book.checks.length, 8, "The investigation reference cannot duplicate a check");
  assert.deepEqual(book.uses(article.behavior.checks), catalog.investigations);
  assert.equal(book.affected(article.behavior), false);
  const check = book.resolve(article.path + "/validity");
  assert(check?.kind === "check");
  assert.equal(check.check.result?.status, "violated");
  assert.deepEqual(book.sourceFor(check.check), article.behavior.sources);
  check.check.applicability.status = "review";
  catalog.investigations[0].conclusionStale = true;
  const revised = organize(catalog);
  assert.equal(revised.affected(article.behavior), true);
  assert.deepEqual(revised.impacted, [check.check]);
  assert.deepEqual(revised.studies, catalog.investigations);
  assert.deepEqual(revised.reviews.get(article.path)?.map(p => p.id), ["validity"]);
  assert.equal(revised.alerts, 3, "The claim, its check and the dependent decision each need attention");
});

test("a moved dossier keeps its links and passes down pending guidance even to unchecked behaviors", () => {
  const catalog = readCatalog(example);
  const d = catalog.dossiers[0];
  d.manifest = "oracles/dossiers/osm/dossier.json";
  const entry = catalog.guidance![0];
  entry.status = "review";
  d.guidance = [entry.id];
  const book = organize(catalog);
  const check = book.resolve("#/dossiers/osm/quotes/read/access");
  assert.equal(check?.manifest, d.manifest);
  assert.deepEqual(check?.guidance, [entry.id]);
  assert.equal(book.pending(check), true);
  const unchecked = book.behaviors.filter(b => !b.checks.length);
  assert.equal(unchecked.length, 3);
  assert(unchecked.every(book.affected));
  assert.deepEqual(book.waiting, [entry]);
  assert.deepEqual(book.impacted, []);
});

test("Guidance folder links survive filtering and an entry URL survives moving the entry", () => {
  const catalog = readCatalog(example);
  const entry = catalog.guidance![0];
  catalog.guidance!.push(
    {...entry, id: "unit", owner: "Ledger maintainers", kind: "unit", status: "draft",
      manifest: "guidance/accounting/debt/unit/entry.json"},
    {...entry, id: "time", kind: "time", manifest: "dossiers/guidance/accounting/clocks/time/entry.json"},
    {...entry, id: "flat", kind: "term", manifest: "guidance/flat/entry.json"},
  );
  const book = organize(catalog);
  const root = book.resolve("#/guidance")!;
  const accounting = book.resolve("#/guidance/folder/accounting")!;
  const debt = book.resolve("#/guidance/folder/accounting/debt")!;
  const unit = book.resolve("#/guidance/unit")!;
  assert.equal(unit.parent, debt);
  assert(within(unit, accounting));
  assert.equal(recordCount(root), 4);
  assert.equal(recordCount(accounting), 2);
  assert.equal(root.children[0].title, "Foundations");
  const filtered = filterTree(book, root, {text:"ledger debt", type:"unit", status:"draft"});
  assert.deepEqual(guidanceEntries(visibleCollection(filtered, accounting)).map(page => page.path), [unit.path]);
  assert.equal(recordCount(filtered), 1);
  assert.equal(recordCount(visibleCollection(filtered, root.children[0])), 0);
  assert.equal(visibleCollection(filtered, unit), unit);
  assert.equal(recordCount(root), 4);
  entry.manifest = "dossiers/guidance/accounting/debt/authority-scope/entry.json";
  const moved = organize(catalog);
  assert.equal(moved.resolve("#/guidance/authority-scope")?.parent?.path, debt.path);
  assert.equal(moved.resolve("#/guidance/folder/foundations"), undefined);
});

test("the guidance index shows direct entries above nested folder headings at each depth", () => {
  const catalog = readCatalog(example);
  const entry = catalog.guidance![0];
  catalog.guidance!.push(
    {...entry, id:"unit", manifest:"dossiers/guidance/accounting/debt/unit/entry.json"},
    {...entry, id:"rounding", manifest:"dossiers/guidance/accounting/rounding/entry.json"},
    {...entry, id:"flat", manifest:"dossiers/guidance/flat/entry.json"},
  );
  const book = organize(catalog);
  const ids = (path: string) => guidanceEntries(book.resolve(path)!).map(p => p.entry.id);
  assert.deepEqual(ids("#/guidance"), ["flat", entry.id, "rounding", "unit"]);
  assert.deepEqual(ids("#/guidance/folder/accounting"), ["rounding", "unit"]);
});

test("sidebar filters retain matching branches without narrowing the full catalog", () => {
  const book = organize(readCatalog(example));
  const [dossiers, studies] = book.roots;
  const select = (status: string) => filterTree(book, dossiers, {...emptyFilters,status});
  const unchecked = select("unchecked").children.flatMap(d => d.children.flatMap(m => m.children));
  assert.equal(unchecked.length, 3);
  assert(unchecked.every(p => !p.children.length));
  const checks = select("recorded").children.flatMap(d => d.children.flatMap(m => m.children.flatMap(b => b.children)));
  assert.equal(checks.length, 3);
  assert(checks.every(p => p.kind === "check" && p.check.observation?.kind === "recorded"));
  assert.equal(recordCount(filterTree(book, dossiers, {...emptyFilters,type:"system"})), 0);
  assert.equal(recordCount(filterTree(book, studies, {...emptyFilters,status:"withdrawn"})), 0);
  assert.equal(recordCount(filterTree(book, studies, {...emptyFilters,status:"retained"})), 1);
  assert.equal(book.checks.length, 8);
  assert.equal(book.behaviors.length, 7);
});
