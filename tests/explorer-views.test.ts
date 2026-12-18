import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { readCatalog, related } from "../src/query.ts";
import { explore } from "../src/server.ts";
import { hitPath, organize, recordGroup, recordNoun } from "../explorer/reader.ts";
import { emptyFilters, filterTree } from "../explorer/navigation.ts";
import { alternative, comparisonChecks, comparisonHeadings, executionSettings, inputLabel, linkedConditions, matchingGroups, modelDetailsLabel,
  pair, sharedSpecification, views, viewUrl } from "../explorer/views.ts";

const root = join(import.meta.dirname,"../examples/osm");

test("a condition leads to its behaviors and the recorded model on the relevant check", () => {
  const book = organize(readCatalog(root));
  const dossier = book.resolve("");
  assert(dossier?.kind === "dossier");
  const url = viewUrl(dossier,"conditions",{condition:"staged"});
  assert.equal(url,"#/dossiers/osm?view=conditions&condition=staged");
  const seed = book.resolve(dossier.path + "/updates/seed")!;
  assert(seed.kind === "behavior");
  assert.deepEqual(linkedConditions(dossier.dossier,seed.behavior.address).map(c=>c.id), ["staged"]);
  const first = seed.children[0];
  assert(first.kind === "check");
  assert(first.check.result?.native?.predicates.includes("Oracle::first_quote"));
  assert.deepEqual(views(first).map(([view])=>view),["","model","connections"]);
  const stopped = book.resolve(dossier.path + "/operations/stop/validity")!;
  assert(views(stopped).some(([view])=>view === "snapshot"));
  const names = (text:string) => filterTree(book,book.roots[0],{...emptyFilters,text})
    .children.flatMap(d=>d.children.flatMap(s=>s.children.map(b=>b.path)));
  assert(names("First sample staged").includes(seed.path));
  assert(names("Oracle::promotion").includes(seed.path));
  first.check.freshness = "stale";
  assert(!names("Oracle::promotion").includes(seed.path));
});

test("investigation counts select Spock checks at their existing addresses", () => {
  const book = organize(readCatalog(root));
  const study = book.resolve("#/investigations/withdraw");
  assert(study?.kind === "investigation");
  assert.deepEqual(views(study).find(([id]) => id === "checks"), ["checks", "Spock checks", 2]);
  assert.equal(viewUrl(study, "checks"), "#/investigations/withdraw?view=checks");
  const claim = book.resolve("#/dossiers/osm/operations/stop/validity");
  assert(claim?.kind === "check");
  assert.equal(recordNoun(claim.kind), "Spock check");
  assert.equal(recordGroup(claim.kind), "Spock checks");
  assert.equal(recordGroup("evidence"), "Evidence");
  assert.equal(recordGroup("behavior"), "Behaviors");
  assert.equal(claim.check.result?.status, "violated");
});

test("comparison links preserve order, reject duplicate sides and never drop unselected evidence", () => {
  const page = organize(readCatalog(root)).resolve("#/investigations");
  assert(page?.kind === "investigation");
  const i = page.investigation;
  const [a,b] = i.groups![0].alternatives.map(v=>alternative(i,v.check)!);
  assert.equal(a.address,i.baseline);
  assert.equal(b.id,"clear");
  assert.deepEqual(matchingGroups(i,[b]), i.groups);
  assert.deepEqual(matchingGroups(i,[a,b]), i.groups);
  assert.deepEqual(matchingGroups(i,[a,{...b,address:"investigations/withdraw/extra"}]), []);
  const url = viewUrl(page,"compare",{left:b.address,right:a.address});
  assert.deepEqual(pair(i,new URLSearchParams(url.split("?")[1])),[b,a]);
  assert.deepEqual(pair(i,new URLSearchParams({left:a.address,right:a.address})),[a,b]);
  assert.deepEqual(pair(i,new URLSearchParams({left:"unknown"})),[a,b]);
  assert.deepEqual(comparisonChecks(i),[a,b]);
  assert.ok(i.conclusion);
});

test("comparison headings follow the chosen order and only collapse a shared question for unambiguous alternatives", () => {
  const study = readCatalog(join(root,"../pool")).investigations[0];
  const [a,b] = comparisonChecks(study);
  const pair = comparisonHeadings(study,[b,a]);
  assert.equal(pair.common,a.title);
  assert.deepEqual(pair.columns.map(col=>col.change),["Allow one contribution of one unit","Use only existing assets"]);
  assert.deepEqual(pair.columns.map(col=>col.title),[undefined,undefined]);
  const other = {...b,title:"The pool can always pay in full"};
  assert.deepEqual(comparisonHeadings(study,[a,other]).columns.map(c=>c.title),[a.title,other.title]);
  assert.deepEqual(comparisonHeadings({...study,groups:undefined},[a,b]).columns.map(c=>c.title),[a.title,b.title]);
  const group = study.groups![0];
  const multiple = {...study,groups:[group,{...group,id:"second"}]};
  assert(!comparisonHeadings(multiple,[a,b]).common);
  assert(!comparisonHeadings(study,[a]).common);
});

test("comparison links distinguish previous model details from a stale check without them", () => {
  const [left, right] = comparisonChecks(readCatalog(root).investigations[0]);
  assert.equal(modelDetailsLabel(left), "Inspect model");
  right.freshness = "stale";
  assert.equal(modelDetailsLabel(right), "Previous run only");
  delete right.result!.native;
  assert.equal(modelDetailsLabel(right), "Unavailable");
  delete right.result;
  assert.equal(modelDetailsLabel(right), "Unavailable");
});

test("a baseline and a hypothetical alternative retain the same input basis", () => {
  const [baseline, alternative] = comparisonChecks(readCatalog(root).investigations[0]);
  assert.equal(inputLabel(baseline), "Recorded bindings");
  assert.equal(inputLabel(alternative), inputLabel(baseline));
  assert.equal(inputLabel({...alternative, applicability:{status:"unassessed", changed:[]}}), "Recorded bindings");
  const start = alternative.start!;
  assert.equal(inputLabel({...alternative, start:{...start, basis:"illustrative"}}), "Illustrative bindings");
  assert.equal(inputLabel({...alternative, start:{...start, usage:"trace-only"}}), "Recorded · provenance only");
  assert.equal(inputLabel({...alternative, start:{...start, basis:"unavailable"}}), "Snapshot unavailable");
});

test("same-specification navigation preserves distinct model selections and excludes other files", () => {
  const book = organize(readCatalog(root));
  const selected = book.checks.find(c => c.id === "access")!;
  const other = book.checks.find(c => c.id === "observed")!;
  const repeat = {...selected, address:"other/reads/read/repeat", maxStates:10};
  const extension = {...repeat, address:"other/reads/read/extension", extension:"special.spock"};
  const unrelated = {...repeat, address:"other/reads/read/different", spec:"separate.spock"};
  const nearby = sharedSpecification(selected, [selected, other, repeat, extension, unrelated]);
  assert.deepEqual(nearby.same, [repeat]);
  assert.deepEqual(nearby.others, [other, extension]);
  assert.equal(inputLabel(selected), "Model inputs");
  const design = executionSettings(selected)!;
  const observed = executionSettings(other)!;
  assert.equal(design.initializer, "Oracle::cases");
  assert.equal(observed.initializer, "Oracle::checkpoint");
  assert.equal(design.next, observed.next);
  assert.equal(design.terminal, "Oracle::finished");
  assert.equal(design.deadlock, selected.result!.native!.deadlock ? "Enabled" : "Disabled");
  assert.equal(executionSettings({...selected, freshness:"stale"}), undefined);
  assert.equal(executionSettings({...selected, result:undefined}), undefined);
});

test("input filters distinguish trace matching from recorded bindings and preserve initializer searches", () => {
  const book = organize(readCatalog(root));
  const matching = (status:string, text = "") => filterTree(book, book.roots[0], {...emptyFilters,status,text})
    .children.flatMap(d => d.children.flatMap(m => m.children.flatMap(b => b.children.map(c => c.path))));
  assert.equal(matching("model").length, 4);
  assert.equal(matching("recorded").length, 3);
  assert.deepEqual(matching("trace"), ["#/dossiers/osm/quotes/read/observed"]);
  assert.deepEqual(matching("recorded", "Oracle::checkpoint"), matching("recorded"));
  assert.deepEqual(matching("recorded", "Oracle::cases"), []);
  const trace = book.checks.find(c => c.id === "observed")!;
  trace.start = {...trace.start!, basis:"illustrative"};
  assert.equal(matching("recorded").length, 2);
  assert.deepEqual(matching("illustrative"), matching("trace"));
});

test("direct citations resolve without a search kind and a participant keeps its context view", () => {
  const catalog = readCatalog(root);
  const d = catalog.dossiers[0];
  catalog.dossiers.push({ ...d, id:"Reader", modules:[], actors:{}, state:{}, relationships:[] });
  const book = organize(catalog);
  const page = book.pages.get(hitPath({address:"Reader"}));
  assert(page?.kind === "dossier");
  assert(page.participation.some(b => b.address === "osm/quotes/permissions"));
  assert(views(page).some(([view]) => view === "context"));
  const address = "guidance/authority-scope";
  const edges = related(root,address);
  assert(edges.length > 0);
  for (const row of edges) for (const id of [row.from,row.to]) {
    if (!id.startsWith("file:")) assert(book.pages.has(hitPath({address:id})), id);
  }
});

test("Explorer connections preserve direct edges and allow paging through a file's consumers", async t => {
  const {server,url} = await explore(root,0);
  t.after(()=>server.close());
  const edges = async (address:string, offset=0, limit=30) => {
    const response = await fetch(url+"api/related?"+new URLSearchParams({address, offset:String(offset),limit:String(limit)}));
    assert.equal(response.status,200);
    return await response.json() as ReturnType<typeof related>;
  };
  for (const address of ["osm","osm/operations/stop/validity","file:src/osm.sol","investigations/withdraw","guidance/authority-scope"]) {
    const all = related(root,address,{limit:200}).filter(row=>row.from===address || row.to===address);
    assert.deepEqual(await edges(address),all.slice(0,30));
    assert.deepEqual(await edges(address,1,2),all.slice(1,3));
  }
  assert((await edges("osm/operations/stop/validity")).some(r=>r.relation==="baseline"));
  assert.equal((await fetch(url+"api/related?address=missing")).status,400);
  assert.equal((await fetch(url+"api/related?address=osm&limit=501")).status,400);
});
