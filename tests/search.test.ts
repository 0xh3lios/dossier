import test from "node:test"
import assert from "node:assert/strict"
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { pool,edit } from "./helpers.ts"
import { load } from "../src/workspace.ts"
import { Judgments } from "../src/reviews.ts"
import { run } from "../src/receipts.ts"
import { read,replace } from "../src/files.ts"
import type { Target } from "../src/records/searches.ts"

test("The goal is excluded without funding and reached after three steps with funding",t => {
  const root = pool(t)
  const a = run(load(root),"pool/search/short",{save:true})
  assert.equal(a.record.outcome,"finished",a.record.note)
  assert.match(a.record.note,/never reached in 3 states/)
  const b = run(load(root),"pool/search/funded",{save:true})
  assert.match(b.record.note,/reached in 3 steps/)
  const trace = b.record.targets![0].paths[0].trace
  assert.equal(JSON.parse(read(root,trace.path)).length,4)
  const current = () => new Judgments(load(root)).get(b.record.subject)
  assert.equal(current().is,"stands",current().reasons.join())
  edit(root,"dossiers/pool/searches.json",s => s.searches[1].replays.push({
    path:trace.hash,run:"pool/run/exercise",test:"funded",calls:["release","contribute","pay"],outcome:"All paid."
  }))
  assert.equal(current().is,"stands")
  replace(root,trace.path,"[]")
  assert.equal(current().is,"open")
})
test("A bound on exploration never proves absence",t => {
  const root = pool(t)
  edit(root,"dossiers/pool/searches.json",s => s.searches[0].maximum_states = 1)
  const a = run(load(root),"pool/search/short")
  assert.notEqual(a.record.outcome,"finished")
  assert.doesNotMatch(a.record.note,/never reached/)
})

const loss:Target = {id:"lost",predicate:"Buffer::preserved",value:false,expect:"never",event:"The vault can no longer repay."}
const paid:Target = {id:"paid",predicate:"Buffer::settled",value:true,expect:"possible",event:"The vault repays."}
const repaymentSearch = "allocator/search/possible", searches = "dossiers/allocator/searches.json"
function repayment(t:test.TestContext,model:string,looks_for = [loss]) {
  mkdirSync(".scratch",{recursive:true})
  const root = mkdtempSync(".scratch/repayment-")
  t.after(() => rmSync(root,{recursive:true,force:true}))
  cpSync("tests/fixtures/allocator",root,{recursive:true})
  edit(root,searches,s => Object.assign(s.searches[1],{model,looks_for}))
  return root
}

test("The path to a dead end stops when the other spender takes the only contribution",t => {
  const root = repayment(t,"shared")
  const {record} = run(load(root),repaymentSearch,{save:true})
  assert.equal(record.outcome,"finished",record.note)
  assert.equal(record.note,loss.event+" The harm was reached in 3 steps.")
  const [target] = record.targets!
  assert.ok(target.complete && target.reached)
  const path = JSON.parse(read(root,target.paths[0].trace.path))
  assert.deepEqual(path.map((row:any) => row.action),[null,"Buffer::request","Buffer::contribute","Buffer::other_use"])
  assert.equal(path.at(-1).state.spent,true)
  assert.equal(new Judgments(load(root)).get(repaymentSearch).is,"stands")
})

test("Reserving the contribution leaves a way to repay from every state",t => {
  const root = repayment(t,"reserved",[{...loss,predicate:"Buffer::settled"}])
  const {record} = run(load(root),repaymentSearch)
  assert.equal(record.outcome,"finished",record.note)
  assert.equal(record.note,loss.event+" The harm was never reached in 4 states.")
  assert.deepEqual(record.targets,[{id:"lost",states:4,complete:true,reached:false,paths:[]}])
})

test("A goal and a dead end for the same state predicate keep separate paths",t => {
  const root = repayment(t,"shared",[paid,{...loss,predicate:paid.predicate,expect:"possible"}])
  replace(root,"repayment.spock",read(root,"repayment.spock").replace("[Buffer::preserved]","[Buffer::possible, Buffer::preserved]"))
  const {record} = run(load(root),repaymentSearch,{save:true})
  assert.equal(record.outcome,"finished",record.note)
  assert.equal(record.note,paid.event+" The goal was reached in 3 steps. "+loss.event+" The harm was reached in 3 steps.")
  assert.deepEqual(record.targets!.map(target => JSON.parse(read(root,target.paths[0].trace.path)).at(-1).action),
    ["Buffer::wipe","Buffer::other_use"])
})

test("Only the first failed property is decided when Spock leaves the other unchecked",t => {
  const root = repayment(t,"alone",[paid,loss])
  const spec = read(root,"repayment.spock")
  for (const goalFirst of [true,false]) {
    const properties = goalFirst ? "Buffer::possible, Buffer::preserved" : "Buffer::preserved, Buffer::possible"
    replace(root,"repayment.spock",spec.replace("[Buffer::possible]","["+properties+"]"))
    const {record} = run(load(root),repaymentSearch)
    assert.equal(record.outcome,"unfinished",record.note)
    const [goal,harm] = record.targets!
    assert.equal(goal.complete,goalFirst)
    assert.equal(goal.reached,false)
    assert.equal(harm.complete,!goalFirst)
    assert.equal(harm.reached,!goalFirst)
    if (!goalFirst) assert.equal(harm.paths[0].steps,0)
  }
})

test("A later failed goal leaves an earlier check of every state complete",t => {
  const spent = {...paid,id:"spent",predicate:"Buffer::possible",event:"The other spender takes the funds."}
  const root = repayment(t,"reserved",[loss,spent])
  replace(root,"repayment.spock",read(root,"repayment.spock")
    .replace("possibly(Buffer::settled)","possibly(fn(s: Buffer) { s.spent })")
    .replace("[Buffer::preserved]","[Buffer::preserved, Buffer::possible]"))
  const {record} = run(load(root),repaymentSearch)
  assert.equal(record.outcome,"finished",record.note)
  assert.ok(record.targets!.every(target => target.complete && !target.reached))
})

test("A dead end needs one state predicate and no step bound on either operator",t => {
  const root = repayment(t,"shared")
  const spec = read(root,"repayment.spock")
  for (const formula of ["always(inevitably(Buffer::settled))","always(possibly(Buffer::settled || Buffer::settled))",
    "within(2) { always(possibly(Buffer::settled)) }","always(within(2) { possibly(Buffer::settled) })"]) {
    replace(root,"repayment.spock",spec.replace("always(possibly(Buffer::settled))",formula))
    const {record} = run(load(root),repaymentSearch)
    assert.equal(record.outcome,"failed",formula)
    assert.match(record.note,/invariant.*step property.*always\(possibly\(state\)\).*true.*possibly\(state\)/)
  }
})

test("A state cap leaves the search for a dead end unfinished",t => {
  const root = repayment(t,"reserved")
  edit(root,searches,s => s.searches[1].maximum_states = 2)
  const {record} = run(load(root),repaymentSearch)
  assert.equal(record.outcome,"unfinished",record.note)
  assert.equal(record.note,loss.event+" The search did not finish.")
  assert.equal(record.targets![0].complete,false)
  assert.equal(record.targets![0].reached,false)
})

test("Polarity and reachable calls come from the selected native model",t => {
  const root = pool(t)
  edit(root,"dossiers/pool/searches.json",s => s.searches[0].looks_for[0].value = false)
  assert.match(run(load(root),"pool/search/short").record.note,/polarity/)
  // The step around an action also describes the action inside it.
  edit(root,"dossiers/pool/searches.json",s => s.searches[1].steps[2].action = "Pool::once")
  assert.equal(run(load(root),"pool/search/funded").record.outcome,"finished")
  edit(root,"dossiers/pool/searches.json",s => s.searches[1].steps.pop())
  assert.match(run(load(root),"pool/search/funded").record.note,/contribute/)
})

test("A condition on a step counts as a target and a broken one shows the shortest path",t => {
  const root = pool(t), spec = "dossiers/pool/spock/pool.spock"
  replace(root,spec,read(root,spec).replace("    fn settled(self) -> Bool {",
    "    fn only_down(self,next: Pool) -> Bool { next.due <= self.due }\n    fn never_free(self,next: Pool) -> Bool { next.free <= self.free }\n\n    fn settled(self) -> Bool {")
    .replace("    properties = [Pool::payable];","    properties = [Pool::payable];\n    step_properties = [Pool::only_down];"))
  edit(root,"dossiers/pool/searches.json",s => s.searches[0].looks_for.push({id:"debt",predicate:"Pool::only_down",value:false,expect:"never",event:"A step raises the debt."}))
  const a = run(load(root),"pool/search/short").record
  assert.match(a.note,/A step raises the debt\. The harm was never reached in 3 states/)
  replace(root,spec,read(root,spec).replaceAll("[Pool::only_down]","[Pool::never_free]"))
  edit(root,"dossiers/pool/searches.json",s => Object.assign(s.searches[0].looks_for[1],{predicate:"Pool::never_free",event:"A step frees money."}))
  const b = run(load(root),"pool/search/short").record
  assert.match(b.note,/A step frees money\. The harm was reached in 1 step/)
})

test("Two searches in a row leave only the shortest reached path and replace it on failure",async t => {
  const root = pool(t), id = "pool/search/funded"
  const {globSync,statSync} = await import("node:fs")
  const {shortest} = await import("../src/search.ts")
  const a = {action:null,state:{}}, b = {action:"pay",state:{}}
  assert.deepEqual(shortest([[a,b,b],[a,b],[a,b,b,b]]),[[a,b]])
  const path = "dossiers/pool/receipts/data/"
  const files = () => globSync(path+"**/*",{cwd:root}).filter(p => statSync(root+"/"+p).isFile())
  const save = (s:string) => run(load(root),s,{save:true})
  assert.equal(save("pool/search/short").record.outputs.length,0)
  const result = save(id)
  assert.equal(result.record.targets![0].paths.length,1)
  assert.deepEqual(files(),[path+"search-funded/settled.json"])
  assert.equal(save(id).file,result.file)
  assert.deepEqual(files(),[path+"search-funded/settled.json"])
  edit(root,"dossiers/pool/searches.json",s => s.searches[1].steps.pop())
  assert.equal(save(id).record.outcome,"failed")
  assert.deepEqual(files(),[])
})
