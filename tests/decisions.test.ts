import test from "node:test"
import assert from "node:assert/strict"
import { pool,edit,judge,state } from "./helpers.ts"
import { load } from "../src/workspace.ts"
import { run } from "../src/receipts.ts"
import { Judgments } from "../src/reviews.ts"
import { sign } from "../src/sign.ts"
import { pretty,read,replace,write } from "../src/files.ts"
import { Answers } from "../src/answers.ts"
import { ask } from "../src/ask.ts"

const exercise = "pool/run/exercise", balance = "pool/calculation/balance"
const claim = "pool/claims/payment/claims/calls", full = "pool/claims/payment/claims/full"
const property = "properties/withdrawal-capacity", argument = property+"/arguments/shortfall"
const args = "dossiers/pool/arguments.json", section = "dossiers/pool/behaviors/claims.json"
const searches = "dossiers/pool/searches.json"
const setup = (root:string) => {
  run(load(root),exercise,{save:true})
  edit(root,args,s => s.arguments[0].evidence = [claim])
}
test("A claim needs all support and assumptions but no signature or illustration",t => {
  const root = pool(t)
  setup(root)
  assert.equal(state(root,claim).is,"stands")
  for (const role of ["supports","assumes","illustrates","challenges"]) {
    edit(root,section,s => s.behaviors[0].claims[2].evidence[1] = {from:"calculation/balance",role,shows:"One unit."})
    assert.equal(state(root,claim).is,["supports","assumes"].includes(role) ? "open" : "stands")
  }
  run(load(root),balance,{save:true})
  edit(root,section,s => s.behaviors[0].claims[2].evidence = [])
  edit(root,section,s => s.behaviors[0].claims[2].gap = "No test.")
  assert.deepEqual(state(root,claim).reasons,["No test."])
})

test("An objection survives edits and reruns until a new reason answers it",t => {
  const root = pool(t)
  setup(root)
  const because = "The test misses a second caller."
  judge(root,exercise,{object:"yes",because})
  edit(root,"dossiers/pool/evidence.json",s => s.evidence[1].limits.push("One caller."))
  run(load(root),exercise,{save:true})
  assert.equal(state(root,claim).is,"open")
  assert.throws(() => judge(root,exercise,{because}),/Answer the objection/)
  judge(root,exercise,{because:"The limit now names the single caller."})
  assert.equal(state(root,claim).is,"stands")
  judge(root,claim,{object:"yes",because})
  assert.equal(state(root,claim).is,"open")
  const input = {as:"reader"}
  const preview = sign(load(root),[claim],input)
  assert.match(preview.blockers.join(),/Answer the objection/)
  assert.throws(() => sign(load(root),[claim],{...input,seen:preview.seen}),/Answer the objection/)
  judge(root,claim,{because:"The statement now covers only this caller."})
  assert.equal(state(root,claim).is,"read")
})

test("Only an accepted argument for the whole property decides it",t => {
  const root = pool(t)
  setup(root)
  assert.equal(state(root,property).is,"open")
  assert.throws(() => judge(root,property),/property/)
  edit(root,args,s => s.arguments[0].role = "qualifies")
  judge(root,argument)
  assert.equal(state(root,property).is,"open")
  edit(root,args,s => {delete s.arguments[0].result; delete s.arguments[0].scenario})
  judge(root,argument)
  assert.equal(state(root,property).is,"open")
  edit(root,args,s => s.arguments[0].role = "supports")
  assert.match(load(root).mistakes[0].reasons.join(),/required/)
  edit(root,args,s => Object.assign(s.arguments[0],{result:"holds",scenario:{
    title:"Payment",outcome:"blocked",steps:["The saver calls."],result:"No loss."}}))
  assert.equal(state(root,property).is,"open")
  judge(root,argument,{as:"author"})
  assert.equal(state(root,argument).is,"stands")
  assert.equal(state(root,property).is,"holds")
  edit(root,args,s => s.arguments.push({...s.arguments[0],id:"other",role:"challenges",result:"violated"}))
  const other = property+"/arguments/other"
  assert.equal(state(root,property).is,"open")
  judge(root,argument,{because:other+" assumes an outside gift."})
  assert.equal(state(root,property).is,"holds")
  judge(root,other)
  assert.equal(state(root,property).is,"violated")
  edit(root,"dossiers/assumptions/no-gift.json",s => s.statement = "A gift may arrive.")
  assert.equal(state(root,property).is,"open")
  judge(root,other)
  edit(root,"dossiers/properties/withdrawal-capacity.json",s => s.scope += " Include gifts.")
  assert.equal(state(root,property).is,"open")
})

function model(root:string,id:string) {
  setup(root)
  edit(root,section,s => s.behaviors[0].claims[0].evidence = [{from:"search/"+id,role:"supports",shows:"The model alone."}])
  const subject = "pool/search/"+id
  const attempt = run(load(root),subject,{save:true})
  write(root,"attack.json",pretty({prior:"Read only the question.",runs:[exercise],found:"Refusal leaves balances unchanged."}))
  const opts = {attacked:"yes",input:"attack.json"}
  const attack = () => sign(load(root),[subject],{...opts,seen:sign(load(root),[subject],opts).seen})
  return {subject,attempt,attack}
}
test("A search alone needs an independent test, even with no reached target",t => {
  const root = pool(t)
  const {subject,attack} = model(root,"short")
  assert.deepEqual(state(root,full).reasons,["Rests on a model alone"])
  attack()
  assert.equal(state(root,full).is,"stands")
  edit(root,searches,s => s.searches[0].bounds += " One saver.")
  run(load(root),subject,{save:true})
  assert.equal(state(root,full).is,"open")
  attack()
  replace(root,"exercise.mjs",read(root,"exercise.mjs")+"\n")
  assert.equal(state(root,full).is,"open")
})
test("An accepted argument ties a model's answer to a contract test",t => {
  const root = pool(t), {subject} = model(root,"short")
  assert.deepEqual(state(root,full).reasons,["Rests on a model alone"])
  const argue = (evidence:string[]) => edit(root,args,s => {
    s.arguments = [...s.arguments.filter((a:any) => a.id !== "tie"),{id:"tie",conclusion:full,role:"supports",evidence,assumptions:[],
      reasoning:"The test takes the same step with the contract.",limit:"One saver."}]})
  argue([subject,exercise])
  assert.equal(state(root,full).is,"open")
  judge(root,full+"/arguments/tie")
  assert.equal(state(root,full).is,"stands")
  argue([subject])
  judge(root,full+"/arguments/tie")
  assert.deepEqual(state(root,full).reasons,["Rests on a model alone"])
})
test("An attack survives adding a replay but only a matching path carries the claim",t => {
  const root = pool(t), {subject,attempt,attack} = model(root,"funded")
  attack()
  assert.equal(state(root,full).is,"open")
  const trace = attempt.record.targets![0].paths[0].trace
  const path = JSON.parse(read(root,trace.path))
  const calls = path.slice(1).map((step:any) => "Saver "+step.action.replace("::","."))
  const replay = {path:trace.hash,run:exercise,test:"funded",calls,outcome:"Paid."}
  edit(root,searches,s => s.searches[1].replays = [replay])
  assert.equal(state(root,full).is,"open")
  const output = {...replay,start:path[0].state}
  replace(root,"exercise.mjs","console.log("+JSON.stringify(JSON.stringify(output))+")")
  replace(root,"exercise.json",JSON.stringify(output)+"\n")
  run(load(root),exercise,{save:true})
  assert.equal(state(root,full).is,"stands")
  const answer = new Answers(load(root)).read(subject)
  assert.equal(answer.search!.paths[0].matched,true)
  assert.equal(answer.search!.attacked?.current,true)
  edit(root,searches,s => s.searches[1].replays[0].calls.reverse())
  assert.equal(new Judgments(load(root)).get(full).is,"open")
})

test("The claim review tracks the cited search description, not its replay or initializer",t => {
  const root = pool(t)
  setup(root)
  judge(root,claim)
  const change = (key:string) => edit(root,searches,s => s.searches[1].start[key] += " changed")
  edit(root,searches,s => s.searches[1].start.init = "Pool::other")
  assert.equal(state(root,claim).is,"read")
  change("description")
  assert.equal(state(root,claim).is,"stands")
})

test("A claim edit can leave the words used by its argument intact",t => {
  const root = pool(t)
  setup(root)
  judge(root,claim)
  judge(root,argument)
  edit(root,section,s => s.behaviors[0].claims[2].consequence = "The saver can try again.")
  assert.equal(state(root,claim).is,"stands")
  assert.equal(state(root,argument).is,"read")
  edit(root,section,s => s.behaviors[0].claims[2].when = "Only on Monday.")
  assert.equal(state(root,argument).is,"open")
})

test("An argument uses the exact reading file and the statement of each shared assumption",t => {
  const root = pool(t)
  setup(root)
  edit(root,args,s => s.arguments[0].assumptions.push({id:"basis",kind:"measurement",statement:"Measured.",source:"readings/today"}))
  judge(root,argument)
  edit(root,"dossiers/assumptions/no-gift.json",s => s.title = "The saver acts alone")
  assert.equal(state(root,argument).is,"read")
  const file = "dossiers/readings/today.json"
  replace(root,file,read(root,file)+"\n")
  assert.equal(state(root,argument).is,"open")
})

test("A measurement keeps what a requirement found, and another count needs another look",async t => {
  const root = pool(t)
  setup(root)
  edit(root,args,s => s.arguments[0].assumptions.push({id:"signers",kind:"measurement",statement:"One of the pools lacks a second signer.",source:"requirements/two-keys"}))
  assert.match(state(root,argument).reasons.join(" "),/Ask setup for a reading of requirements\/two-keys/)
  await ask(load(root),["setup","readings/one-key"],{save:"true"})
  judge(root,argument)
  // The requirement fails, and that is what the argument reports. A provider would have to hold.
  assert.match(state(root,"requirements/two-keys").reasons.join(" "),/The requirement fails/)
  assert.equal(state(root,argument).is,"read")
  const file = "dossiers/receipts/requirement-two-keys@one-key.json"
  edit(root,file,s => { s.setup.cases.push({...s.setup.cases[0],key:{...s.setup.cases[0].key,item:"controls/Pool.other"}}) })
  assert.notEqual(state(root,argument).is,"read")
  edit(root,args,s => s.arguments[0].assumptions.at(-1).kind = "provider")
  assert.match(state(root,argument).reasons.join(" "),/The requirement fails/)
})

test("An objection against the argument cannot be cleared by changing the reasoning",t => {
  const root = pool(t)
  setup(root)
  judge(root,argument)
  judge(root,argument,{object:"yes",because:"A blocked path is missing."})
  edit(root,args,s => s.arguments[0].reasoning += " The path is blocked.")
  assert.equal(state(root,property).is,"open")
  assert.match(state(root,argument).reasons.join(),/blocked path/)
  judge(root,argument,{because:"The last step addresses the blocked path."})
  assert.equal(state(root,property).is,"violated")
})
