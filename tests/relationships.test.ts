import {test} from "node:test";
import type {TestContext} from "node:test";
import assert from "node:assert/strict";
import {cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {dossier} from "../src/schema.ts";
import {buildIndex, indexStatus} from "../src/store.ts";
import {load, select, catalogAt} from "../src/workspace.ts";
import {search, related, relationships, readCatalog} from "../src/query.ts";
import {hitPath, organize} from "../explorer/reader.ts";
import {freeze} from "../src/freeze.ts";
import {report} from "../src/report.ts";

const behavior = "pool/claims/payment";
const debit = behavior + "/relationships/debit";
const short = behavior + "/short";
const manifest = "dossiers/pool/dossier.json";
function copy(t:TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "relationship test "));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const root = join(dir,"host");
  cpSync(join(import.meta.dirname,"../examples/pool"),root,{recursive:true});
  const path = join(root, manifest);
  const raw = JSON.parse(readFileSync(path,"utf8"));
  const b = raw.modules[0].behaviors[0];
  const save = () => writeFileSync(path, JSON.stringify(raw));
  return {dir, root, raw, b, save};
}

test("an effect has its own address and a separately scoped refutation", t => {
  const {root, dir} = copy(t);
  const rows = relationships(root,"pool/vault");
  assert.equal(rows.length,2);
  const [effect] = relationships(root,"pool/claim",{direction:"in",kind:"accounting"});
  assert.equal(effect.address,debit);
  assert.equal(effect.revision,"Pool revision 1");
  assert.equal(effect.proposition?.address,short);
  assert.equal(effect.proposition?.status,"violated");
  assert.equal(effect.proposition?.checkpoint?.kind,"illustrative");
  assert.equal(effect.proposition?.applicability,"linked");
  assert.equal(rows.find(r=>r.kind==="call")?.proposition,undefined);
  assert.deepEqual(relationships(root,"pool/claim",{direction:"out"}),[]);
  assert.deepEqual(relationships(root,"pool/claim",{kind:"call"}),[]);
  assert.deepEqual(relationships(root,"pool/vault",{direction:"out"}),[effect]);
  assert.deepEqual(relationships(root,"pool/vault",{offset:1,limit:1}),rows.slice(1,2));
  assert.throws(()=>relationships(root,undefined,{direction:"in"}),/requires/);
  assert.throws(()=>relationships(root,"x",{direction:"towards"}),/direction/);
  assert.throws(()=>relationships(root,"x",{kind:"import"}),/kind/);
  assert.throws(()=>relationships(root,"x",{limit:0}),/limit/);
  assert.equal(indexStatus(root).status,"missing");
  buildIndex(root);
  assert.equal(indexStatus(root).status,"current");
  assert.deepEqual(relationships(root,"pool/vault"),rows);
  assert.equal(search(root,"claim accounting",{kind:"relationship"})[0].address,debit);
  assert(related(root,"participant:pool/claim").some(e=>e.from===debit));
  assert(related(root,"participant:pool/vault").some(e=>e.to===debit));
  for (const target of [short,"file:pool.mjs","evidence/pool/capacity"]) {
    assert(related(root,target).some(e=>e.from===debit));
  }
  const ws=load(root);
  assert.deepEqual(readCatalog(root,debit),catalogAt(ws,debit));
  assert.deepEqual(report(ws,select(ws,debit),debit).relationships,[effect]);
  assert.throws(()=>readCatalog(root,behavior+"/relationships/missing"),/Unknown address/);
  const book=organize(readCatalog(root));
  assert.deepEqual(book.relationships.get(debit),effect);
  assert.equal(hitPath(effect),"#/dossiers/"+behavior+"?relationship=debit");
  assert.equal(book.resolve(hitPath(effect).split("?")[0])?.kind,"behavior");
  const bundle=freeze(ws,"funding",join(dir,"handoff"));
  assert.deepEqual(relationships(bundle),rows);
  const cmd=spawnSync(process.execPath,[join(import.meta.dirname,"../bin/dossier"),"--root",root,
    "relationships","pool/vault","--direction","out","--relation","accounting","--json"],{encoding:"utf8"});
  assert.equal(cmd.status,0,cmd.stderr);
  assert.deepEqual(JSON.parse(cmd.stdout),[effect]);
});

test("a changed condition reopens only the intended correspondence and dependent decision", t => {
  const {root,b,save}=copy(t);
  buildIndex(root);
  const before=load(root);
  b.relationships[1].when="A different condition would admit an additional payment.";
  save();
  assert.equal(indexStatus(root).status,"stale");
  const after=load(root);
  assert.equal(after.views.get(short)?.freshness,"current");
  assert.deepEqual(after.views.get(short)?.result,before.views.get(short)?.result);
  assert.equal(after.views.get(short)?.applicability.implementation?.status,"review");
  assert.equal(after.views.get(short)?.applicability.operation?.status,"linked");
  assert.equal(after.catalog.investigations[0].conclusionStale,true);
  assert.equal(relationships(root,"pool/claim")[0].proposition?.applicability,"review");
  assert.equal(search(root,"additional payment",{kind:"relationship"})[0].status,"review");
});

test("local check selection and frozen comparisons omit sibling relationships",t=>{
  const {root,b,save,dir}=copy(t);
  b.checks.push({...b.checks[0],id:"second"});
  b.propositions.push({id:"other",statement:"A second model allows full payment.",
    uses:[{role:"supports",check:"second",basis:"Independent selection for the sibling relationship."}]});
  b.relationships.push({...b.relationships[1],id:"other",check:"second"});
  save();
  const ws=load(root);
  assert.equal(ws.views.get(short)?.applicability.status,"linked");
  assert.equal(readCatalog(root,short).dossiers[0].modules[0].behaviors[0].relationships?.length,2);
  assert.equal(relationships(root).length,3);
  const frozen=freeze(ws,"funding",join(dir,"partial"));
  assert.equal(relationships(frozen).length,2);
});

test("links require declared meanings, stable participant keys and evidence",t=>{
  const {raw,b}=copy(t);
  const valid=b.relationships[0];
  for(const invalid of [{id:"?"},{title:"Who calls?"},{check:"missing"},{kind:"uses"},{to:"x//y"},{from:" "},
    {when:""},{verdict:"verified"},{id:"debit"},{from:"file:source"}]){
    b.relationships[0]={...valid,...invalid};
    assert.throws(()=>dossier(raw));
  }
  b.relationships=[valid];
  b.sources=[];b.support=[];b.checks=[];
  assert.throws(()=>dossier(raw),/Cite/);
  b.sources=["pool.mjs"];
  assert.doesNotThrow(()=>dossier(raw));
});
