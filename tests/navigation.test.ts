import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { readNavigation, navigationFile, type Outline } from "../src/navigation.ts";
import { readCatalog } from "../src/query.ts";
import { emptyFilters, filterTree, navigationRows, within } from "../explorer/navigation.ts";
import { organize } from "../explorer/reader.ts";

const pool = join(import.meta.dirname, "../examples/pool");
const cli = join(import.meta.dirname, "../bin/dossier");
const entries = [
  {id:"pricing", title:"Quote settlement", manifest:"dossiers/systems/quotes/pricing/dossier.json"},
  {id:"feed", title:"The feed", manifest:"protocol/modules/prices/dossiers/live/feed/dossier.json"},
  {id:"ledger", title:"Ledger", manifest:"protocol/modules/finance/dossiers/ledger/dossier.json"},
];
function workspace(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "dossier-tree-"));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  mkdirSync(join(root, "dossiers"));
  return root;
}
function save(root: string, row: object) {
  writeFileSync(join(root, navigationFile), JSON.stringify(row));
}
function ids(node: Outline): string[] {
  return [...node.dossiers, ...node.groups.flatMap(ids)];
}
function run(root: string, status: number, ...args: string[]) {
  const child = spawnSync(process.execPath, [cli, "--root", root, "--json", ...args], {encoding:"utf8"});
  assert.equal(child.status, status, child.stderr + child.stdout.slice(0,400));
  return JSON.parse(child.stdout);
}

test("default folders preserve owners, drop redundant ancestors and keep flat workspaces flat", t => {
  const root = workspace(t);
  const nav = readNavigation(root, entries);
  assert.equal(nav.mode, "folders");
  assert.deepEqual(nav, readNavigation(root, entries.toReversed()));
  assert.deepEqual(nav.groups.map(g => g.title), ["Systems","Modules"]);
  assert.deepEqual(nav.groups[1].groups.map(g => g.title), ["finance","prices"]);
  assert.equal(nav.groups[1].groups[1].groups[0].title, "live");
  assert.deepEqual(ids(nav), ["pricing","ledger","feed"]);
  assert.deepEqual(readNavigation(root, [{id:"a", title:"A", manifest:"dossiers/a/dossier.json"}]).dossiers, ["a"]);
  assert.deepEqual(nav.issues, []);
  assert(!existsSync(join(root, navigationFile)));
});

test("an incomplete outline diagnoses every placement and always exposes all discovered IDs", t => {
  const root = workspace(t);
  save(root, {version:1,groups:[
    {title:"Valuation",dossiers:["ledger","gone"]},
    {title:"Accounts",dossiers:["ledger","feed"]},
    {title:"Unused",groups:[]},
  ]});
  const nav = readNavigation(root, entries);
  assert.equal(nav.mode, "curated");
  assert.deepEqual(nav.groups.map(g => g.title), ["Valuation","Accounts","Unfiled"]);
  assert.deepEqual(ids(nav), ["ledger","feed","pricing"]);
  assert.deepEqual(nav.groups[1].dossiers, ["feed"]);
  for (const issue of ["Unknown dossier gone", "Duplicate dossier ledger", "Empty group", "Unfiled dossiers: pricing"]) {
    assert(nav.issues.some(i => i.includes(issue)), issue);
  }
});

test("bad outlines fall back to the full inventory and cannot open new records or links", t => {
  const root = workspace(t);
  for (const row of [
    {version:2}, {version:1, members:["feed"]}, {version:1, dossiers:"feed"},
    {version:1, groups:[{title:"Unfiled",dossiers:["ledger"]}]},
    {version:1, groups:[{title:"User"},{title:"user"}]},
    {version:1, groups:[{title:"  "}]}, {version:1, groups:[{title:"Book", paths:["elsewhere"]}]},
  ]) {
    save(root, row);
    const nav = readNavigation(root, entries);
    assert.equal(nav.mode,"folders");
    assert(nav.issues.length);
    assert.deepEqual(ids(nav).sort(), ["feed","ledger","pricing"]);
  }
  const file = join(root,navigationFile);
  writeFileSync(file, "{");
  assert.equal(readNavigation(root, entries).mode, "folders");
  rmSync(file);
  symlinkSync(join(pool,"dossiers/workspace.json"),file);
  assert.match(readNavigation(root, entries).issues[0], /links are unsupported/);
});

test("navigation checks are explicit, see edits after indexing and never change the catalog", t => {
  const root = workspace(t);
  cpSync(pool, root, {recursive:true, filter: s => !s.endsWith("/.scratch") && !s.endsWith("/.lake")});
  const before = readCatalog(root);
  assert.equal(run(root, 0, "navigation").mode, "folders");
  assert.deepEqual(run(root, 2, "navigation", "--check").issues, ["Missing dossiers/navigation.json"]);
  save(root, {version:1, dossiers:["pool"]});
  run(root, 0, "index");
  assert.deepEqual(run(root, 0, "navigation", "--check").issues, []);
  save(root, {version:1, groups:[{title:"Requests", dossiers:["pool"]}]});
  assert.equal(run(root, 0, "navigation", "--check").groups[0].title, "Requests");
  assert.deepEqual(readCatalog(root), before);
  const created = run(root, 0, "new", "system", "exit");
  assert.match(created.next, /navigation --check/);
  const missing = run(root, 2, "navigation", "--check");
  assert.deepEqual(missing.groups.at(-1), {title:"Unfiled",dossiers:["exit"],groups:[]});
  save(root, {version:1, dossiers:["exit","pool"]});
  assert.deepEqual(run(root, 0, "navigation", "--check").dossiers, ["exit","pool"]);
});

test("Explorer keeps behavior sections before evidence and reveals stable links through nested folders", t => {
  const root = workspace(t);
  const catalog = readCatalog(pool);
  const extra = {...catalog.dossiers[0], id:"extra",title:"Unrelated",modules:[]};
  catalog.dossiers.unshift(extra);
  save(root, {version:1, groups:[
    {title:"Operations", groups:[{title:"Capital calls", dossiers:["pool"]}]},
    {title:"Other", dossiers:["extra"]},
  ]});
  const navigation = readNavigation(root, catalog.dossiers);
  const book = organize({...catalog,navigation});
  const [dossiers] = book.roots;
  assert.deepEqual(dossiers.children.map(p=>p.path), ["#/dossiers/pool","#/dossiers/extra"]);
  const filtered = filterTree(book,dossiers,{...emptyFilters,text:"operations capital"});
  const top = navigationRows(filtered.children);
  assert.deepEqual([...top.folders.keys()], ["Operations"]);
  const sub = navigationRows(top.folders.get("Operations")!,1);
  assert.deepEqual([...sub.folders.keys()], ["Capital calls"]);
  const [owner] = sub.folders.get("Capital calls")!;
  assert.equal(owner.children[0].kind, "section");
  assert.equal(owner.children.at(-1)?.kind, "evidence");
  const rows = navigationRows(owner.children);
  assert(rows.records.every(p => p.kind === "section"));
  const fact = book.resolve("#/dossiers/evidence/pool/capacity");
  assert(fact && within(fact,owner));
  assert(rows.folders.get("Evidence")!.some(p => within(fact,p)));
  assert.deepEqual([...navigationRows(rows.folders.get("Evidence")!,1).folders], []);
  assert.equal(book.resolve("#/dossiers/extra")?.title, "Unrelated");
  assert.equal(book.resolve(fact.path)?.parent?.path, "#/dossiers/pool");
  assert.deepEqual(catalog.dossiers.map(d => d.id), ["extra","pool"]);
});
