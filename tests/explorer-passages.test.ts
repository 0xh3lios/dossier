import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { detailLines } from "../src/certoraDetail.ts";
import { certoraOutcome, inspectOutcome, selectionHash } from "../src/certora.ts";
import { read, replace } from "../src/files.ts";
import { dossierId } from "../src/layout.ts";
import { passageState, ruleAddress, ruleStatus } from "../src/propositions.ts";
import { readCatalog, related, search, sourceDetails } from "../src/query.ts";
import { explore } from "../src/server.ts";
import { buildIndex, indexStatus } from "../src/store.ts";
import type { CertoraRule, CertoraRun, Proposition } from "../src/types.ts";
import { load, select } from "../src/workspace.ts";
import { changedEvidence, feed, readActivity } from "../explorer/activity.ts";
import { hitPath, organize, statusName } from "../explorer/reader.ts";
import { methodLabel, sourceInventory, verificationLabel } from "../explorer/code.ts";
import { verificationRows } from "../explorer/evidenceLists.ts";
import { areaSelection, localAreas, subjectLink, citedFacts, passages, revisionName, selectedRows, stateOf, subjectSelection,
  firstCited, inventoryLabel, passageGroup, passageLink, readingScope, readUse } from "../explorer/reading.ts";

const sha = (s:string) => createHash("sha256").update(s).digest("hex");
const base = "Induction base: After the constructor";
const step = "Induction step: after external (non-view) methods";
const methods = ["deposit(uint256)","pay(uint256)"];
const invariant:CertoraRule = {name:"accounted",title:"All units are accounted for",lines:"L1",kind:"invariant",methods};
const rule:CertoraRule = {name:"pay",title:"A payment debits the balance",lines:"L2",kind:"rule",requires:["accounted"]};
const success = { [base]:"SUCCESS", [step]:{"Using general requirements":{SUCCESS:methods}} };
const address = "vault/ledger/debit";
const companion = "dossiers/vault/behaviors/ledger.json";
const project = "dossiers/vault/certora/runs.json";
const statement = address + "/propositions/debit";
const payment = ruleAddress("vault","vault","pay");

// These tiny files test the report reader. There is no actual Prover run.
function setup(t:TestContext) {
  const root = mkdtempSync(join(tmpdir(),"dossier passages "));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  cpSync(join(import.meta.dirname,"../examples/pool"),root,{recursive:true});
  const commit = "8".repeat(40);
  const repository = "https://example.org/vault";
  const source = "contract Vault {}";
  const files = {"Vault.sol": sha(source)};
  const own = {"certora/Vault.spec":"invariant accounted() true;\nrule pay() {}\n",
    "certora/Vault.conf":JSON.stringify({verify:"Vault:certora/Vault.spec",files:["Vault.sol","certora/Helper.sol"]}), "certora/Helper.sol":"contract Helper {}"};
  replace(root,"src/Vault.sol",source);
  for (const [path,contents] of Object.entries(own)) replace(root,"dossiers/vault/" + path,contents);
  replace(root,"dossiers/sources.json",JSON.stringify({version:1,sources:{vault:{repository,commit,files,checkout:"src"}}}));
  const inputs = "dossiers/vault/results/certora/vault/inputs.json", report = "dossiers/vault/results/certora/vault/full.json";
  replace(root,inputs,JSON.stringify({version:1,revision:commit,implementation:{"@vault/Vault.sol":{repository,commit,sha256:files["Vault.sol"]}},
    project:Object.fromEntries(Object.entries(own).map(([k,v])=>[k,sha(v)]))}));
  replace(root,report,JSON.stringify({rules:{accounted:success,pay:"SUCCESS"}}));
  const run:CertoraRun = {id:"vault",title:"Vault verification",version:"8.22.0",compiler:"Test fixture",recorded:"2026-01-01",
    provenance:"Test fixture authored with the dossier. No prover run.",
    source:"@vault/Vault.sol",spec:"certora/Vault.spec",config:"certora/Vault.conf",dependencies:["certora/Helper.sol"],
    report:"results/certora/vault/full.json",inputs:"results/certora/vault/inputs.json",
    inputsHash:sha(read(root,inputs)),reportHash:sha(read(root,report)),
    assumptions:["Fixed units"],limits:["One implementation"],rules:[structuredClone(invariant),structuredClone(rule)]};
  const selection = selectionHash({...run,spec:"dossiers/vault/"+run.spec,config:"dossiers/vault/"+run.config},"dossiers/vault");
  replace(root,inputs,JSON.stringify({...JSON.parse(read(root,inputs)),build:{selection,prover:"Synthetic Prover",
    compiler:"Test fixture",runtimeHash:sha("fixture"),optimizerRuns:null,viaIR:false}}));
  run.inputsHash=sha(read(root,inputs));
  const props: Proposition[] = [
    {id:"debit",statement:"Payment consumes free units.",uses:[{role:"supports",rule:"vault/pay",basis:"The amount is deducted."}]},
    {id:"owner",statement:"A payment occurred yesterday.",gap:"No checkpoint was supplied.",uses:[]},
  ];
  const data = {id:"ledger",title:"Ledger",behaviors:[{id:"debit",title:"Debits",
    description:"Payment reduces the balance.",checks:[],propositions:props}]};
  replace(root,"dossiers/vault/dossier.json",JSON.stringify({kind:"codebase",revision:commit,title:"Vault",
    summary:"A single vault.",modules:["ledger"]}));
  replace(root,companion,JSON.stringify(data));
  const save = () => replace(root,project,JSON.stringify({version:1,runs:[run]}));
  save();
  return {root,run,save,props,data,report,inputs};
}

test("human revision names stay readable and only full commit hashes are abbreviated", () => {
  assert.equal(revisionName("Pool revision 1"),"Pool revision 1");
  assert.equal(revisionName("9".repeat(40)),"9".repeat(12));
});

test("each native verdict requires the exact case set, base and proof step", () => {
  assert.equal(certoraOutcome(success,invariant),"verified");
  for (const invalid of [
    {...success,[base]:undefined}, {...success,[step]:{}}, {...success,unknown:"SUCCESS"},
    {...success,[step]:{"Using general requirements":{SUCCESS:[methods[0]]}}},
    {...success,[step]:{"Using general requirements":{SUCCESS:[...methods,"extra()"]}}},
    {...success,[step]:{"Using general requirements":{SUCCESS:[methods[0],methods[0]]}}},
  ]) assert.equal(certoraOutcome(invalid,invariant),"inconclusive");
  assert.equal(certoraOutcome({...success,[base]:"FAIL"},invariant),"violated");
  assert.equal(certoraOutcome(undefined,rule),"missing");
  assert.equal(certoraOutcome("TIMEOUT",rule),"inconclusive");
  assert.equal(certoraOutcome("FAIL",rule),"violated");
  assert.equal(certoraOutcome({SUCCESS:methods},rule),"inconclusive");
  assert.equal(certoraOutcome({SUCCESS:[methods[0]],FAIL:[methods[1]]},{...rule,methods}),"violated");
  for (const invalid of [{FAIL:[]}, {FAIL:["other()"]}, {FAIL:[methods[1]]}, {FAIL:methods,TIMEOUT:methods}])
    assert.equal(certoraOutcome(invalid,{...rule,methods}),"inconclusive");
  assert.equal(certoraOutcome({SUCCESS:[...methods].reverse()},{...rule,methods}),"verified");
});

test("a mixed native report explains each selected and unexpected method without promoting a subset", () => {
  const extra = "<receiveOrFallback>()";
  const raw = {[base]:"SUCCESS",[step]:{"Using general requirements":{
    SUCCESS:[methods[0],extra],TIMEOUT:[methods[0]],SANITY_FAIL:["batch()"]
  }}};
  const inspected = inspectOutcome(raw,invariant);
  assert.equal(inspected.outcome,"inconclusive");
  assert.equal(inspected.detail?.base,"SUCCESS");
  assert.equal(methodLabel({...invariant,...inspected,issues:[]}),"Constructor and preservation · 2 selected · 2 unexpected");
  assert.equal(methodLabel({...rule,methods,...inspectOutcome({SUCCESS:methods},{...rule,methods}),issues:[]}),"Methods · 2 selected");
  const detail = detailLines(inspected.detail).join("\n");
  assert.match(detail,/Solver timeout/);
  assert.match(detail,/Sanity check failed/);
  assert.match(detail,/Repeated method · deposit/);
  assert.match(detail,/Unexpected method · <receiveOrFallback>/);
  assert.match(detail,/Missing method · pay/);
  assert.deepEqual(inspected.detail?.methods?.map(m=>m.selected),[true,true,false,false]);
  assert.equal(inspectOutcome({...raw,[base]:"FAIL"},invariant).outcome,"violated");
  assert.equal(inspectOutcome({...raw,[step]:"FAIL"},invariant).outcome,"violated");
  const absent = inspectOutcome({[base]:"SUCCESS"},invariant);
  assert.equal(absent.outcome,"inconclusive");
  assert.match(absent.detail?.reasons.join() ?? "",/Preservation · Missing/);
  for (const input of ["TIMEOUT","SANITY_FAIL",{},null,[],{SUCCESS:["pay()"]}]) {
    const view = inspectOutcome(input,rule);
    assert.equal(view.outcome,"inconclusive");
    assert(view.detail?.reasons.length);
  }
});

test("propositions with no Spock selection resolve in both directions, including an unanswered claim", t => {
  const {root} = setup(t);
  for (const disk of [false,true]) {
    if (disk) buildIndex(root);
    const result = search(root,"consumes",{kind:"proposition"});
    assert.equal(result[0].manifest,companion);
    assert.equal(result[0].address,statement);
    assert.equal(result[0].status,"documented");
    assert.equal(hitPath(result[0]),"#/dossiers/vault/ledger/debit?proposition=debit");
    assert.equal(search(root,"yesterday",{kind:"proposition"})[0].status,"open");
    assert.equal(search(root,"debits",{kind:"certora"})[0].address,payment);
    assert.equal(hitPath({address:payment}),"#/dossiers/vault?view=implementation&rule=vault%2Fpay");
    const b = readCatalog(root,statement).dossiers[0].modules[0].behaviors[0];
    assert.deepEqual(b.checks,[]);
    assert.deepEqual(b.propositions?.map(p => p.id),["debit"]);
    const target = readCatalog(root,payment).dossiers[0];
    assert.equal(target.certora?.[0].rules[1].outcome,"verified");
    assert.deepEqual(target.certora?.[0].rules[0].detail?.methods,
      methods.map(method=>({method,selected:true,reported:["SUCCESS"]})));
    assert.deepEqual(target.modules[0].behaviors[0].propositions?.map(p => p.id),["debit"]);
    assert.deepEqual(readCatalog(root,statement).dossiers[0].certora?.[0].rules.map(r => r.name),["accounted","pay"]);
    assert.equal(readCatalog(root,address+"/propositions/owner").dossiers[0].certora,undefined);
    const ws = load(root);
    for (const reader of [payment,statement]) assert.throws(() => select(ws,reader),/reader address/);
    assert.equal(ws.catalog.dossiers.find(d => d.id === "vault")!.modules[0].behaviors[0].propositions?.length,2);
    assert.throws(() => readCatalog(root,statement+"x"),/Unknown address/);
    assert.throws(() => readCatalog(root,payment+"x"),/Unknown address/);
    assert(related(root,payment).some(r => r.from === statement && r.relation === "supports"));
    assert(related(root,payment).some(r => r.to.endsWith("/accounted") && r.relation === "requires"));
    assert(related(root,"file:dossiers/vault/certora/Vault.spec").some(r => r.from === payment));
    assert.equal(sourceDetails(root,"@vault/Vault.sol")?.pin?.commit,"8".repeat(40));
    const book = organize(readCatalog(root));
    const subject = book.resolve("#/dossiers/vault")!;
    for (const view of ["implementation","connections"]) {
      const selection = subjectSelection(subject,new URLSearchParams({view, rule:"vault/pay"}));
      assert.equal(selection?.address,payment);
      assert.equal(selection?.title,rule.title);
    }
    assert.equal(subjectSelection(subject,new URLSearchParams({view:"connections",rule:"vault/omitted"})),undefined);
    assert.equal(book.alerts,0);
  }
});

test("missing inputs, report drift and a missing premise withdraw only their uses", t => {
  const {root,run,save,report,inputs} = setup(t);
  const before = readCatalog(root,"pool");
  buildIndex(root);
  const snapshot = (expected:string) => {
    const cat = readCatalog(root);
    const d = cat.dossiers.find(d => d.id === "vault")!;
    const b = d.modules[0].behaviors[0];
    const r = d.certora![0];
    assert.equal(ruleStatus(r,r.rules[1]),expected);
    const state = passageState(d,b,[],b.propositions![0]);
    if (expected !== "verified") {
      assert.equal(state,"review");
      const book = organize(cat);
      assert(book.affected(b));
      assert(feed(book,readActivity(book,1),false).some(row => row.page.path === hitPath(b)));
    }
    assert.deepEqual(readCatalog(root,"pool"),before);
    return r;
  };
  replace(root,report,JSON.stringify({rules:{pay:"SUCCESS"}}));
  assert.equal(indexStatus(root).status,"stale");
  assert.match(snapshot("review").changed.join(),/Digest mismatch/);
  run.reportHash = sha(read(root,report)); save();
  const noBase = snapshot("review");
  assert.equal(noBase.rules[1].outcome,"verified");
  assert.match(noBase.rules[1].issues.join(),/Unconfirmed premise/);
  replace(root,report,JSON.stringify({rules:{pay:"SUCCESS",accounted:success}}));
  run.reportHash = sha(read(root,report)); save();
  snapshot("verified");
  run.rules[1].lines="L1"; save();
  assert.match(snapshot("review").rules[1].issues.join(),/declaration absent/);
  run.rules[1].lines="L2"; run.version="9"; save();
  assert.match(snapshot("review").changed.join(),/Unrecognized/);
  run.version="8.22.0"; save();
  replace(root,"dossiers/vault/certora/Helper.sol","contract Changed {}");
  assert.match(snapshot("review").changed.join(),/SHA-256 mismatch/);
  rmSync(join(root,inputs));
  assert.match(snapshot("review").changed.join(),/Missing input file/);
});

test("a selected proposition filters evidence while preserving its parent and sibling model outcomes", t => {
  const {root} = setup(t);
  const cat = readCatalog(root);
  const page = organize(cat).resolve("#/dossiers/pool/claims/payment");
  assert(page?.kind === "behavior");
  const b = page.behavior, d = page.dossier;
  const [release,refusal,full] = passages(b);
  const selected = selectedRows(page,null,refusal);
  assert.deepEqual(selected[0].checks,[]);
  assert.deepEqual(citedFacts(d,selected,cat.evidence!,false).map(f => f.id),["exercise"]);
  assert.equal(selectedRows(page,null,full)[0].checks[0].id,"short");
  assert.equal(selectedRows(page,"behavior",refusal)[0],b);
  assert.equal(stateOf(d,b,cat.evidence!,full),"challenged");
  assert.equal(stateOf(d,b,cat.evidence!,release),"documented");
  const address = "pool/claims/payment/propositions/refusal";
  assert(related(root,"evidence/pool/exercise").some(e => e.from === address && e.relation === "supports"));
  assert.equal(subjectSelection(page,new URLSearchParams({proposition:"refusal"}))?.address,address);
  const view = readCatalog(root,address);
  assert.equal(view.dossiers[0].modules[0].behaviors[0].example,undefined);
  assert.deepEqual(view.evidence?.map(f => f.id),["exercise"]);
  const file = "dossiers/pool/dossier.json";
  replace(root,file,read(root,file).replace("full payment.","the full payment."));
  const refreshed = readCatalog(root,"pool");
  assert.deepEqual(refreshed.dossiers[0].modules[0].behaviors[0].checks,b.checks);
  replace(root,"exercise.json","{}");
  assert.equal(search(root,"",{kind:"proposition"}).find(s => s.address === address)?.status,"review");
});

test("reading a neighbor leaves behavior tabs stable and opening its evidence narrows them", t => {
  const {root} = setup(t);
  const cat = readCatalog(root);
  const page = organize(cat).resolve("#/dossiers/pool/claims/payment");
  assert(page?.kind === "behavior");
  const areas = (query:string) =>
    localAreas(page,readingScope(page,new URLSearchParams(query)),cat.evidence!).map(([id])=>id);
  assert.deepEqual(areas("proposition=refusal"),areas("proposition=full"));
  assert.deepEqual(areas("proposition=refusal"),["","implementation","models","operations"]);
  assert.deepEqual(areas("view=implementation&proposition=refusal"),["","implementation"]);
  const ops = new URLSearchParams({view:"operations"});
  assert.equal(subjectLink(page,ops,cat.evidence!,"refusal"),page.path+"?proposition=refusal");
  assert.equal(subjectLink(page,ops,cat.evidence!,"full"),page.path+"?view=operations&proposition=full");
});

test("citation links lead to their own evidence and preserve the other uses of the statement", t => {
  const {root} = setup(t);
  const book = organize(readCatalog(root));
  const page = book.resolve("#/dossiers/pool/claims/payment");
  assert(page?.kind === "behavior");
  const facts = book.catalog.evidence!;
  const {behavior:b,dossier:d} = page;
  const full = passages(b).find(p=>p.id === "full")!;
  const [model,proof] = full.uses.map(u=>readUse(d,b,facts,full,u));
  assert.deepEqual([model.result.outcome,proof.result.outcome],["violated","proved"]);
  assert.equal(proof.prior,undefined);
  assert.equal(statusName(stateOf(d,b,facts,full)),"Challenged");
  assert.equal(model.result.kind,"check");
  assert.equal(model.result.check?.applicability.status,"linked");
  assert.equal(statusName(model.result.check!.applicability.status),"Reviewed");
  const link = passageLink(b,full.id,proof.view,proof.address);
  const query = new URLSearchParams(link.split("?")[1]);
  const view = areaSelection(page,query,facts);
  assert.equal(query.get("cite"),"evidence/pool/capacity");
  assert.equal(view.citation,full.uses[1]);
  assert.equal(view.facts[0].id,"capacity");
  assert.deepEqual(view.rows[0].checks.map(c=>c.address),[model.address]);
  assert.equal(subjectSelection(page,query)?.address,b.address+"/propositions/full");
  query.set("cite","evidence/pool/exercise");
  assert.equal(areaSelection(page,query,facts).citation,undefined,"indirect support cannot become a direct citation");
  query.set("cite",model.address!);
  query.set("view","operations");
  assert.equal(areaSelection(page,query,facts).citation,full.uses[0]);
  const v = book.resolve("#/dossiers/vault/ledger/debit");
  assert(v?.kind === "behavior");
  const params = new URLSearchParams({view:"implementation",proposition:"debit",cite:payment});
  const ruleView = areaSelection(v,params,facts);
  assert.equal(ruleView.citation,v.behavior.propositions![0].uses[0]);
  const rules = verificationRows(v.dossier.certora![0],ruleView.uses,false);
  assert.deepEqual(rules.map(e=>[e.rule.name,e.prerequisite]),[["pay",false],["accounted",true]]);
  const ordered = firstCited(["a","b","c","d"], s=>s==="c");
  assert.deepEqual(ordered,["c","a","b","d"]);
});

test("one more reserved unit withdraws the application and preserves the proof and model results", t => {
  const {root} = setup(t);
  const before = readCatalog(root);
  assert.deepEqual(changedEvidence(organize(before)),[]);
  const values = JSON.parse(read(root,"observation.json"));
  assert.equal(BigInt(values.grossLocked) - BigInt(values.reserved),1n);
  replace(root,"observation.json",JSON.stringify({...values,reserved:values.grossLocked}));
  const book = organize(readCatalog(root));
  const page = book.resolve("#/dossiers/pool/claims/payment");
  assert(page?.kind === "behavior");
  const facts = book.catalog.evidence!;
  const {behavior:b,dossier:d} = page;
  const full = passages(b).find(p=>p.id === "full")!;
  assert.equal(stateOf(d,b,facts,full),"review");
  const [model,proof] = full.uses.map(u=>readUse(d,b,facts,full,u));
  assert.equal(model.result.outcome,"violated");
  assert.equal(model.prior,"changed");
  assert.equal(proof.result.outcome,"proved");
  assert.equal(proof.prior,"premise");
  const independent = {...full,uses:[full.uses[1],{...full.uses[0],role:"illustrates" as const}]};
  assert.equal(readUse(d,b,facts,independent,independent.uses[0]).prior,undefined);
  const impact = changedEvidence(book);
  assert.equal(impact.length,1);
  assert.equal(statusName(stateOf(d,b,facts,full)),"Needs review");
  assert.equal(impact[0].path,"observation.json");
  assert.deepEqual(impact[0].checks.map(c=>c.freshness),["current","current"]);
  assert.deepEqual(impact[0].withdrawn.map(s=>s.id),["funding"]);
  assert.deepEqual(impact[0].retained.map(f=>f.id),["capacity"]);
  facts.find(f=>f.id==="capacity")!.status="stale";
  assert.equal(changedEvidence(book)[0].retained.length,0);
  assert.equal(readUse(d,b,facts,full,full.uses[1]).prior,"incomplete");
});

test("a new set of statements changes search without replacing the checked behavior", t => {
  const {root} = setup(t);
  const path = "dossiers/pool/dossier.json";
  const contents = read(root,path);
  const original = JSON.parse(contents);
  const b = original.modules[0].behaviors[0];
  delete b.propositions;
  delete b.example;
  replace(root,path,JSON.stringify(original));
  buildIndex(root);
  const legacy = organize(readCatalog(root));
  const page = legacy.resolve("#/dossiers/pool/claims/payment");
  assert(page?.kind === "behavior");
  const check = page.behavior.checks[0];
  const before = subjectSelection(page,new URLSearchParams({proposition:check.id}));
  assert.equal(before?.address,check.address);
  assert.equal(before?.kind,"check");
  assert.equal(passageGroup(page.behavior),"Spock checks");
  assert.equal(inventoryLabel([page.behavior]),"1 behavior · 1 Spock check");
  assert.equal(search(root,"",{kind:"proposition"}).filter(s=>s.address.startsWith("pool/")).length,0);
  replace(root,path,contents);
  assert.equal(indexStatus(root).status,"stale");
  const catalog = readCatalog(root,"pool");
  const after = catalog.dossiers[0].modules[0].behaviors[0];
  assert.equal(after.propositions?.length,4);
  assert.equal(passageGroup(after),"Propositions");
  assert.equal(inventoryLabel([after]),"1 behavior · 4 propositions · 1 Spock check");
  assert.equal(inventoryLabel([after,page.behavior]),"2 behaviors · 4 propositions · 2 Spock checks");
  assert.deepEqual(after.checks,[check]);
  assert.equal(search(root,"two-unit claim",{kind:"proposition"}).some(p => p.status === "challenged"),true);
});

test("ambiguous links, unknown references, unsupported headings and broken examples are rejected", t => {
  const {root,data} = setup(t);
  const check = (override:object) => {
    replace(root,companion,JSON.stringify({...data,behaviors:[{...data.behaviors[0],...override as object}]}));
    assert.throws(() => load(root),/ledger.json/);
  };
  const [p] = data.behaviors[0].propositions;
  for (const edit of [{statement:"What gets paid?"},{uses:[]},{uses:[{...p.uses[0],rule:"vault/absent"}]},
    {uses:[{...p.uses[0],fact:"duplicate"}]},{uses:[{check:"absent",role:"supports",basis:"Unknown."}]},
    {uses:[{fact:"missing",role:"supports",basis:"Unknown."}]}]) check({propositions:[{...p,...edit}]});
  check({propositions:[p,p]});
  const example = {kind:"branches",title:"First call",origin:"Fixture",columns:["Call","Balance"],rows:[["Idle","1"],["Pay","0"]],propositions:[p.id]};
  check({propositions:[p],example});
  check({propositions:[p],example:{...example,start:"One free",propositions:["absent"]}});
  check({propositions:[p],example:{...example,start:"One free",rows:[["Idle"],["Pay","0"]]}});
});

test("a focused server serves one distributed owner and its sources even with a full index on disk", async t => {
  const {root} = setup(t);
  const configured = "modules/finance/dossiers/vault";
  replace(root,"dossiers/workspace.json",JSON.stringify({version:1,collections:["modules/*/dossiers"]}));
  cpSync(join(root,"dossiers/vault"),join(root,configured),{recursive:true});
  rmSync(join(root,"dossiers/vault"),{recursive:true});
  buildIndex(root);
  for (const id of ["vault",configured,configured+"/dossier.json",join(root,configured)]) assert.equal(dossierId(root,id),"vault");
  for (const invalid of ["..","modules/finance","dossiers/investigations/funding",configured + "/full.json"])
    assert.throws(() => dossierId(root,invalid),/Unknown dossier/);
  const {server,url} = await explore(root,0,configured);
  t.after(() => server.close());
  const request = (path:string) => fetch(url+"api/"+path);
  const view = await (await request("catalog?navigation=1")).json();
  assert.equal(view.focus,"vault");
  assert.equal(view.navigation,undefined);
  assert.deepEqual(view.investigations,[]);
  assert.deepEqual(view.dossiers.map((d:{id:string})=>d.id),["vault"]);
  assert.equal((await request("source?path=" + configured + "/certora/Vault.spec")).status,200);
  assert.equal((await request("source?path=pool.mjs")).status,404);
  assert.equal((await request("catalog?address=pool")).status,400);
  assert.equal((await request("related?address=pool/claims/payment")).status,400);
  assert.deepEqual(await (await request("search?q=pool")).json(),[]);
  assert.equal(readCatalog(root).dossiers.length,2);
  assert.equal(indexStatus(root).status,"current");
  replace(root,"dossiers/pool/dossier.json","invalid");
  assert.equal((await request("catalog")).status,200);
  assert.throws(() => load(root),/dossier.json/);
  rmSync(join(root,configured),{recursive:true});
  assert.equal((await request("catalog")).status,400);
});

test("Code & verification follows the owning section, selected claim and required invariant", t => {
  const {root} = setup(t);
  const catalog = readCatalog(root);
  const book = organize(catalog);
  const d = book.resolve("#/dossiers/vault");
  const section = book.resolve("#/dossiers/vault/ledger");
  const behavior = book.resolve("#/dossiers/" + address);
  assert(d?.kind === "dossier" && section?.kind === "section" && behavior?.kind === "behavior");
  const evidence = catalog.evidence ?? [];
  const empty = new URLSearchParams();
  const debit = new URLSearchParams({view:"implementation",proposition:"debit"});
  assert.deepEqual(localAreas(d,empty,evidence).map(([,name]) => name),
    ["Behaviors","Code & verification","Models & proofs","Operations"]);
  assert.deepEqual(localAreas(section,empty,evidence).map(([id]) => id),["","implementation"]);
  assert.deepEqual(localAreas(behavior,debit,evidence).map(([id]) => id),["","implementation"]);
  const rows = (query:URLSearchParams) => {
    const selection = areaSelection(behavior,query,evidence);
    return verificationRows(selection.d.certora![0],selection.uses,selection.whole,selection.rule);
  };
  assert.deepEqual(rows(debit).map(e => [e.rule.name,e.prerequisite,e.uses.length]),[["pay",false,1],["accounted",true,0]]);
  assert.equal(verificationLabel(rows(debit)),"1 rule · 1 prerequisite");
  assert.equal(verificationLabel(verificationRows(d.dossier.certora![0],[],true)),"1 rule · 1 invariant");
  assert.deepEqual(sourceInventory([],d.dossier.certora!).files,[{path:"@vault/Vault.sol",ranges:[]}]);
  const gap = new URLSearchParams({proposition:"owner"});
  assert.deepEqual(rows(gap),[]);
  assert.deepEqual(localAreas(behavior,gap,evidence).map(([id]) => id),[""]);
  assert.equal(subjectLink(behavior,debit,evidence,"owner"),behavior.path + "?proposition=owner");
  assert.equal(subjectLink(section,debit,evidence),section.path + "?view=implementation");
  assert.equal(subjectLink(behavior,debit,evidence,"debit"),behavior.path + "?" + debit);
  assert.equal(subjectLink(d,debit,evidence),d.path + "?view=implementation");
  assert.equal(subjectLink(behavior,empty,evidence),behavior.path);
  const direct = areaSelection(d,new URLSearchParams({view:"implementation",rule:"vault/accounted"}),evidence);
  assert.deepEqual(verificationRows(d.dossier.certora![0],direct.uses,direct.whole,direct.rule).map(r=>r.rule.name),["accounted"]);
});

test("only an owned verification project can support an implementation proposition", t => {
  const {root,run,save,inputs} = setup(t);
  const source = run.spec;
  for (const path of ["@vault/Vault.spec","src/Vault.spec","certora/../other.spec","references/old.spec"]) {
    run.spec=path;
    save();
    assert.throws(()=>load(root),/certora\/runs.json/);
  }
  run.spec=source;
  run.provenance=" ";
  save();
  assert.throws(()=>load(root),/authorship/);
  run.provenance="Independently authored fixture.";
  const original = read(root,inputs);
  const inventory = JSON.parse(original);
  const use = (data:unknown) => {
    replace(root,inputs,JSON.stringify(data));
    run.inputsHash=sha(read(root,inputs));
    save();
    return search(root,"consumes",{kind:"proposition"})[0].status;
  };
  inventory.implementation["@vault/Vault.sol"].repository="https://example.org/same-bytes";
  assert.equal(use(inventory),"review");
  inventory.implementation=JSON.parse(original).implementation;
  inventory.project["references/Helper.sol"]=sha("contract Helper {}");
  assert.equal(use(inventory),"review");
  delete inventory.project["references/Helper.sol"];
  const wrong = JSON.stringify({files:["Vault.sol"],verify:"Vault:other.spec"});
  replace(root,"dossiers/vault/certora/Vault.conf",wrong);
  inventory.project["certora/Vault.conf"]=sha(wrong);
  assert.equal(use(inventory),"review");
  assert.match(readCatalog(root,"vault").dossiers[0].certora![0].changed.join(),/configuration/);
});

test("CLI inspection separates native evidence, open claims and executable targets",t=>{
  const {root,report,run,save}=setup(t);
  function cli(code:number,...args:string[]) {
    const result=spawnSync(process.execPath,[join(import.meta.dirname,"../bin/dossier"),"--root",root,...args,"--json"],
      {encoding:"utf8",env:{...process.env,PATH:""}});
    assert.equal(result.status,code,result.stdout.slice(0,400)+result.stderr);
    return JSON.parse(result.stdout);
  }
  const result=cli(0,"verify",statement);
  assert.equal(result.checks.length,0);
  assert.equal(result.propositions[0].status,"documented");
  assert.deepEqual(result.verification.map((r:{status:string})=>r.status),["verified","verified"]);
  assert.equal(cli(2,"verify",address+"/propositions/owner").propositions[0].status,"open");
  assert.equal(cli(0,"impact",payment).verification[1].usedBy[0],statement);
  assert.equal(cli(0,"verify",address).gaps.length,0);
  assert.match(cli(2,"check",statement).error,/reader address/);
  replace(root,report,JSON.stringify({rules:{accounted:success,pay:"FAIL"}}));
  assert.equal(cli(2,"verify",statement).propositions[0].status,"review");
  run.reportHash=sha(read(root,report));
  save();
  assert.equal(cli(1,"verify",statement).propositions[0].status,"challenged");
  assert.equal(cli(1,"verify",payment).verification[1].status,"violated");
  assert.equal(cli(0,"verify",ruleAddress("vault","vault","accounted")).verification.length,1);
});

test("an ordered section has one owner and one index address",t=>{
  const {root,data}=setup(t);
  buildIndex(root);
  assert.equal(search(root,"Debits",{kind:"behavior"})[0].manifest,companion);
  replace(root,companion,JSON.stringify({...data,id:"other"}));
  assert.equal(indexStatus(root).status,"stale");
  assert.throws(()=>load(root),/must declare section ledger/);
  replace(root,companion,JSON.stringify(data));
  const manifest="dossiers/vault/dossier.json";
  const d=JSON.parse(read(root,manifest));
  for(const modules of [["ledger","ledger"],["../side"],["absent"]]){
    replace(root,manifest,JSON.stringify({...d,modules}));
    assert.throws(()=>load(root),/Duplicate section|Invalid id|Missing input/);
  }
});
