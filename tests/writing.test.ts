import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { create } from "../src/create.ts";
import { search } from "../src/query.ts";
import { dossier, guidanceEntry, investigation } from "../src/schema.ts";
import { buildIndex, indexStatus } from "../src/store.ts";
import { load } from "../src/workspace.ts";

const sample = join(import.meta.dirname, "../examples/osm");
const oracle = "dossiers/osm/dossier.json";
const study = "investigations/withdraw";
const inquiry = "dossiers/" + study + "/investigation.json";
const validity = "osm/operations/stop/validity";
function copy(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "dossier-writing-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(sample, root, { recursive: true });
  return {
    root,
    read: (path: string) => JSON.parse(readFileSync(join(root, path), "utf8")),
    write: (path: string, value: unknown) => writeFileSync(join(root, path), JSON.stringify(value)),
    cli: (...args: string[]) => execFileSync(process.execPath, [join(import.meta.dirname, "../bin/dossier"), "--root", root, ...args], { encoding: "utf8" }),
  };
}

test("titles and objectives reject question headings while original wording remains optional", t => {
  const { read } = copy(t);
  const d = read(oracle), m = d.modules[0], b = m.behaviors[0];
  for (const item of [d, m, b, b.checks[0]]) {
    const old = item.title;
    for (const title of ["Can I read?", "Vow · Who controls settlement", "How updates work", "Valid？", "Two\nlines"]) {
      item.title = title;
      assert.throws(() => dossier(d), /declarative .* title/);
    }
    item.title = old;
  }
  b.implications = [""];
  assert.throws(() => dossier(d), /nonempty/);
  const g = read("dossiers/guidance/foundations/authority-scope/entry.json");
  assert.throws(() => guidanceEntry({ ...g, title: "Which callers may read" }), /guidance title/);
  const i = read(inquiry);
  assert.throws(() => investigation({ ...i, title: "Can I read?" }), /investigation title/);
  assert.throws(() => investigation({ ...i, objective: "Why does reading succeed?" }), /objective/);
  assert.throws(() => investigation({ ...i, objective: undefined }), /objective.*provenance/);
  assert.throws(() => investigation({ ...i, question: " " }), /original question/);
  assert.doesNotThrow(() => investigation({ ...i, question: undefined }));
});

test("creation keeps the ID separate from a readable title and requires a real objective", t => {
  const { read, cli, root } = copy(t);
  cli("new", "codebase", "vat", "--title", "DSS · Vat");
  assert.equal(read("dossiers/vat/dossier.json").title, "DSS · Vat");
  assert.equal(read(create(root, "system", "fee-settlement")).title, "Fee settlement");
  assert.equal(read(create(root, "guidance", "debt_units")).title, "Debt units");
  assert.throws(() => create(root, "system", "delay", { objective: "Measure time." }), /Only investigations/);
  assert.throws(() => create(root, "investigation", "delay", { question: "How long?" }), /--objective/);
  assert.throws(() => create(root, "investigation", "delay", { objective: "How long?" }), /declarative/);
  assert.ok(!existsSync(join(root, "dossiers/investigations/delay")));
});

test("catalog and search foreground the objective, keep provenance and identify false premises", t => {
  const { root, read, write, cli } = copy(t);
  const i = read(inquiry);
  const original = "Can a bystander change a quote?";
  write(inquiry, { ...i, title: "Quote validity", question: original });
  for (const indexed of [false, true]) {
    if (indexed) buildIndex(root);
    const [hit] = search(root, "validity", { kind: "investigation" });
    assert.equal(hit.title, "Quote validity");
    assert.equal(hit.summary, i.objective);
    assert.deepEqual(search(root, "bystander"), []);
    assert.equal(hit.status, "retained");
    const entry = JSON.parse(cli("catalog", study, "--json")).investigations[0];
    assert.equal(entry.question, original);
    assert.equal(entry.comparison, i.conclusion.comparison);
    const page = cli("catalog", study, "--text");
    assert.ok(page.startsWith(study + "  Quote validity\nObjective  " + i.objective));
    assert.ok(page.indexOf("Authored finding") < page.indexOf("Proposition"));
    assert.ok(!page.includes(original));
    assert.match(page, /violated  linked  Proposition  Stopping makes/);
    assert.match(cli("catalog", "osm/operations/stop", "--text"), /Operational implication  /);
  }
  write(inquiry, { ...i, objective: "Evaluate the impact on a different reader." });
  assert.equal(indexStatus(root).status, "stale");
  assert.equal(search(root, "different reader", { kind: "investigation" })[0].status, "withdrawn");
  const ws = load(root);
  assert.equal(ws.views.get(study + "/clear")!.freshness, "current");
  assert.equal(ws.views.get(study + "/clear")!.applicability.status, "review");
  assert.equal(ws.views.get(validity)!.freshness, "current");
  assert.equal(ws.catalog.investigations[0].conclusion, undefined);
});

test("navigation labels preserve checks but a revised implication affects its own evidence and dependents", t => {
  const { root, read, write } = copy(t);
  const d = read(oracle);
  d.title = "OSM";
  const m = d.modules.find((s: {id: string}) => s.id === "operations");
  m.title = "Suspension and recovery";
  write(oracle, d);
  assert.ok(load(root).catalog.investigations[0].conclusion);
  const b = m.behaviors.find((v: {id: string}) => v.id === "stop");
  b.implications = ["A separate intervention can change the reader list."];
  write(oracle, d);
  const ws = load(root);
  assert.equal(ws.views.get(validity)!.freshness, "current");
  assert.equal(ws.views.get(validity)!.applicability.status, "review");
  assert.equal(ws.views.get("osm/quotes/read/access")!.freshness, "current");
  assert.equal(ws.catalog.investigations[0].conclusionStale, true);
  assert.equal(search(root, "intervention", { kind: "behavior" })[0].address, "osm/operations/stop");
});
