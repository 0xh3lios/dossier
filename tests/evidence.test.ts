import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { assess } from "../src/assessment.ts";
import { evidenceText, saveEvidence } from "../src/evidence.ts";
import { freeze } from "../src/freeze.ts";
import { compare } from "../src/models.ts";
import { related, search, readCatalog } from "../src/query.ts";
import { report } from "../src/report.ts";
import { dossier, investigation } from "../src/schema.ts";
import { buildIndex, indexStatus } from "../src/store.ts";
import { catalogAt, load, select } from "../src/workspace.ts";
import { organize, hitPath } from "../explorer/reader.ts";
import { views } from "../explorer/views.ts";
import { readActivity } from "../explorer/activity.ts";

const pool = join(import.meta.dirname, "../examples/pool");
const theorem = "evidence/pool/capacity", execution = "evidence/pool/exercise";
const short = "pool/claims/payment/short", funded = "investigations/funding/funded";
const manifest = "dossiers/pool/dossier.json";
const read = (root: string, file: string) => JSON.parse(readFileSync(join(root,file),"utf8"));
function copy(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(),"dossier-facts-"));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,"project");
  cpSync(pool,root,{recursive:true});
  return root;
}
function cli(root:string, code:number, ...args:string[]) {
  const r=spawnSync(process.execPath,[join(import.meta.dirname,"../src/cli.ts"),"--root",root,"--json",...args],
    {encoding:"utf8",env:{...process.env,PATH:""}});
  assert.equal(r.status,code,r.stderr+" "+r.stdout.slice(-240));
  return JSON.parse(r.stdout);
}

test("readers can follow a saved theorem, its native inputs and every consumer offline", t=>{
  const root=copy(t);
  const ws=load(root);
  for (const stage of ["memory","disk"]) {
    if (stage==="disk") buildIndex(root);
    assert.equal(readCatalog(root,"guidance").evidence,undefined);
    assert.equal(search(root,"Pool.capacity",{kind:"theorem"})[0].address,theorem);
    assert(related(root,"file:lean/Pool.lean").some(e=>e.from===theorem));
    assert(related(root,theorem).some(e=>e.from===short && e.relation==="support"));
    assert(related(root,theorem).some(e=>e.from==="investigations/funding"));
    for(const id of [short,funded,"investigations/funding",theorem]) {
      assert.deepEqual(readCatalog(root,id),JSON.parse(JSON.stringify(catalogAt(ws,id))));
    }
  }
  const view=cli(root,0,"evidence",theorem);
  assert.equal(view.status,"proved");
  assert.equal(view.receipt.proof.declaration,"Pool.capacity");
  assert.match(view.receipt.proof.type,/∀.*Nat/);
  assert.equal(cli(root,0,"verify",theorem).evidence[0].status,"proved");
  assert.equal(cli(root,1,"verify","investigations/funding").gaps.length,0);
  assert(compare(ws.catalog,short,funded).differences.some(d=>d.field==="support"));
  const book=organize(ws.catalog);
  const path=hitPath({address:theorem}), page=book.resolve(path)!;
  assert.equal(page.kind,"evidence");
  assert.equal(page.parent?.kind,"dossier");
  assert(views(page.parent!).some(v=>v[0]==="evidence"));
  assert.equal(book.attention.has(path),false);
  assert(readActivity(book,Date.now()).records.has(path));
});

test("a changed proof reopens only dependent reasoning and withdraws the decision", t=>{
  const root=copy(t);
  const before=load(root);
  buildIndex(root);
  appendFileSync(join(root,"lean/Pool.lean"),"\n-- revised arithmetic\n");
  assert.equal(indexStatus(root).status,"stale");
  const ws=load(root), c=ws.views.get(short)!;
  assert.equal(readCatalog(root,theorem).evidence![0].status,"stale");
  assert.deepEqual(c.result,before.views.get(short)!.result);
  assert.deepEqual([c.freshness,c.applicability.implementation?.status,c.applicability.operation?.status,c.applicability.reasoning?.status],
    ["current","linked","linked","review"]);
  assert.equal(ws.views.get(funded)?.applicability.status,"linked");
  const study=ws.catalog.investigations[0];
  assert(study.conclusionStale && !study.comparison && !study.conclusion);
  assert(report(ws,select(ws,theorem),theorem).withdrawnFindings.includes("funding"));
  assert.throws(()=>assess(root,ws.plans.get(short)!,c,"unchanged","reasoning"),/stale/);
  assert.throws(()=>freeze(ws,"funding",root+"-copy"),/outstanding/);
  assert(organize(ws.catalog).attention.has(hitPath({address:theorem})));
});

test("a renamed declaration never presents the previous type as the new proof", t=>{
  const root=copy(t), d=read(root,manifest);
  d.facts[0].declaration="Pool.capacityWithFees";
  writeFileSync(join(root,manifest),JSON.stringify(d));
  const view=readCatalog(root,theorem).evidence![0];
  assert.equal(view.status,"stale");
  const output=evidenceText(view);
  assert.match(output,/Lean  Pool\.capacityWithFees  lean\/Pool\.lean/);
  assert.match(output,/Previous receipt  proved  .*\nPool · Pool\.capacity\n∀/);
  assert(!output.includes("Saved receipt"));
});

test("an unavailable Lean command and a failed implementation exercise supply no assurance", t=>{
  const root=copy(t);
  const result=cli(root,2,"prove",theorem);
  assert.equal(result.status,"unavailable");
  assert.equal(cli(root,2,"verify",theorem).evidence[0].status,"unavailable");
  const failed=cli(root,2,"attest",execution,"--failed","--basis","A fresh host run diverged.");
  assert.equal(failed.status,"failed");
  const ws=load(root);
  assert(!ws.catalog.investigations[0].conclusion);
  assert.equal(ws.views.get(funded)?.freshness,"current");
  assert.equal(ws.views.get(funded)?.applicability.reasoning?.status,"review");
  assert.throws(()=>saveEvidence(root,ws.evidence.get(theorem)!,"attest","wrong"),/prove/);
  assert.throws(()=>saveEvidence(root,ws.evidence.get(execution)!,"prove"),/attest/);
});

test("an evidence-only dossier needs no model and a missing consumer input remains visible",t=>{
  const root=copy(t), d=read(root,manifest);
  d.modules=[];
  for (const file of ["spock/models.json","results/models.json"]) rmSync(join(root,"dossiers/pool",file));
  writeFileSync(join(root,manifest),JSON.stringify(d));
  rmSync(join(root,"dossiers/investigations"),{recursive:true});
  assert.equal(cli(root,0,"verify","pool").checks.length,0);
  rmSync(join(root,"exercise.json"));
  assert.equal(cli(root,2,"verify",execution).evidence[0].status,"stale");
  assert.equal(cli(root,0,"verify",theorem).evidence[0].status,"proved");
});

test("freeze retains the exact declarations and host outputs and validates their receipts",t=>{
  const root=copy(t);
  const bundle=freeze(load(root),"funding",root+"-frozen");
  assert.equal(load(bundle).catalog.investigations[0].conclusion,load(root).catalog.investigations[0].conclusion);
  for (const file of ["lean/Pool.lean","lean/lean-toolchain","lean/lake-manifest.json","balance.json","exercise.json"]) {
    assert.deepEqual(readFileSync(join(bundle,file)),readFileSync(join(root,file)));
  }
  const path="dossiers/pool/results/evidence/capacity.json";
  const data=read(bundle,path);
  data.receipt.proof.type="True";
  writeFileSync(join(bundle,path),JSON.stringify(data));
  assert.equal(load(bundle).evidence.get(theorem)?.view.status,"unavailable");
  assert(load(bundle).catalog.investigations[0].conclusionStale);
});

test("declared files, assumptions and links constrain interpretation independently",t=>{
  const root=copy(t);
  const d=read(root,manifest), f=d.facts[0];
  f.assumptions.push("No competing fee.");
  writeFileSync(join(root,manifest),JSON.stringify(d));
  assert.equal(load(root).evidence.get(theorem)?.view.status,"stale");
  f.files=f.files.filter((file:string)=>file!=="lean/lean-toolchain");
  assert.throws(()=>dossier(d),/lean-toolchain/);
  f.files.push("lean/lean-toolchain");
  f.declaration="Pool.capacity\n#eval 1";
  assert.throws(()=>dossier(d),/qualified Lean/);
  const i=read(root,"dossiers/investigations/funding/investigation.json");
  i.support[0].relation="equivalent";
  assert.throws(()=>investigation(i),/assumed/);
});

test("unsafe input conversions and a one-unit change cannot silently preserve a decision",t=>{
  const root=copy(t);
  const obs=read(root,"observation.json");
  assert.equal(Number(obs.grossLocked),Number(obs.reserved));
  assert.equal(BigInt(obs.grossLocked)-BigInt(obs.reserved),1n);
  obs.reserved=obs.grossLocked;
  writeFileSync(join(root,"observation.json"),JSON.stringify(obs));
  const ws=load(root);
  assert.equal(ws.evidence.get("evidence/pool/balance")?.view.status,"stale");
  assert.equal(ws.evidence.get(theorem)?.view.status,"proved");
  assert.equal(ws.views.get(short)?.freshness,"current");
  assert(ws.catalog.investigations[0].conclusionStale);
});

test("a changed reservation assumption reopens reasoning even for the same input integers", t=>{
  const root=copy(t);
  const path="dossiers/pool/starts/mapping.json";
  const data=read(root,path);
  data.assumptions=["Reservations may expire before payment."];
  writeFileSync(join(root,path),JSON.stringify(data));
  const ws=load(root);
  const c=ws.views.get(short)!;
  assert.equal(c.freshness,"current");
  assert.equal(c.applicability.implementation?.status,"linked");
  assert.equal(c.applicability.reasoning?.status,"review");
  assert(c.applicability.reasoning?.changed.includes("@mapping:"+path));
  assert.equal(ws.evidence.get(theorem)?.view.status,"proved");
  assert(ws.catalog.investigations[0].conclusionStale);
});
