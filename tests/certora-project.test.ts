import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {test, type TestContext} from "node:test";
import {certoraProject} from "../src/certoraProject.ts";
import {pretty, read, replace} from "../src/files.ts";
import {passageState} from "../src/propositions.ts";
import {readCatalog} from "../src/query.ts";
import {load} from "../src/workspace.ts";

const project = "dossiers/osm/certora/runs.json";
const output = "dossiers/osm/results/certora/pause/output.json";
const nativeSources = "inputs/.certora_sources/";
const prior = nativeSources + ".pre_autofinders.0/";
const spec = "certora/Pause.spec";
const engine = {gitLastTag:"8.22.0",certoraVersionString:"Synthetic fixture"};
const config = "certora/pause.conf";

// Manufacture only the native directory shape. No Certora installation or
// run is involved. Use actual authored files to keep the procedure realistic.
function fixture(t:TestContext) {
  const tmp=mkdtempSync(join(tmpdir(),"dossier verification "));
  t.after(()=>rmSync(tmp,{recursive:true,force:true}));
  const root=join(tmp,"workspace"), from=join(tmp,"run"), out=join(tmp,"input");
  cpSync(join(import.meta.dirname,"../examples/osm"),root,{recursive:true});
  const set=(file:string,data:unknown)=>{
    const path=join(from,file);
    mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,typeof data==="string"?data:pretty(data));
  };
  const get=(file:string)=>readFileSync(join(from,file),"utf8");
  for (const file of [spec,config,"certora/value.sol","src/osm.sol"]) {
    const content=read(root,file.startsWith("src/")?file:"dossiers/osm/"+file);
    set(prior+file,content);
    set(nativeSources+file,content);
  }
  set(nativeSources+".0_Pause.spec.spec",get(prior+spec));
  set("inputs/.certora_verify.json",{type:"spec",primary_contract:"OSM",specfile:spec,
    specfileOrigRelpath:spec,importFilesToOrigRelpaths:{},specfilesToImportDecls:{}});
  const settings=(extra:object)=>{
    const conf={...JSON.parse(get(prior+config)),jar:"/private/session.jar",...extra};
    set("inputs/.certora_metadata.json",{CLI_version:"8.22.0",conf});
    set(nativeSources+"run.conf",conf);
  };
  settings({});
  const build={OSM:{primary_contract:"OSM",contracts:[{name:"OSM",file:"src/osm.sol",lang:"Solidity",
      compilerVersion:"0.5.12",compilerName:"solc",compilerVersionFull:"0.5.12+fixture",bytecode:"6020",
      compilerParameters:{optimizerOn:false,optimizerRuns:null,viaIR:false}}]}};
  set("inputs/.certora_build.json",build);
  set("inputs/cvt_version.json",engine);
  set("Reports/cvt_version.json",engine);
  set("Reports/output.json",read(root,output));
  const dossier=()=>load(root,undefined,"osm").catalog.dossiers[0];
  const capture=()=>certoraProject(root,dossier(),"pause",{from});
  const run=()=>dossier().certora![0];
  return {root,from,out,set,get,settings,build,dossier,capture,run};
}

test("a new project can be inspected, staged and retained without installing the Prover",t=>{
  const {root,from,out,dossier,run}=fixture(t);
  const raw=JSON.parse(read(root,project));
  for (const field of ["inputs","report","inputsHash","reportHash","recorded"]) delete raw.runs[0][field];
  replace(root,project,pretty(raw));
  rmSync(dirname(join(root,output)),{recursive:true});
  assert.equal(run().rules[0].outcome,"missing");
  const plannedInputs = load(root,undefined,"osm").sources;
  for (const own of [spec, config, "certora/value.sol"]) assert.ok(plannedInputs.has("dossiers/osm/"+own));
  assert(!plannedInputs.has(output));
  assert.equal(certoraProject(root,dossier(),"pause").files.length,4);
  certoraProject(root,dossier(),"pause",{out,dryRun:true});
  assert(!existsSync(out));
  certoraProject(root,dossier(),"pause",{out});
  assert.equal(read(out,"src/osm.sol"),read(root,"src/osm.sol"));
  assert.equal(read(out,spec),read(root,"dossiers/osm/"+spec));
  assert(!existsSync(join(out,"certora/runs.json")));
  assert.throws(()=>certoraProject(root,dossier(),"pause",{out}),/new output directory/);
  const invoke=(...args:string[])=>spawnSync(process.execPath,[join(import.meta.dirname,"../bin/dossier"),
    "certora","osm/pause","--root",root,"--from",from,"--json",...args],{env:{...process.env,PATH:""},encoding:"utf8"});
  const preview=invoke("--dry-run");
  assert.equal(preview.status,0,preview.stdout);
  const planned=JSON.parse(preview.stdout);
  assert.equal(planned.outcomes.length,3);
  assert.equal(planned.comparison,undefined);
  assert(!existsSync(join(root,output)));
  assert.equal(read(root,project),pretty(raw));
  const done=invoke();
  assert.equal(done.status,0,done.stdout);
  const recorded=run();
  assert.deepEqual(recorded.changed,[]);
  assert.equal(recorded.build?.compiler,"0.5.12+fixture");
  assert.equal(recorded.rules[2].outcome,"verified");
  assert(!read(root,recorded.inputs).includes("/private/"));
  assert.equal(read(root,output),readFileSync(join(from,"Reports/output.json"),"utf8"));
});

test("a new selection cannot substitute a dossier test contract for the implementation",t=>{
  const {root,dossier}=fixture(t);
  const raw=JSON.parse(read(root,project));
  for (const field of ["inputs","report","inputsHash","reportHash","recorded"]) delete raw.runs[0][field];
  raw.runs[0].source="dossiers/osm/evm/OSM.t.sol";
  replace(root,project,pretty(raw));
  assert.throws(dossier,/implementation outside this dossier/);
});

test("repeated outcomes and a reproducible compilation are independent",t=>{
  const {root,from,build,capture,dossier,set}=fixture(t);
  const first=capture();
  const preview=()=>certoraProject(root,dossier(),"pause",{from,dryRun:true}).comparison;
  const equal={previousRuntimeHash:first.build!.runtimeHash,settingsMatch:true,runtimeMatches:true,reportMatches:true};
  assert.deepEqual(preview(),equal);
  build.OSM.contracts[0].bytecode+="00";
  set("inputs/.certora_build.json",build);
  assert.deepEqual(preview(),{...equal,runtimeMatches:false});
  set("Reports/output.json",{rules:{quotesAfterStop:"FAIL"}});
  assert.deepEqual(preview(),{...equal,runtimeMatches:false,reportMatches:false});
  assert.equal(dossier().certora![0].build?.runtimeHash,first.build!.runtimeHash);
});

test("mismatched, incomplete or expanded verification inputs cannot replace retained evidence",t=>{
  const {root,from,set,get,settings,build,capture}=fixture(t);
  const before=[project,output].map(f=>read(root,f));
  for(const file of [prior+spec,prior+"src/osm.sol",prior+"certora/value.sol",nativeSources+".0_Pause.spec.spec"]) {
    const original=get(file);
    set(file,original+"\n");
    assert.throws(capture,/different bytes|effective CVL/);
    set(file,original);
  }
  set(prior+"references/other.spec","rule nope() {}");
  assert.throws(capture,/Native files differ/);
  rmSync(join(from,prior+"references"),{recursive:true});
  settings({rule:["quotesAfterStop"]});
  assert.throws(capture,/Unexpected field/);
  settings({solc_optimize:200});
  assert.throws(capture,/overrides/);
  settings({});
  build.OSM.contracts[0].compilerVersion="0.5.11";
  set("inputs/.certora_build.json",build);
  assert.throws(capture,/Compiler/);
  build.OSM.contracts[0].compilerVersion="0.5.12";
  set("inputs/.certora_build.json",build);
  set("Reports/cvt_version.json",{...engine,gitLastTag:"9"});
  assert.throws(capture,/version differs/);
  set("Reports/cvt_version.json",engine);
  set("Reports/output.json","truncated");
  assert.throws(capture,/invalid JSON/);
  rmSync(join(from,"Reports/output.json"));
  symlinkSync(join(root,output),join(from,"Reports/output.json"));
  assert.throws(capture,/link/);
  assert.deepEqual([project,output].map(f=>read(root,f)),before);
});

test("a changed premise reopens the CVL uses and leaves the independent model result current",t=>{
  const {root,run,dossier}=fixture(t);
  const before=readCatalog(root,"osm/operations/stop/controls");
  const decl=JSON.parse(read(root,project));
  decl.runs[0].title="Oracle controls";
  replace(root,project,pretty(decl));
  assert.deepEqual(run().changed,[]);
  decl.runs[0].assumptions.push("All callers are readers.");
  replace(root,project,pretty(decl));
  assert.match(run().changed.join(),/selection or its assumptions changed/);
  const d=dossier();
  const b=d.modules.flatMap(m=>m.behaviors).find(b=>b.id==="stop")!;
  assert.equal(passageState(d,b,[],b.propositions!.find(p=>p.id==="quotes")!),"review");
  assert.equal(passageState(d,b,[],b.propositions!.find(p=>p.id==="controls")!),"documented");
  assert.deepEqual(readCatalog(root,"osm/operations/stop/controls"),before);
});

test("partial output leaves omitted declarations open and preserves a named refutation",t=>{
  const {set,capture,run}=fixture(t);
  set("Reports/output.json",{rules:{quotesAfterVoid:{FAIL:["void()"]},stopAuthority:"TIMEOUT"}});
  assert.deepEqual(capture().outcomes?.map(r=>r.outcome),["inconclusive","missing","violated"]);
  assert.deepEqual(run().rules.map(r=>r.outcome),["inconclusive","missing","violated"]);
});
