import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { reviewEntry } from "../src/guidance.ts";
import type { Catalog, Dossier, GuidanceEntry, Investigation } from "../src/types.ts";
import { catalogAt, grounded, load, receiptPath, trial } from "../src/workspace.ts";

const cli = fileURLToPath(new URL("../bin/dossier", import.meta.url));
const example = fileURLToPath(new URL("../examples/osm/", import.meta.url));
const manifest = "dossiers/osm/dossier.json";
const access = "osm/quotes/read/access";
const observed = "osm/quotes/read/observed";
const entry = (id: string) => "dossiers/guidance/foundations/" + id + "/entry.json";
const reviewPath = (id: string) => dirname(entry(id)) + "/review.json";

function run(root: string, status: number, ...args: string[]) {
  const child = spawnSync(process.execPath, [cli, "--root", root, "--json", ...args], { encoding: "utf8" });
  assert.equal(child.status, status, args.join(" ") + "\n" + child.stderr + child.stdout.slice(0, 700));
  return JSON.parse(child.stdout);
}

function workspace(t: TestContext, copy = true) {
  const root = mkdtempSync(join(tmpdir(), "dossier-guidance-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  if (copy) cpSync(example, root, { recursive: true });
  const read = (path: string) => readFileSync(join(root, path), "utf8");
  const write = (path: string, data: unknown) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof data === "string" ? data : JSON.stringify(data));
  };
  function prepare(id: string, review = true) {
    const data: GuidanceEntry = {
      kind: "authority", title: "Reader access", owner: "Protocol maintainers", scope: "One oracle",
      summary: "A reader needs explicit permission.", guidance: ["Check bud for the calling address."],
      limitations: ["An allowed reader still needs a valid quote for read()."],
      reviewWhen: ["When reader authorization changes."], sources: [id + ".md#L2"], references: [],
    };
    write(id + ".md", "# Permissions\nA ward needs separate read permission.\n");
    write(entry(id), data);
    if (review) reviewEntry(root, id);
    return data;
  }
  function update(edit: (d: Dossier) => void) {
    const d: Dossier = JSON.parse(read(manifest));
    edit(d);
    write(manifest, d);
  }
  return { root, read, write, prepare, update };
}

test("guidance starts empty, protects drafts and requires a complete, readable basis before review", t => {
  const { root, prepare } = workspace(t, false);
  run(root, 0, "init");
  assert.deepEqual(readdirSync(join(root, "dossiers/guidance/foundations")), []);
  assert.deepEqual(run(root, 0, "guidance"), []);
  const id = "reader-rule";
  assert.equal(run(root, 0, "new", "guidance", id).path, entry(id));
  assert.equal(run(root, 0, "guidance", id).status, "draft");
  run(root, 2, "guidance", id, "--review");
  prepare(id, false);
  run(root, 2, "new", "guidance", id);
  rmSync(join(root, id + ".md"));
  run(root, 2, "guidance", id, "--review");
  assert.ok(!existsSync(join(root, reviewPath(id))));
  prepare(id, false);
  assert.equal(run(root, 0, "guidance", id, "--review").status, "ready");
  assert.equal(run(root, 0, "guidance")[0].id, id);
});

test("focused and participant lookups include only the shared context their work declares", t => {
  const { root, prepare, update } = workspace(t);
  const ids = ["shared-oracle", "shared-reading", "shared-access", "shared-unrelated"];
  for (const id of ids) prepare(id);
  update(d => {
    d.guidance = [...d.guidance ?? [], ids[0]];
    const read = d.modules.find(m => m.id === "quotes")!.behaviors.find(b => b.id === "read")!;
    read.guidance = [...read.guidance ?? [], ids[1]];
    const check = read.checks.find(c => c.id === "access")!;
    check.guidance = [...check.guidance ?? [], ids[2]];
  });
  const selected = (c: Catalog) => c.guidance?.map(g => g.id).filter(id => ids.includes(id)).sort();
  const ws = load(root);
  assert.deepEqual(selected(catalogAt(ws, access)), ids.slice(0, 3).sort());
  assert.deepEqual(selected(catalogAt(ws, observed)), ids.slice(0, 2).sort());
  assert.deepEqual(selected(run(root, 0, "catalog", "--participant", "Source")), [ids[0]]);
  assert.deepEqual(selected(run(root, 0, "catalog", "--participant", "Reader")), ids.slice(0, 3).sort());
  assert.deepEqual(run(root, 0, "guidance", ids[2]).usedBy, [access]);
});

test("revising cited guidance requires both a new editorial review and a separate check assessment", t => {
  const { root, read, write, prepare, update } = workspace(t);
  const id = "reader-rule";
  prepare(id, false);
  update(d => {
    const c = d.modules.flatMap(m => m.behaviors).flatMap(b => b.checks).find(c => c.id === "access")!;
    c.guidance = [...c.guidance ?? [], id];
  });
  const previous = read(receiptPath(access));
  run(root, 2, "check", access);
  assert.equal(read(receiptPath(access)), previous);
  reviewEntry(root, id);
  const basis = "The local replay checks permitted and denied reads with separate ward and reader roles.";
  run(root, 2, "check", access);
  run(root, 0, "assess", access, "--basis", basis);
  const source = id + ".md";
  write(source, read(source).replace("# Permissions", "# Roles"));
  assert.ok(grounded(load(root).views.get(access)!));
  reviewEntry(root, id);
  assert.ok(grounded(load(root).views.get(access)!));
  write(source, read(source).replace("A ward", "An operator"));
  const before = read(receiptPath(access));
  assert.equal(run(root, 0, "guidance", id).status, "review");
  assert.equal(load(root).views.get(access)!.freshness, "current");
  assert.equal(load(root).views.get(access)!.applicability.status, "review");
  assert.ok(grounded(load(root).views.get(observed)!));
  const rerun = run(root, 2, "check", access).checks[0];
  assert.equal(rerun.result.status, "holds");
  assert.equal(rerun.applicability.implementation.status, "review");
  assert.equal(rerun.result.digest, JSON.parse(before).result.digest);
  const revised = read(source);
  rmSync(join(root, source));
  assert.equal(run(root, 2, "check", access).checks[0].result.status, "holds");
  write(source, revised);
  reviewEntry(root, id);
  assert.equal(load(root).views.get(access)!.freshness, "current");
  assert.equal(load(root).views.get(access)!.applicability.status, "review");
  const [row] = run(root, 2, "check", access).checks;
  assert.equal(row.result.status, "holds");
  assert.equal(row.applicability.status, "review");
  run(root, 0, "assess", access, "--basis", basis);
  assert.ok(grounded(load(root).views.get(access)!));
  write(reviewPath(id), "{}");
  assert.equal(load(root).views.get(access)!.freshness, "current");
  assert.equal(load(root).views.get(access)!.applicability.status, "review");
  reviewEntry(root, id);
  assert.ok(grounded(load(root).views.get(access)!));
  write(entry(id), "{");
  assert.equal(load(root).views.get(access)!.freshness, "current");
  assert.equal(load(root).views.get(access)!.applicability.status, "review");
  rmSync(join(root, entry(id)));
  assert.equal(load(root).views.get(access)!.freshness, "current");
  assert.equal(load(root).views.get(access)!.applicability.status, "review");
  assert.ok(grounded(load(root).views.get(observed)!));
});

test("a references-only finding depends on its own context and replays with just its frozen inputs", t => {
  const { root, prepare, write } = workspace(t);
  const id = "reader-policy";
  const policy = prepare(id);
  prepare("another-policy");
  const path = "dossiers/investigations/readers/investigation.json";
  const data: Investigation = {
    title: "Readers", objective: "Compare ward and reader permissions.", guidance: [id], uses: [access], checks: [],
  };
  write(path, data);
  const study = () => load(root).catalog.investigations.find(i => i.id === "readers")!;
  const comparison = study().comparison;
  assert.ok(comparison);
  const text = "In the checked model, reading rights are independent of ward status.";
  write(path, { ...data, conclusion: { text, comparison } });
  assert.equal(study().conclusion, text);
  const out = join(root, "saved");
  run(root, 0, "freeze", "readers", "--out", out);
  assert.ok(existsSync(join(out, id + ".md")));
  assert.ok(!existsSync(join(out, entry("another-policy"))));
  write(entry(id), { ...policy, scope: "Only deployed instances with this access rule." });
  assert.equal(study().comparison, undefined);
  assert.equal(study().conclusionStale, true);
  run(root, 2, "verify", "investigations/readers");
  assert.ok(grounded(load(root).views.get(access)!));
  reviewEntry(root, id);
  assert.ok(study().comparison);
  assert.notEqual(study().comparison, comparison);
  assert.equal(study().conclusion, undefined);
  assert.equal(run(out, 0, "investigate", "readers").conclusion, text);
});

test("a frozen handoff cannot substitute a reduced dossier for a cited whole manifest", t => {
  const { root, prepare, write } = workspace(t);
  const id = "shared";
  write(entry(id), { ...prepare(id, false), sources: [manifest] });
  reviewEntry(root, id);
  write("dossiers/investigations/citation/investigation.json", {
    title: "Readers", objective: "Identify permitted readers.", guidance: [id], uses: [access], checks: [],
  });
  const out = join(root, "bundle");
  assert.match(run(root, 2, "freeze", "citation", "--out", out).error, /Cannot freeze.*dossiers\/osm\/dossier.json.*independent host source/);
  assert.ok(!existsSync(out));
});

test("scratch context never supplies evidence or writes standing dependencies", t => {
  const { root, prepare, write } = workspace(t);
  const id = "trial-guidance";
  prepare(id);
  const ws = load(root);
  const check = { ...ws.plans.get(access)!.check, evidence: undefined };
  const probe: Investigation = { title: "Read", objective: "Check reader access.", guidance: [id], checks: [check] };
  const stamps = () => readdirSync(root, { recursive: true, encoding: "utf8" }).sort().map(path =>
    [path, statSync(join(root, path), { bigint: true }).mtimeNs]);
  const before = stamps();
  assert.equal(trial(ws, probe).checks[0].applicability.status, "model-only");
  assert.throws(() => trial(ws, { ...probe, guidance: ["unknown-guidance"] }));
  assert.deepEqual(ws.catalog.guidance?.find(g => g.id === id)?.usedBy, []);
  assert.deepEqual(stamps(), before);
  write("dossiers/investigations/readers/investigation.json", probe);
  const address = "investigations/readers/access";
  assert.equal(run(root, 0, "check", address).checks[0].applicability.status, "model-only");
  run(root, 2, "assess", address, "--basis", "Shared guidance only.");
  const sibling = { ...check, id: "future", guidance: ["future-guidance"] };
  write("dossiers/investigations/readers/investigation.json", { ...probe, checks: [check, sibling] });
  run(root, 0, "verify", address);
  run(root, 2, "verify", "investigations/readers");
  write("dossiers/investigations/readers/investigation.json", { ...probe, checks: [{ ...check, evidence: [entry(id)] }] });
  assert.throws(() => load(root), /guidance/i);
});
