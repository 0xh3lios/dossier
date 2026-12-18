import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {cpSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {readCatalog} from "../src/query.ts";
import {buildIndex} from "../src/store.ts";
import {modelPaths, stateDelta} from "../explorer/evidence.ts";
import {execute,load,replay,select} from "../src/workspace.ts";

test("a one-unit witness remains exact after save, reload, indexing, display and replay", t=>{
  const root=mkdtempSync(join(tmpdir(),"spock exact "));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const path=join(root,"dossiers","balance");
  mkdirSync(path,{recursive:true});
  writeFileSync(join(path,"dossier.json"),JSON.stringify({
    kind:"codebase", title:"Raw units", summary:"One unit crosses a threshold.", revision:"v1",
    modules:[{id:"amount",title:"Balance",behaviors:[{
      id:"credit",title:"One-unit credit",description:"The balance increases once.",
      checks:[{id:"unit",title:"The next unit is reachable",model:"one",spec:"dossiers/balance/unit.spock",
        intent:"possibility",boundary:"One credit to a large balance."}]
    }]}]
  }));
  writeFileSync(join(path,"unit.spock"),`
    struct State { n: Int }
    impl State {
      action start() -> State { State{n:9007199254740992} }
      action next(self) -> State { require self.n == 9007199254740992; State{n:self.n+1} }
      fn goal(self) -> Bool { self.n == 9007199254740993 }
      fn paid() -> Temporal { possibly(State::goal) }
    }
    model one { init=State::start; next=State::next; terminal=State::goal; properties=[State::paid]; }
  `);
  const id="balance/amount/credit/unit";
  let ws=load(root);
  execute(ws,select(ws,id));
  ws=load(root);
  buildIndex(root);
  const result=readCatalog(root,id).dossiers[0].modules[0].behaviors[0].checks[0].result!;
  assert.equal(result.status,"holds",result.detail);
  assert.deepEqual(result.integerPaths,["/witnesses/0/trace/0/state/n","/witnesses/0/trace/1/state/n"]);
  const [pathView]=modelPaths(result);
  assert.match(stateDelta(pathView.steps,1).changes.join(" "),/9007199254740992.*9007199254740993/);
  const [row]=select(ws,id);
  assert.equal(replay(ws,[row])[0].status,"reproduced");
  delete row.result!.integerPaths;
  assert.equal(replay(ws,[row])[0].status,"different");
});

test("replay reproduces a refutation, a positive witness and an initial trace without touching the workspace",t=>{
  const root=mkdtempSync(join(tmpdir(),"spock repeat "));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  cpSync(join(import.meta.dirname,"../examples/pool"),root,{recursive:true});
  const files=()=>readdirSync(root,{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
    .map(f=>[f.name,readFileSync(join(f.parentPath,f.name),"utf8")]);
  const original=files();
  const call=()=>spawnSync(process.execPath,[join(import.meta.dirname,"../bin/dossier"),"--root",root,
    "replay","investigations/funding","--json"],{encoding:"utf8"});
  const result=call();
  assert.equal(result.status,0,result.stdout+result.stderr);
  const rows=JSON.parse(result.stdout);
  assert.deepEqual(rows.map((r:{status:string})=>r.status),["reproduced","reproduced"]);
  assert.equal(rows[0].actual.status,"violated");
  assert.equal(rows[1].actual.status,"holds");
  assert.equal(rows[0].actual.start.status,"matches");
  assert.deepEqual(files(),original);

  const ws=load(root);
  const [row]=select(ws,"pool/claims/payment/short");
  const receipt=row.result!;
  receipt.report.distinct=555;
  const [difference]=replay(ws,[row]);
  assert.equal(difference.status,"different");
  assert.equal(difference.reason,"native report");
  assert.throws(()=>replay(ws,[]),/No saved/);
  assert.deepEqual(files(),original);

  const model=join(root,"dossiers/pool/spock/pool.spock");
  writeFileSync(model,readFileSync(model,"utf8")+"\n");
  const stale=call();
  assert.equal(stale.status,2);
  assert.equal(JSON.parse(stale.stdout)[0].status,"unavailable");
});

test("replay reports pending review without treating correspondence as executable",t=>{
  const root=mkdtempSync(join(tmpdir(),"replay review "));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  cpSync(join(import.meta.dirname,"../examples/pool"),root,{recursive:true});
  writeFileSync(join(root,"pool.mjs"),"changed");
  const ws=load(root), [row]=select(ws,"pool/claims/payment/short");
  const [repeat]=replay(ws,[row]);
  assert.equal(repeat.status,"reproduced");
  assert.equal(repeat.applicability,"review");
  row.result!.startReplay!.digest="changed";
  assert.equal(replay(ws,[row])[0].status,"unavailable");
});
