import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { digest, pretty } from "../src/files.ts";
import { prepare } from "../src/inputs.ts";
import { captureModels } from "../src/modelFiles.ts";
import { readCatalog, related, search } from "../src/query.ts";
import { report } from "../src/report.ts";
import { buildIndex, indexStatus } from "../src/store.ts";
import { compiled, environments, localKey, modelPath, pickProgram, structure } from "../src/structure.ts";
import { catalogAt, inspectModel, load, select } from "../src/workspace.ts";

const model = "dossiers/pool/spock/models.json";
const file = "dossiers/pool/results/models.json";
const check = "pool/claims/payment/short";
const pay = "pool/models/spock/components/pool/pay";
const env = "pool/models/spock/environments/ordinary";
const proof = "evidence/pool/capacity";
const read = (root:string,name:string)=>readFileSync(join(root,name),"utf8");
const save = (root:string,name:string,value:unknown)=>writeFileSync(join(root,name),pretty(value));
function copy(t:TestContext) {
  const root = mkdtempSync(join(tmpdir(),"dossier-structure-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  cpSync(join(import.meta.dirname,"../examples/pool"),root,{recursive:true,filter:p=>!p.endsWith("/.scratch")});
  return root;
}

test("the index resolves operation, check, environment and theorem in both directions without a verifier",t=>{
  const root = copy(t);
  const ws = load(root);
  const expected = catalogAt(ws,pay);
  for (const indexed of [false,true]) {
    if (indexed) buildIndex(root);
    assert.equal(search(root,"Pool pay",{kind:"operation"})[0].address,pay);
    assert.equal(search(root,"existing funds",{kind:"environment"})[0].address,env);
    assert.equal(search(root,"withdrawal",{kind:"component"})[0].address,pay.slice(0,-4));
    assert.deepEqual(readCatalog(root,pay),expected);
    const d = structure(expected).dossiers[0];
    assert.deepEqual(d.theorems?.map(f=>f.address),[proof]);
    assert.equal(d.selections[0].checks[0].address,check);
    assert.equal(d.selections[0].checks[0].status,"violated");
    const links = related(root,pay);
    assert(links.some(l=>l.from===check && l.relation==="compiled-with"));
    assert(links.some(l=>l.from===env && l.relation==="step"));
    assert(links.some(l=>l.to===proof && l.relation==="mathematics"));
    assert(related(root,proof).some(l=>l.from===pay));
    assert.equal(readCatalog(root,env).dossiers[0].models?.components[0].operations.length,2);
    assert.equal(readCatalog(root,check).dossiers[0].models?.environments.length,1);
    assert.throws(()=>select(ws,pay),/reader address/);
    assert.throws(()=>readCatalog(root,pay+"x"),/Unknown address/);
  }
  const boot = readCatalog(root,pay.slice(0,-3)+"open");
  assert.equal(boot.dossiers[0].modules[0].behaviors[0].checks[0].address,check);
  assert.equal(boot.dossiers[0].models?.program?.definitions[0].name,"Pool::open");
  assert.equal(modelPath("pool/claims/payment/short"),null);
});

test("capture compiles in isolation, stays deterministic and preserves every result on failure",t=>{
  const root = copy(t);
  const ws = load(root);
  const prior = read(root,file);
  const before = ws.views.get(check);
  rmSync(join(root,file));
  const run = (...args:string[])=>spawnSync(process.execPath,[join(import.meta.dirname,"../bin/dossier"),
    "--root",root,"models",...args,"--json"],{encoding:"utf8",env:{...process.env,PATH:""}});
  const plan = run("pool","--capture","--dry-run");
  assert.equal(plan.status,0,plan.stdout);
  assert.deepEqual(JSON.parse(plan.stdout),{path:file,checks:1,dryRun:true});
  assert(!existsSync(join(root,file)));
  assert.equal(run("pool","--dry-run").status,2);
  assert.equal(run(pay,"--capture").status,2);
  assert.equal(run("pool","--capture","--structure").status,2);
  assert.equal(run("unknown","--capture").status,2);
  const current = run("pool","--structure");
  assert.equal(current.status,0,current.stdout);
  assert(!JSON.parse(current.stdout).dossiers[0].program);
  const d = ws.catalog.dossiers[0];
  captureModels(root,d,ws.plans,inspectModel,false);
  assert.equal(read(root,file),prior);
  assert.deepEqual(load(root).views.get(check),before);
  assert.throws(()=>captureModels(root,d,ws.plans,()=>undefined,false),/No compiler inventory/);
  assert.equal(read(root,file),prior);
  const lookup = run(pay);
  assert.equal(lookup.status,0,lookup.stdout);
  assert.equal(JSON.parse(lookup.stdout).dossiers[0].selections[0].next,"Pool::ordinary");
});

test("authored meanings can change independently while a broken inventory supplies no compiled call claims",t=>{
  const root = copy(t);
  const before = load(root).views.get(check)!;
  buildIndex(root);
  const guide = JSON.parse(read(root,model));
  guide.components[0].operations[2].title="Reduce both balances";
  save(root,model,guide);
  assert.equal(indexStatus(root).status,"stale");
  assert.equal(search(root,"reduce both",{kind:"operation"})[0].address,pay);
  assert.deepEqual(load(root).views.get(check),before);
  const raw = JSON.parse(read(root,file));
  raw.program.definitions[0].name="Wrong";
  save(root,file,raw);
  let ws=load(root);
  assert.equal(ws.catalog.dossiers[0].models?.program,undefined);
  const impact = report(ws,select(ws,check),check);
  assert(impact.modelIssues?.some(i=>i.includes("unavailable")));
  assert.equal(impact.gaps.length,0);
  assert.deepEqual(ws.views.get(check),before);
  const {checksum:_,...body}=raw;
  body.program.uses[localKey(before)].definitions=[1];
  save(root,file,{...body,checksum:digest(body)});
  ws=load(root);
  assert(!ws.catalog.dossiers[0].models?.program);
  assert(!related(root,pay).some(l=>l.relation==="compiled-with"));
});

test("changed inputs suppress compiled definitions, and an unannotated model still supports offline reading",t=>{
  const root=copy(t);
  rmSync(join(root,model));
  const d=readCatalog(root,"pool").dossiers[0];
  assert.equal(d.models?.components.length,0);
  assert.equal(d.models?.program?.definitions.length,5);
  appendFileSync(join(root,"dossiers/pool/spock/pool.spock"),"\n// An edit to a selected definition.\n");
  const after=readCatalog(root,check).dossiers[0];
  assert(!after.models?.program);
  assert.match(after.models!.issues!["claims/payment/short"],/Refresh/);
  assert.equal(after.modules[0].behaviors[0].checks[0].freshness,"stale");
  rmSync(join(root,file));
  assert.equal(readCatalog(root,"pool").dossiers[0].models,undefined);
});

test("the guide rejects dangling identities, disconnected branches, and mismatched evidence",t=>{
  const root=copy(t);
  const original=read(root,model);
  function invalid(edit:(g:any)=>void,error:RegExp) {
    const guide=JSON.parse(original);
    edit(guide);
    save(root,model,guide);
    assert.throws(()=>load(root),error);
  }
  invalid(g=>g.components[0].source="private.spock",/Spock source/);
  invalid(g=>g.components[0].operations[0].sections=["absent"],/Unknown section/);
  invalid(g=>g.components[0].operations.push(g.components[0].operations[0]),/Duplicate native/);
  invalid(g=>g.components[0].operations[2].support[0].record="evidence/pool/exercise",/theorem/);
  invalid(g=>g.environments[0].steps[0].via="absent/pay",/Unknown operation/);
  invalid(g=>g.environments[0].steps[0].checks=["claims/payment/absent"],/outside its environment/);
  invalid(g=>g.environments[0].checks.missing={title:"Missing"},/Unknown check/);
  invalid(g=>{g.environments[0].kind="comparison";g.environments[0].steps[0].branch="Earlier";},/common steps/);
  invalid(g=>g.environments.push({...g.environments[0],id:"later"}),/two environments/);
  const incompatible=JSON.parse(original);
  incompatible.environments[0].next="Pool::assisted";
  save(root,model,incompatible);
  assert.match(load(root).catalog.dossiers[0].models!.issues!["claims/payment/short"],/settings/);
  assert.equal(search(root,"existing funds",{kind:"environment"})[0].status,"review");
});

test("execution settings distinguish starts, choices, stops and bounds while properties remain independent",t=>{
  const c=load(copy(t)).views.get(check)!;
  const other=structuredClone(c);
  other.address+="_different";
  other.model="another";
  other.result!.native!.properties=[{kind:"invariant",name:"preserve"}];
  const groups=()=>environments([{check:c},{check:other}]);
  assert.equal(groups().length,1);
  for (const field of ["init","next","terminal"] as const) {
    const old=other.result!.native![field];
    other.result!.native![field]="other";
    assert.equal(groups().length,2,field);
    Object.assign(other.result!.native!,{[field]:old});
  }
  other.maxStates=5;
  assert.equal(groups().length,2);
  other.maxStates=c.maxStates;
  other.snapshot="other.json";
  assert.equal(groups().length,2);
  other.snapshot=c.snapshot;
  other.result!.native!.truncated=true;
  assert.equal(groups().length,2);
  other.result!.native!.truncated=false;
  other.freshness="stale";
  assert.equal(groups().length,2);
});

test("a UTF-8 extension uses original line numbers, including imported functions and action calls",t=>{
  const root=copy(t);
  writeFileSync(join(root,"helper.spock"),"// π\nfn plus(n: Int) -> Int { n + 1 }\nfn unused() -> Int { 4 }");
  writeFileSync(join(root,"core.spock"),"use helper::*;\nstruct Store { count: Int, }\nimpl Store { action start() -> Store { Store {count:0} } }");
  writeFileSync(join(root,"more.spock"),[
    "// π","impl Store {","    action inc(self) -> Store { Self { count: plus(self.count) } }",
    "    action run(self) -> Store { any { self.inc(), self } }","    fn valid(self) -> Bool { self.count >= 0 }","}",
    "model test { init = Store::start; next = Store::run; invariants = [Store::valid]; }",
  ].join("\n"));
  const plan=prepare(root,"owner/part/step/c",{id:"c",title:"Example",spec:"core.spock",extension:"more.spock",model:"test"},{},[]);
  const native=inspectModel(plan)!;
  assert.deepEqual(native.expressions,[{property:"Store::valid",role:"body",source:"self.count >= 0"}]);
  const defs=native.definitions!;
  assert.deepEqual(defs.map(d=>[d.name,d.file,d.first,d.last]),[
    ["Store::start","core.spock",3,3],["Store::run","more.spock",4,4],
    ["Store::inc","more.spock",3,3],["plus","helper.spock",2,2],["Store","core.spock",2,2],
  ]);
  const program=pickProgram({definitions:defs,uses:{test:{input:"hash",definitions:[4,3,2,1,0]}}},new Set(["test"]))!;
  const action=compiled(program,{id:"store",source:"more.spock",title:"Store",purpose:"Example",type:"Store",operations:[]},
    {name:"inc",effect:"Increments",title:"Increment"});
  assert(action?.kind==="action");
  assert.deepEqual(action.calls.map(n=>program.definitions[n].name),["plus"]);
});
