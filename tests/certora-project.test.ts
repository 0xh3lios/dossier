import { projects } from "../src/records/projects.ts"
import { test } from "node:test"
import assert from "node:assert/strict"
import { checkLinks } from "../src/certoraProject.ts"
import { inspectOutcome } from "../src/certora.ts"
import { fieldSlot } from "../src/slots.ts"
import { pool, edit, judge, state } from "./helpers.ts"
import { rmSync } from "node:fs"
import { bytes, pretty, read, write } from "../src/files.ts"
import { run } from "../src/receipts.ts"
import { Judgments } from "../src/reviews.ts"
import { load } from "../src/workspace.ts"

const inputs = new Map([["X.sol",{path:"X.sol",contents:`
contract Peer {}
contract X {
  uint constant VERSION = 3;
  mapping(address => bool) users;
  uint128 a;
  uint128 b;
  address first;
  function call() public { address other; }
  Peer second;
}`}]])
function links(state:Record<string,string>, version = "0.5.12") {
  const build = new Map([
    ["X",{scene:{state},target:{file:"X.sol",compilerVersion:version,storageLayout:null}}],
    ["A",{scene:{primary_contract_address:"aa"},target:{}}],
    ["B",{scene:{primary_contract_address:"bb"},target:{}}]
  ])
  return checkLinks(build,["first","second"].map((field,i) => ({source:"X",field,destination:i ? "B" : "A",link:"X:"+field})),inputs)
}
test("State variable order distinguishes two links even when both peers occur",() => {
  assert.equal(fieldSlot(inputs,"X.sol","X","first"),2)
  assert.deepEqual(links({2:"aa",3:"bb"})["X:second"],{slot:"3",offset:0})
  assert.throws(() => links({2:"bb",3:"aa"}),/different link/)
  assert.throws(() => links({2:"aa",3:"bb",4:"aa"}),/Unexpected link/)
  assert.throws(() => links({2:"aa",3:"bb"},"0.5.13"),/No storage layout/)
  // A parent without variables moves nothing. Two interfaces of one name are both addresses.
  const parent = "contract Note {event Told(); uint constant ONE = 1;} contract X is Note {mapping(uint=>uint) m; Peer a;} contract Peer {}"
  assert.equal(fieldSlot(new Map([["X.sol",{contents:parent}],["Y.sol",{contents:"contract Peer {}"}]]),"X.sol","X","a"),1)
  // The variables of one parent come first. Two such parents or a name used twice stay open.
  assert.equal(fieldSlot(new Map([["X.sol",{contents:parent.replace("event Told();","uint own;")}]]),"X.sol","X","a"),2)
  assert.equal(fieldSlot(new Map([["X.sol",{contents:"contract X is Y {}"}],["Y.sol",{contents:"contract Y {uint m; address a;}"}]]),"X.sol","X","a"),1)
  for (const contents of ["contract X is Base {address a;}","contract X is Y, Z {address a;} contract Y {uint y;} contract Z {uint z;}","contract X is Y {address a;} contract Y {address a;}","contract X {bool b; address a;}","contract X {S s; address a;}"])
    assert.throws(() => fieldSlot(new Map([["X.sol",{contents}]]),"X.sol","X","a"),/storage slot/)
})
test("A project needs every selected method and both invariant branches",() => {
  const rule = {name:"x",kind:"invariant" as const,title:"All calls",lines:"L1",methods:["a()","b()"]}
  const native = (names:string[]) => ({
    "Induction base: After the constructor":"SUCCESS",
    "Induction step: after external (non-view) methods":{"Using general requirements":{SUCCESS:names}}})
  assert.equal(inspectOutcome(native(rule.methods),rule).outcome,"verified")
  for (const names of [["a()"],["a()","b()","b()"],["a()","c()"]])
    assert.equal(inspectOutcome(native(names),rule).outcome,"inconclusive")
  assert.equal(inspectOutcome("SUCCESS",rule).outcome,"inconclusive")
})
test("Invariants may be proven together, but nothing else may rest on itself",() => {
  const project = (kind:string) => ({projects:[{id:"list",title:"The list keeps its order",provenance:"Synthetic project.",version:"8.22.0",
    compiler:"Solidity 0.5.12",source:"X.sol",spec:"X.spec",config:"run.json",assumptions:[],limits:[],sanity:["basic"],
    rules:[{name:"entry",kind:"invariant",lines:"L1",title:"Entry",methods:["a()"],requires:["place"]},
      {name:"place",kind,lines:"L2",title:"Place",...kind === "invariant" && {methods:["a()"]},requires:["entry"]}]}]})
  assert.equal(projects(project("invariant"),"projects.json").projects.length,1)
  assert.throws(() => projects(project("rule"),"projects.json"),/Only invariants may rest on each other/)
  const absent = project("invariant")
  absent.projects[0].rules[1].requires = ["order"]
  assert.throws(() => projects(absent,"projects.json"),/instead of order/)
})
test("One native build supplies every declaration and sanity result",t => {
  const root = pool(t), dir = "dossiers/pool/", scene = "native/inputs/.certora_sources/"
  const config = {files:["X.sol"],verify:"X:certora/X.spec",solc:"solc-0.5.12",rule_sanity:"basic",multi_assert_check:true}
  const p = {id:"pool",title:"The call succeeds",provenance:"Synthetic project.",version:"8.22.0",
    compiler:"Solidity 0.5.12",source:"X.sol",spec:dir+"certora/X.spec",config:dir+"certora/run.json",
    assumptions:[],limits:[],rules:[{name:"pay",kind:"rule",lines:"L1",title:"Payment succeeds"}],sanity:["basic"]}
  write(root,dir+"certora/projects.json",pretty({projects:[p]}))
  for (const [file,text] of [["X.sol","contract X {}"],["certora/X.spec","rule pay() { assert true; }"],["certora/run.json",pretty(config)]]) {
    write(root,file.startsWith("certora/") ? dir+file : file,text)
    write(root,scene+file,text)
  }
  write(root,scene+".0_X.spec.spec",read(root,p.spec))
  const home = "/home/someone", ran = home+"/work/run", conf = {...config,jar:home+"/tools/local.jar",solc:home+"/tools/solc-0.5.12"}
  const version = {gitLastTag:p.version,certoraVersionString:"Fixture"}
  for (const [file,value] of Object.entries({
    "inputs/.certora_metadata.json":{CLI_version:p.version,conf,conf_path:ran+"/certora/run.json",cwd_relative:ran,
      raw_args:[home+"/bin/certoraRun","certora/run.json","--jar",conf.jar]},
    "inputs/.certora_sources/run.conf":conf,"inputs/cvt_version.json":version,"Reports/cvt_version.json":version,
    "inputs/.certora_verify.json":{type:"spec",primary_contract:"X",specfile:"certora/X.spec",specfileOrigRelpath:"certora/X.spec",importFilesToOrigRelpaths:{},specfilesToImportDecls:{}},
    "inputs/.certora_build.json":{X:{primary_contract:"X",origSourceDir:".",contracts:[{name:"X",file:ran+"/X.sol",original_file:"X.sol",lang:"Solidity",
      compilerVersion:"0.5.12",compilerName:"solc",compilerVersionFull:"0.5.12+fixture",bytecode:"6020",
      compilerParameters:{optimizerOn:false,optimizerRuns:null,viaIR:false},
      storageLayout:{storage:[{contract:ran+"/.certora_internal/certora/X.spec:X"}]}}]}},
    "Reports/output.json":{rules:{pay:"SUCCESS"}}
  })) write(root,"native/"+file,pretty(value))
  const attempt = () => run(load(root),"pool/project/pool",{from:"native",save:true})
  const result = attempt()
  assert.equal(result.record.outcome,"finished",result.record.note)
  assert.equal(new Judgments(load(root)).get("pool/rule/pool/pay").is,"stands")
  // The saved build no longer names the folders of whoever ran it.
  const saved = result.record.outputs.map(o => read(root,o.path)).join("\n")
  assert.doesNotMatch(saved,/someone/)
  for (const kept of ["certoraRun","local.jar","certora/run.json","certora/X.spec:X"].map(s => '"'+s+'"')) assert.ok(saved.includes(kept),kept)
  // A copy for readers can leave a large build file out and keep its hash.
  const big = result.record.outputs.find(o => o.path.endsWith(".certora_build.json"))!, kept = read(root,big.path)
  const standing = () => new Judgments(load(root)).get("pool/rule/pool/pay").is
  rmSync(root+"/"+big.path)
  assert.equal(standing(),"open")
  write(root,"left-out.json",JSON.stringify({[big.path]:{hash:big.hash,size:kept.length}}))
  assert.equal(standing(),"stands")
  rmSync(root+"/left-out.json")
  write(root,big.path,kept)
  // A file that another dossier supplies stands beside the specification.
  const shared = "dossiers/controls/certora/Peer.sol"
  write(root,shared,"contract Peer {}")
  edit(root,dir+"certora/projects.json",s => s.projects[0].dependencies = [shared])
  assert.equal(attempt().record.outcome,"failed")
  write(root,scene+"certora/Peer.sol","contract Peer {}")
  assert.equal(attempt().record.outcome,"finished")
  const claim = "pool/claims/payment/claims/calls"
  edit(root,dir+"behaviors/claims.json",s => s.behaviors[0].claims[2].evidence =
    [{from:"rule/pool/pay",role:"supports",shows:"Payment succeeds."}])
  judge(root,claim)
  edit(root,dir+"certora/projects.json",s => s.projects[0].title = "The project has a new title")
  attempt()
  assert.equal(state(root,claim).is,"read")
  edit(root,dir+"certora/projects.json",s => s.projects[0].limits.push("A single call."))
  attempt()
  assert.equal(state(root,claim).is,"stands")
  const checkout = "vendor/X.sol", id = "pool/project/pool"
  write(root,checkout,read(root,"X.sol"))
  edit(root,"dossiers/sources.json",s => s.sources.x = {repository:"Example",commit:"b".repeat(40),
    checkout:"vendor",files:{"X.sol":bytes(read(root,checkout))}})
  edit(root,dir+"certora/projects.json",s => s.projects[0].source = "@x/X.sol")
  assert.equal(attempt().record.outcome,"finished")
  // A pinned library stands in the folder where the imports expect it.
  write(root,"vendor/contracts/Math.sol","library Math {}")
  write(root,scene+"lib/x/Math.sol","library Math {}")
  edit(root,"dossiers/sources.json",s => s.sources.x.files["contracts/Math.sol"] = bytes("library Math {}"))
  edit(root,dir+"certora/projects.json",s => s.projects[0].dependencies.push("@x/contracts/Math.sol"))
  assert.match(attempt().record.note,/does not list lib\/x\/Math.sol/)
  edit(root,dir+"certora/projects.json",s => s.projects[0].places = {"@x/contracts":"lib/x"})
  assert.equal(attempt().record.outcome,"finished")
  judge(root,id)
  rmSync(root+"/"+checkout)
  assert.equal(state(root,id).is,"read")
  assert.equal(run(load(root),id,{from:"native"}).record.outcome,"unavailable")
  write(root,checkout,read(root,"X.sol"))
  edit(root,"native/Reports/output.json",r => delete r.rules.pay)
  assert.equal(attempt().record.rules?.[0].result,"missing")
  assert.equal(new Judgments(load(root)).get("pool/rule/pool/pay").is,"open")
  edit(root,"native/inputs/.certora_build.json",r => r.X.contracts[0].compilerVersion="0.8.1")
  assert.equal(attempt().record.outcome,"failed")
})
