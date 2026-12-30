import test from "node:test"
import assert from "node:assert/strict"
import { authority, catalog, diff, signers } from "../src/authority.ts"
import type { Answer, Authority } from "../src/authority.ts"
import { compare, fromAnswers, loadReading, parts, questions, readRecord } from "../src/readings.ts"
import type { Holding, Reading } from "../src/records/reading.ts"
import { loadRequirements, setup } from "../src/requirements.ts"
import type { CaseKey } from "../src/records/receipt.ts"
import type { Question, State } from "../src/requirements.ts"

const at = "src/pool.sol#L1"
const contract = (id: string) => ({id,title:id,source:at})
const change = (by: string,method = "set") => ({by:[by],at,with:method,effect:"Change it."})
const right = (id: string): Authority["rights"][number] =>
  ({id,title:id,asked:at,allows:"Sets a limit.",read:"allowed({who}) = 1",given:[],taken:[]})
const setting = (id: string,by: string): Authority["settings"][number] =>
  ({id,title:id,kind:"limit",read:"limit()",meaning:"Units.",if_wrong:"Payouts stop.",set:[change(by)],used_by:[]})
const act = (id: string,by: string) => ({id,title:id,by:[by],at})
const key = {kind:"key" as const}
const safe = (needs: number,...owners: string[]) => ({kind:"safe" as const,needs,owners,modules:[] as string[]})
const h = (who = "n:j",right = "Dial.user",on = "n:d",per?: string): Holding =>
  ({on,who,right:"room/" + right,...per && {per}})
const all = ({who,...s}: Holding) => ({...s,how:"Read every slot."})
const user = "room/authority/Dial.user", limit = "room/authority/Dial.limit"
const unique = <T,>(xs: T[]) => [...new Set(xs)]
// Who decides, how many people that takes and how fast.
const told = (a: Answer) => a.rows.map(r => [r.who,r.people,r.when].join(", "))
function room(): Authority {
  return {contracts:[contract("Dial")],rights:[right("Dial.user")],settings:[setting("Dial.limit","Dial.user")],acts:[]}
}
function today(): Reading {
  return {id:"today",kind:"observed",networks:{n:{block:1,hash:"0x" + "1".repeat(64),time:"2026-02-01T00:00:00Z"}},
    files:["answers.json"],contracts:{"n:d":"room/Dial"},holders:[h()],no:[],complete:[all(h())],
    values:[],accounts:{"n:j":key,"n:k":key}}
}
function ready(d: Authority,r: Reading) {
  const index = catalog({room:d})
  return authority(index,loadReading(index,r))
}
function sort(r: Reading) {
  for (const rows of [r.holders,r.no,r.complete,r.values]) rows.sort((a,b) => compare(parts(a),parts(b)))
  return r
}

test("a circle of administrators ends, and whoever is outside a right first lets itself in",() => {
  const d = room(), r = today()
  d.rights.push(right("Dial.admin"))
  d.rights[0].given = [change("Dial.admin")]
  d.rights[1].given = [change("Dial.user")]
  r.holders = [h("n:k","Dial.admin")]
  r.complete = [all(r.holders[0]),all(h())]
  const q = ready(d,r), a = q.who(limit)
  assert.deepEqual(told(a),["K, one, at once"])
  assert.equal(a.rows[0].first,true)
  assert.match(a.short,/K can change it, but first has to let itself in/)
  assert.equal(q.people(user).short,"Nobody can do it now.")
})

test("a right that the reading gives to everybody needs no account",() => {
  const r = today()
  r.holders = [h("n:anybody"),h()]
  r.accounts["n:anybody"] = {kind:"outside"}
  const a = ready(room(),r).who(limit)
  assert.deepEqual(told(a),["Anybody, one, at once","J, one, at once"])
  assert.match(a.short,/^Anybody or J can/)
  assert.match(ready(room(),r).people(user).short,/One person is enough|[Aa]nybody/)
})

test("a halt stops an account as well as a removal, and a restart does not",() => {
  const d = room(), r = today()
  const flag = (to?: number,...by: string[]) => ({by,at,with:to === undefined ? "file" : to ? "halt" : "restart",effect:to ? "Halts the dial." : "Restarts the dial.",...to !== undefined && {to}})
  d.contracts.push(contract("Mom"))
  d.rights.push(right("Dial.halter"),right("Dial.starter"),right("Mom.owner"))
  d.settings = [{...setting("Dial.halted","Dial.halter"),kind:"stop",title:"Halt of the dial",read:"halted()",set:[flag(undefined,"Dial.halter"),flag(0,"Dial.starter")]}]
  d.acts = [{...act("Dial.turn","Dial.user"),while:["not Dial.halted"]},
    {...act("Mom.halt","Mom.owner"),sets:[{setting:"Dial.halted",with:"file",effect:"Halts the dial.",to:1}]}]
  Object.assign(r.contracts,{"n:m":"room/Mom"})
  Object.assign(r.accounts,{"n:m":{kind:"contract"},"n:o":key,"n:s":key})
  r.holders = [h(),h("n:m","Dial.halter"),h("n:s","Dial.starter"),h("n:o","Mom.owner","n:m")]
  r.complete = r.holders.map(all)
  r.values = [{setting:"room/Dial.halted",on:"n:d",value:"0"}]
  const stop = (change: (d: Authority,r: Reading) => void = () => {}) => {
    const x = structuredClone(d), y = structuredClone(r)
    change(x,y)
    return ready(x,sort(y)).stop("n:j")
  }
  const plain = stop()
  assert.deepEqual(plain.rows.map(x => [x.who,x.what,x.when]),[["O",["everything"],"at once"]])
  assert.equal(plain.short,"A stop leaves nothing open. It takes O, at once.")
  assert.deepEqual(plain.lines,["“Halt of the dial” only pauses this. The right itself stays."])
  // During the halt the holder still has the right, and the answer says that it opens nothing.
  const halted = structuredClone(r)
  halted.values[0].value = "1"
  assert.deepEqual(ready(d,sort(halted)).who(user).lines,["It opens nothing at this block. Halt of the dial: 1."])
  assert.deepEqual(ready(d,sort(structuredClone(r))).who(user).lines,[])
  assert.match(ready(d,sort(halted)).what("n:j").short,/^J can do nothing at this block\. Halt of the dial: 1\. Once this has changed, J can .+ at once\.$/)
  // A contract that holds a right can use it only through its own functions.
  assert.match(ready(d,sort(structuredClone(r))).what("n:m").short,/^M\w* holds the right to .+\. It can use it only as its own code allows\.$/)
  // Each state names those who act now, and then those who act once it has changed.
  const both = structuredClone(d), [halts,restarts] = both.settings[0].set
  both.acts[1].while = halts.while = ["not Dial.halted"]
  restarts.while = ["Dial.halted"]
  const [on,off] = [r,halted].map(x => ready(both,sort(structuredClone(x))).who("room/authority/Dial.halted").short)
  assert.match(on,/^Only O can halt the dial at once\. Once this has changed, S can restart the dial at once\.$/)
  assert.match(off,/^Only S can restart the dial at once\. Once this has changed, O can halt the dial at once\.$/)
  // A level throws a switch only for the calls that it reaches. The largest number can throw one as well.
  const reach = (value: string,to: number | "top",limit: string) => stop((x,y) => {
    x.acts[0].while = ["not Dial.halted >= "+limit]
    x.acts[1].sets![0].to = to
    y.values[0].value = value
  }).short
  for (const [to,limit] of [[2,"2"],[3,"2"],["top","top"],["top","3"]] as const) assert.match(reach("1",to,limit),/It takes O, at once/)
  for (const [to,limit] of [[1,"2"],[3,"top"]] as const) assert.doesNotMatch(reach("1",to,limit),/at once/)
  // Whoever can lift the halt again is not stopped by it.
  assert.match(stop((_,y) => y.holders.push(h("n:j","Dial.starter"))).short,/^Nobody can stop J|^Nobody who can stop J is known/)
  // If the way to lift it stands still too, the halt counts.
  assert.match(stop((x,y) => {
    y.holders.push(h("n:j","Dial.starter"))
    x.settings[0].set[1].while = ["not Dial.halted"]
  }).short,/It takes O, at once/)
  // A right that also lets others in keeps that use during the halt.
  assert.match(stop(x => x.rights[1].given = [change("Dial.user")]).short,/^Nobody/)
  // A second function without the condition stays open.
  assert.match(stop(x => x.acts.push(act("Dial.reset","Dial.user"))).short,/^Nobody/)
})

test("an unknown holder or an open list never becomes a no",() => {
  const d = room(), r = today()
  d.rights.push(right("Dial.admin"))
  d.rights[0].given = [change("Dial.admin")]
  r.accounts["n:x"] = {kind:"contract"}
  r.holders = [h("n:x","Dial.admin"),h()]
  r.complete = r.holders.map(all)
  const known = structuredClone(r)
  known.holders = [h()]
  assert.match(ready(d,known).who(user).short,/Nobody can let others in/)
  assert.match(ready(d,known).who(limit).short,/^Only J can/)
  const open = structuredClone(known)
  open.complete = [all(h())]
  for (const x of [r,open]) {
    const q = ready(d,x)
    assert.match(q.who(user).short,/Nobody is known who can let others in/)
    assert.doesNotMatch(q.who(user).short,/Nobody can let/)
    assert.match(q.who(limit).short,/^J can/)
    assert.deepEqual(q.who(limit).lines,["Who could let others in is not fully known."])
  }
})

test("a contract is told apart from a contract on another network",() => {
  const d = room(), r = today()
  d.contracts.push(contract("Desk"))
  d.settings.push(setting("Dial.cap","Dial.user"))
  d.settings[1].set[0].effect = "Set the cap."
  r.contracts["n:c"] = "room/Desk"
  r.holders = [h("n:c"),h("n:o")]
  Object.assign(r.accounts,{"n:c":{kind:"contract"},"n:o":{kind:"outside"}})
  const q = ready(d,r)
  assert.deepEqual(unique(q.what("n:c").rows.map(x => x.people)),["a contract"])
  assert.deepEqual(unique(q.what("n:o").rows.map(x => x.people)),["a contract on another network"])
  assert.doesNotMatch(q.what("n:c").short,/They can/)
})

test("delegation follows a measured pointer across owners and a changed pointer moves the right",() => {
  const d = room(), r = today()
  d.rights[0].same_as = {right:"hub/Switch.owner",at:"switch()"}
  d.settings.push({...setting("Dial.link","Dial.user"),read:"switch()",kind:"address"})
  const index = catalog({room:d,hub:{contracts:[contract("Switch")],rights:[right("Switch.owner")],settings:[],acts:[]}})
  Object.assign(r.contracts,{"n:a":"hub/Switch","n:b":"hub/Switch"})
  r.holders = [{on:"n:a",right:"hub/Switch.owner",who:"n:j"},{on:"n:b",right:"hub/Switch.owner",who:"n:k"}]
  r.complete = r.holders.map(all)
  assert.match(authority(index,loadReading(index,r)).people(user).lines[0],/does not show which contract/)
  r.values.push({setting:"room/Dial.link",on:"n:d",value:"n:a"})
  const b = structuredClone(r)
  b.id = "next"
  b.values[0].value = "n:b"
  assert.deepEqual(authority(index,r).people(user).rows.map(x => x.account),["n:j"])
  assert.deepEqual(authority(index,b).people(user).rows.map(x => x.account),["n:k"])
  const plan = diff(index,r,b)
  // The pointer is the one fact that changed. The rows say what follows from it.
  assert.deepEqual(plan.changes.map(x => x.kind),["setting"])
  assert.deepEqual(plan.rows.map(x => [x.who,x.when,x.was]),[["K","at once","not at all"],["J","no longer","one, at once"]])
  assert.equal(r.holders.length,2)
})

test("the proposer decides a carried call and an arbitrary executor cannot choose the change",() => {
  const d = room(), r = today()
  d.contracts.push(contract("Box"),contract("Queue"))
  d.rights.push(right("Queue.proposer"))
  d.settings.push({...setting("Queue.delay","Queue.proposer"),kind:"delay",read:"delay()",unit:"hours"})
  d.acts.push(act("Queue.plan","Queue.proposer"),{...act("Queue.send","anybody"),after:"Queue.plan",carries:"Box",
    only:"Approved calls only.",needs:"Ready.",waits:{setting:"Queue.delay",for:"a plan"}})
  Object.assign(r.contracts,{"n:q":"room/Queue","n:b":"room/Box"})
  r.holders = [h("n:b"),h("n:k","Queue.proposer","n:q"),{on:"n:b",right:"room/Box.owner",who:"n:q"}]
  d.rights.push(right("Box.owner"))
  r.complete = r.holders.map(all)
  r.values.push({setting:"room/Queue.delay",on:"n:q",value:"48"})
  const q = ready(d,sort(r)), a = q.who(limit)
  assert.deepEqual(told(a),["K, one, after 48 hours"])
  // The conditions stay in the steps, not in the sentence.
  for (const s of ["Ready.","Approved calls only."]) {
    assert.ok(JSON.stringify(a.rows[0].steps).includes(s))
    assert.ok(!a.short.includes(s))
  }
  assert.deepEqual(q.people(user).rows.map(x => x.account),["n:k"])
  assert.match(q.what("n:k").rows.map(x => x.when).join(),/after 48 hours/)
  assert.equal(q.what("n:j").rows.length,0)
  r.values = []
  assert.match(ready(d,sort(r)).who(limit).short,/after a wait that nobody has read/)
})

test("a record cannot lend a contract rights that the reading does not show",() => {
  const d = room(), r = today()
  d.contracts.push(contract("Box"),contract("Helper"))
  d.rights.push(right("Box.owner"))
  d.acts.push({...act("Helper.run","anybody"),carries:"Box",needs:"The helper must own the box."})
  Object.assign(r.contracts,{"n:b":"room/Box","n:h":"room/Helper"})
  r.holders = [h("n:b"),h("n:k","Box.owner","n:b")]
  r.complete = r.holders.map(all)
  // Anybody may run the helper. The box does not listen to it.
  assert.deepEqual(told(ready(d,sort(r)).who(limit)),[])
  assert.equal(ready(d,sort(r)).who(limit).short,"Nobody can do it now.")
  // An unread list leaves that open instead of naming anybody.
  const partial = {...r,complete:[all(h())]}
  assert.deepEqual(told(ready(d,sort(partial)).who(limit)),[])
  assert.match(ready(d,sort(partial)).who(limit).lines.join(),/Nobody has read the full list for “Box.owner”/)
  r.holders.push(h("n:h","Box.owner","n:b"))
  assert.deepEqual(told(ready(d,sort(r)).who(limit)),["Anybody, one, at once"])
})

test("a narrow write cannot use a second setter or a different overload",() => {
  const d = room(), r = today()
  d.contracts.push(contract("Job"))
  d.settings.push(setting("Dial.floor","Dial.user"))
  d.settings[0].set[0].with = "set(uint256)"
  d.settings[0].set.push(change("Dial.user","set(bytes32)"))
  d.acts.push({...act("Job.run","anybody"),sets:[{setting:"Dial.limit",with:"set(uint256)",effect:"Sets it down only.",needs:"Open."}]})
  r.contracts["n:p"] = "room/Job"
  r.holders = [h("n:p")]
  const q = ready(d,r)
  assert.match(q.who(limit).short,/^Anybody can set it down only at once/)
  assert.deepEqual(told(q.who("room/authority/Dial.floor")),[])
  d.acts[0].sets![0].with = "set(address)"
  assert.deepEqual(told(ready(d,r).who(limit)),[])
})

test("a limited setter works only for the items that it is set up for",() => {
  const d = room(), r = today(), per = (id:string,item:string,value:string | number) => ({setting:"room/"+id,on:id.startsWith("Job") ? "n:p" : "n:d",per:item,value})
  d.contracts.push(contract("Job"))
  d.settings[0].per = "type"
  d.settings.push({...setting("Job.step","Dial.user"),per:"type",read:"step({per})",unit:"%"})
  d.acts.push({...act("Job.run","anybody"),while:["Job.step"],sets:[{setting:"Dial.limit",with:"set",effect:"Moves it by at most {Job.step}."}]})
  r.contracts["n:p"] = "room/Job"
  r.holders = [h("n:p")]
  r.values = [per("Dial.limit","A",5),per("Dial.limit","B",5),per("Job.step","A",4),per("Job.step","B",0)]
  const q = ready(d,r)
  assert.match(q.who(limit,{per:"A"}).short,/^Anybody can move it by at most 4% at once/)
  assert.deepEqual(told(q.who(limit,{per:"B"})),[])
  assert.match(q.who(limit,{per:"B"}).lines.join(),/Closed now.*Job.step: 0%/)
  assert.equal(q.who(limit).rows[0].where,"1 of 2: A")
})

test("nested Safes count shared keys once and keep incomparable groups",() => {
  const r = today()
  r.holders = [h("n:outer")]
  Object.assign(r.accounts,{"n:outer":safe(2,"n:left","n:right"),"n:left":safe(1,"n:j","n:k"),
    "n:right":safe(1,"n:j","n:z"),"n:z":key})
  const q = ready(room(),r)
  assert.deepEqual(signers(r,"n:outer"),{groups:[["n:j"],["n:k","n:z"]],missing:[]})
  // J sits in both inner groups, so one person is enough for both of them.
  for (const s of [user,"n:outer"]) assert.match(q.people(s).short,/^One key can do it alone, J/)
  assert.deepEqual(q.what("n:k").rows,[])
  r.accounts["n:left"] = safe(1,"n:j","n:outer")
  assert.deepEqual(signers(r,"n:outer").missing,["n:outer"])
})

test("each item has its own complete list and explicit negatives",() => {
  const d = room(), r = today()
  Object.assign(d.rights[0],{per:"limiter",read:"yes({per}, {who}) = 1"})
  r.holders = [h("n:j",undefined,undefined,"n:a"),h("n:k",undefined,undefined,"n:b")]
  r.complete = [all(r.holders[0])]
  const q = ready(d,r)
  assert.deepEqual(q.people(user,{per:"n:a"}).rows.map(x => x.account),["n:j"])
  assert.deepEqual(q.people(user,{per:"n:a"}).lines,[])
  for (const item of ["n:b","n:c"]) assert.match(q.who(user,{per:item}).lines.join(),/Nobody has read the full list/)
  const b = structuredClone(r)
  b.id = "tomorrow"
  const gone = b.holders.pop()!
  const i = catalog({room:d})
  assert.equal(diff(i,r,b).changes.length,0)
  b.no = [gone]
  assert.equal(diff(i,r,b).changes[0].kind,"taken")
  assert.throws(() => loadReading(i,{...r,complete:[all(h())]}),/index/)
})

test("unasked, partially read and exhaustively empty rights have different answers",() => {
  const r = today()
  r.holders = []
  const empty = ready(room(),r).who(user)
  assert.match(empty.short,/^Nobody holds it/)
  assert.deepEqual(empty.lines,[])
  for (const no of [[],[h()]]) {
    const a = ready(room(),{...r,complete:[],no}).who(user)
    assert.match(a.short,/^Nobody who can do it is known/)
    assert.match(a.lines.join(),/Nobody has read the full list/)
  }
})

test("two versions cannot share a reading row and a second right is not new reach",() => {
  const d = room(), r = today()
  d.contracts.push(contract("Dial2"))
  d.rights.push(right("Dial2.user"),right("Dial.owner"))
  d.settings[0].set[0].by.push("Dial.owner")
  r.contracts["n:e"] = "room/Dial2"
  r.holders.push(h("n:k","Dial2.user","n:e"))
  r.complete = [...r.holders.map(all),all(h("n:j","Dial.owner"))]
  const q = ready(d,sort(r))
  assert.deepEqual(q.people("room/authority/Dial2.user").rows.map(x => x.account),["n:k"])
  assert.throws(() => q.who(limit,{on:"n:e"}),/deployment/)
  const i = catalog({room:d}), b = structuredClone(r)
  b.holders.push(h("n:j","Dial.owner"))
  assert.deepEqual(diff(i,r,sort(b)).rows,[])
  b.holders.push(h("n:k","Dial.owner"))
  assert.deepEqual(diff(i,r,sort(b)).rows.map(x => [x.who,x.was]),[["K","not at all"]])
  assert.throws(() => loadReading(i,{...r,holders:[h("n:j","Dial.user","n:e")]}),/version/)
})

test("stop names who has to act together and what stays open after each removal",() => {
  const d = room(), r = today()
  d.rights.push({...right("Dial.backup"),allows:"Pays people."},right("Dial.guard"),right("Dial.chair"))
  d.rights[0].taken = [change("Dial.guard","freeze"),change("self","resign")]
  d.rights[1].taken = [{...change("Dial.chair","drop"),waits:{setting:"Dial.delay",for:"a removal"},after:"Dial.plan"} as never]
  d.acts.push(act("Dial.plan","Dial.chair"))
  d.rights[1].taken = [change("Dial.chair","drop")]
  r.holders.push(h("n:j","Dial.backup"),h("n:k","Dial.guard"),h("n:z","Dial.chair"))
  r.accounts["n:z"] = key
  r.complete = r.holders.map(all)
  const a = ready(d,sort(r)).stop("n:j")
  assert.match(a.short,/^A stop leaves nothing open. It takes K and Z, each at once/)
  assert.deepEqual(a.rows.map(x => [x.who,x.what,x.open]).sort(),[["K",["set a limit (D)"],["pay people (D)"]],["Z",["pay people (D)"],["set a limit (D)"]]])
  // Nobody counts on the account to give up its own right.
  assert.ok(!a.rows.some(x => x.who === "J"))
  d.rights[1].taken = []
  assert.match(ready(d,sort(r)).stop("n:j").short,/^After a stop J can still pay people. It takes K, at once. Nobody can end the rest/)
})

test("a note about an outside decision is repeated and hides nobody who holds the right",() => {
  const d = room(), r = today()
  d.rights[0].outside = "The landlord can hand the key on."
  const a = ready(d,r).who(limit)
  assert.deepEqual(told(a),["J, one, at once"])
  assert.doesNotMatch(a.short,/^Only/)
  assert.match(a.lines.join(),/“Dial.user” is decided outside. The landlord can hand the key on/)
  assert.equal(ready(d,{...r,holders:[],complete:[]}).who(limit).short,"Nobody who can do it is known.")
})

test("malformed records, duplicate keys, unknown fields, bad references and contradictions are refused",() => {
  assert.throws(() => readRecord('{"ok":[{"x":1,"\\u0078":2}]}'),/one valid key for x/)
  assert.throws(() => readRecord(new Uint8Array([255])))
  const d = room(), i = catalog({room:d})
  assert.throws(() => catalog({room:{...d,x:1}}),/unknown field/)
  assert.throws(() => catalog({room:{...d,rights:[d.rights[0],d.rights[0]]}}),/duplicate entry Dial.user/)
  assert.throws(() => catalog({room:{...d,acts:[act("Dial.user","anybody")]}}),/duplicate entry Dial.user/)
  assert.throws(() => catalog({room:{...d,rights:[...d.rights,right("Lost.user")]}}),/Define the contract for Lost.user/)
  assert.throws(() => catalog({room:{...d,rights:[...d.rights,{...right("Dial.x"),read:undefined}]}}),/required property 'read'/)
  d.rights[0].taken = [change("Dial.missing")]
  assert.throws(() => catalog({room:d}),/missing/)
  delete d.rights[0].given
  assert.throws(() => catalog({room:d}),/property given when property taken is present/)
  const r = today()
  for (const v of [{no:[h()]},{accounts:{"n:x":safe(2,"n:j","n:j")}},{accounts:{"n:x":safe(2,"n:j")}},
    {accounts:{"n:x":safe(1,"j")}},{accounts:{"n:x":safe(1,"b:y")}},{files:["../escape"]},{receipts:[]},
    {files:["@pin/../answers.json"]},{files:[" "]},{holders:[h("n:z"),h()]},{networks:{n:{...r.networks.n,time:"2026-02-30T00:00:00Z"}}}])
    assert.throws(() => loadReading(i,{...r,...v}))
  for (const stem of ["tomorrow","other/today"]) assert.throws(() => loadReading(i,r,stem),/match/)
})

test("simulation call order has one receipt per call and an observed base at the same block",() => {
  const i = catalog({room:room()}), r = today()
  const p = {...r,id:"plan",kind:"simulated",plan:"plan.json",base:"readings/today",omissions:["One transfer."],
    calls:[{from:"n:k",to:"n:d",data:"0x01",value:"0"}],receipts:["call.json"]}
  assert.equal(loadReading(i,p,"plan",r).omissions!.length,1)
  assert.throws(() => loadReading(i,p,"plan"),/base/)
  assert.throws(() => loadReading(i,{...p,receipts:["x","y"]},"plan",r),/one receipt/)
  assert.throws(() => loadReading(i,{...p,networks:{n:{...r.networks.n,block:2}}},"plan",r),/checkpoint/)
})

test("node calls join both masks, select fields, compare owners and retain false and zero",() => {
  const d = room(), r = today()
  d.rights.push({...right("Dial.mask"),per:"function selector",read:"userRoles({who}) & actionsRoles({per})"},
    {...right("Dial.owner"),read:"owner() = {who}"},{...right("Dial.this"),read:"can({this}, {who})"},
    {...right("Dial.weird"),read:"not executable()"}, {...right("Dial.free"),read:"hasRole(FREEZER, {who})"})
  d.settings[0].read = "limits({per}).max"
  d.settings[0].per = "token"
  d.settings.push({...setting("Dial.live","Dial.user"),kind:"stop",read:"limits({per}).live",per:"token"})
  const i = catalog({room:d}), select = {who:["n:k"],per:{"function selector":["0xabcd1234"],token:["n:coin"]}}
  const q = questions(i,r,select)
  assert.equal(q.calls.filter(c => c.method === "limits").length,1)
  assert.deepEqual(q.calls.find(c => c.method === "can")!.arguments,["d","k"])
  assert.deepEqual(q.calls.find(c => c.method === "hasRole")!.arguments,["FREEZER","k"])
  assert.ok(q.calls.every(c => c.block.hash === r.networks.n.hash))
  const results: Record<string,unknown> = {userRoles:"0x04",actionsRoles:"6",owner:"j",limits:{max:0,live:false},
    allowed:0,can:false,hasRole:true}
  const replies = q.calls.map(c => ({id:c.id,value:results[c.method]}))
  const {reading:b,unread} = fromAnswers(i,r,select,replies)
  assert.equal(unread.length,1)
  assert.deepEqual(b.values.map(x => x.value),[0,false])
  assert.deepEqual(b.holders.map(x => x.right),["room/Dial.free","room/Dial.mask","room/Dial.owner"])
  assert.deepEqual(b.no.map(x => x.right),["room/Dial.this","room/Dial.user"])
  assert.deepEqual(b.complete,[])
  const partial = fromAnswers(i,r,select,replies.filter(x => x.value !== "6"))
  assert.ok(!partial.reading.no.some(x => x.right === "room/Dial.mask"))
  assert.ok(partial.unread.some(x => x.includes("Dial.mask")))
  assert.throws(() => fromAnswers(i,r,select,[...replies,replies[0]]),/repeated/)
  assert.throws(() => fromAnswers(i,{...r,id:"other"},select,replies),/Unexpected/)
})

test("a complete list with zero holders differs from an unasked or partial list in setup",() => {
  const r = today(), state = fixture(r)
  const rule = always()
  r.holders = []
  assert.equal(result(rule,state).before.result,"holds")
  r.complete = []
  assert.equal(result(rule,state).before.result,"not read")
  r.holders = [h()]
  assert.equal(result(rule,state).before.result,"not read")
  r.complete = [all(h())]
  r.accounts["n:j"] = safe(1,"n:unknown")
  assert.equal(result(rule,state).before.result,"not read")
  r.accounts["n:unknown"] = key
  assert.equal(result(rule,state).before.result,"holds")
})

const item = "room/Dial.user", expected = [{on:"n:d",item}]
const definition = {id:"guard",says:"A guard is named.",protects:"Savers.",property:"properties/guard",
  ask:"requirements.mjs#guard",for:"Every dial."}
function fixture(reading = today()): State {
  return {index:catalog({room:room()}),reading,deployments:{room:[
    {id:"dial",name:"Dial",description:"First",network:"n",address:"d",revision:"one",contract:"room/Dial"}
  ]}}
}
function always(rows: CaseKey[] = expected): Question {
  return {cases:() => ({expected:rows,complete:true,missing:[]}),test:() => ({result:"holds",note:"Read."})}
}
function result(q: Question,a: State,b?: State) {
  const list = loadRequirements({guard:definition},{"requirements.mjs":{guard:q}},new Set(["properties/guard"]))
  return setup(list,a,b).tree.requirements[0]
}

test("cases see no holders and every expected key gets a test even when its network is missing",() => {
  const state = fixture(), calls: string[] = []
  state.deployments.room.push({...state.deployments.room[0],id:"other",network:"o"})
  const rule: Question = {
    cases(input) {
      assert.deepEqual(Object.keys(input).sort(),["authority","deployments"])
      assert.deepEqual(input.authority.room,room())
      return {expected:input.deployments.room.map(d => ({on:d.network + ":" + d.address,item})),complete:true,missing:[]}
    },
    test(k,r) {
      calls.push(k.on)
      assert.equal(r.holders.length,1)
      assert.throws(() => { r.holders.length = 0 },TypeError)
      return {result:"holds",note:"All fine."}
    }
  }
  const x = result(rule,state).before
  assert.deepEqual(calls,["n:d","o:d"])
  assert.deepEqual(x.setup.cases.map(c => c.result),["holds","not read"])
  assert.equal(x.result,"not read")
  assert.ok(!Object.isFrozen(state.reading.holders))
  rule.test = () => ({result:"fails",note:"A known failure."})
  assert.equal(result(rule,state).before.result,"fails")
})

test("zero cases, unknown versions, missing answers and incomplete enumeration cannot pass",() => {
  const a = fixture()
  assert.equal(result(always([]),a).before.result,"not read")
  const q = always()
  q.test = () => undefined
  assert.equal(result(q,a).before.result,"not read")
  assert.equal(result({...always(),cases:() => ({expected,complete:false,missing:[]})},a).before.result,"not read")
  delete a.deployments.room[0].contract
  assert.equal(result(always(),a).before.result,"not read")
})

test("reject duplicate, unsorted and extra case keys and malformed callback answers",() => {
  const state = fixture()
  assert.throws(() => result(always([...expected,...expected]),state),/Duplicate/)
  assert.throws(() => result(always([{...expected[0],subject:"last"},...expected]),state),/unsorted/)
  assert.throws(() => result(always([{item,on:"n:extra"}]),state),/Unexpected/)
  const extra = {...expected[0],extra:1}
  assert.throws(() => result(always([extra]),state),/unknown field/)
  assert.throws(() => loadRequirements({"other/guard":definition},{"requirements.mjs":{guard:always()}},new Set(["properties/guard"])),/match/)
  assert.throws(() => result({...always(),cases:() => ({expected,complete:true,missing:[" "]})},state),/missing/)
  assert.throws(() => result({...always(),test:() => ({result:"holds",note:" "})},state),/note/)
  assert.throws(() => result({...always(),test:() => ({result:"holds",note:"ok",extra:1})},state),/unexpected field extra/)
})

test("a plan that removes the only case leaves no proof of a passing setup",() => {
  const a = fixture(), b = fixture()
  Object.assign(b.reading,{id:"plan",kind:"simulated",base:"readings/today",plan:"plan.json",
    calls:[{from:"n:k",to:"n:d",value:"0",data:"0x"}],receipts:["receipt.json"],omissions:[]})
  const q = always()
  q.cases = ({deployments}) => ({expected:deployments.room.length ? expected : [],complete:true,missing:[]})
  b.deployments.room = []
  const x = result(q,a,b)
  assert.equal(x.after!.result,"not read")
  assert.equal(x.comparison!.cases[0].change,"removed")
  assert.equal(x.comparison!.change,"unreadable")
  b.deployments = a.deployments
  b.reading.complete = []
  b.reading.holders = []
  assert.equal(result(q,a,b).comparison!.cases[0].change,"unreadable")
})

test("case changes remain visible when both totals fail",() => {
  const a = fixture(), b = fixture()
  b.reading.id = "after"
  const q = always(["a","b"].map(subject => ({...expected[0],subject})))
  q.test = (k,r) => ({result:(r.id === "today") === (k.subject === "a") ? "fails" : "holds",note:"Checked."})
  const x = result(q,a,b)
  assert.equal(x.before.result,"fails")
  assert.equal(x.after!.result,"fails")
  assert.deepEqual(x.comparison!.cases.map(c => c.change),["repairs","breaks"])
})

test("the pool plan replays both calls and breaks the two key requirement",async () => {
  const path = "../examples/pool/ask.mjs"
  const {answers,planHash} = await import(path)
  assert.match(planHash,/^[0-9a-f]{64}$/)
  assert.equal(answers.setup.tree.requirements[0].comparison.change,"breaks")
  assert.equal(answers.diff.changes[0].kind,"threshold")
  assert.match(answers.setup.short,/^The plan breaks “Every pool has a freezer\..*”\. One requirement fails\.$/)
  // One sentence for each decider, in the order who, what, how far, how fast.
  assert.equal(answers.who.short,"One of two signers of the operator of the pool can set any withdrawal limit at once. "+
    "The council of the pool can set any withdrawal limit after 48 hours.")
  assert.equal(answers.who.now,"20 units")
  assert.equal(answers.what.short,"Alex can act alone for the operator of the pool, which can choose the withdrawal limit.")
  assert.equal(answers.stop.short,"A stop leaves nothing open. It takes both signers of the freezer of the pool, at once.")
  assert.equal(answers.people.short,"Two keys are enough, both signers of the freezer of the pool.")
  assert.match(answers.diff.short,/^Alex or Bea alone can now remove the operator immediately. Freezer of the pool now needs one signature instead of two/)
  // Alex can take the right away and also use it. The answer says so.
  assert.match(answers.stop.lines.join(),/Alex signs for the operator of the pool and the freezer of the pool/)
  for (const x of Object.values(answers) as {short:string}[]) {
    assert.doesNotMatch(x.short,/pool:|controls\/| · |→|…|\n/)
    assert.match(x.short,/\.$/)
  }
})

test("stop can replace a policy or remove the underlying holder",() => {
  const d = room(), r = today()
  d.contracts.push(contract("Book"))
  d.settings.push({...setting("Dial.book","Dial.guard"),kind:"address",read:"book()"})
  d.rights.push(right("Book.member"),right("Dial.guard"))
  d.rights[0].same_as = {right:"Book.member",at:"book()"}
  delete d.rights[0].given
  delete d.rights[0].taken
  d.rights[1].taken = [change("Dial.guard","expel")]
  d.rights[1].given = [change("Dial.guard","admit")]
  r.contracts["n:book"] = "room/Book"
  r.holders = [h("n:j","Book.member","n:book"),h("n:k","Dial.guard")]
  r.complete = r.holders.map(all)
  r.values = [{setting:"room/Dial.book",on:"n:d",value:"n:book"}]
  const q = ready(d,r)
  // The list lies in another contract. Whoever is struck off there loses the right here.
  assert.match(q.stop("n:j").short,/^A stop leaves nothing open. It takes K, at once/)
  assert.deepEqual(q.who(user).rows.map(x => [x.who,...x.what]),[["J","set a limit"],["K","let others in","take it away"]])
})

test("a Safe owner change can open a new group, while reordering owners changes nothing",() => {
  const d = room(), a = today(), i = catalog({room:d})
  a.holders = [h("n:s")]
  a.accounts["n:s"] = safe(2,"n:j","n:k")
  const b = structuredClone(a)
  b.id = "after"
  b.accounts["n:s"].owners!.reverse()
  assert.deepEqual(diff(i,a,b).changes,[])
  assert.match(diff(i,a,b).short,/^No changes were confirmed/)
  b.accounts["n:s"].needs = 1
  const x = diff(i,a,b)
  assert.equal(x.changes[0].kind,"threshold")
  assert.match(x.short,/^J or K alone can now set a limit/)
  assert.deepEqual(x.rows.map(y => [y.people,y.was]),[["1 of 2","2 of 2, at once"]])
})

test("a witnessed failure survives a partial list and a missing setting never passes",() => {
  const a = fixture()
  a.reading.complete = []
  const q: Question = {...always(),test:() => ({result:"fails",note:"One holder failed."})}
  assert.equal(result(q,a).before.result,"fails")
  const value = always([{on:"n:d",item:"room/Dial.limit"}])
  assert.equal(result(value,a).before.result,"not read")
  a.reading.values = [{setting:"room/Dial.limit",on:"n:d",value:0}]
  assert.equal(result(value,a).before.result,"holds")
})

test("a lower inner threshold still needs the other outer signer",() => {
  const a = today(), i = catalog({room:room()})
  a.holders = [h("n:outer")]
  Object.assign(a.accounts,{"n:inner":safe(2,"n:j","n:k"),"n:outer":safe(2,"n:inner","n:z"),"n:z":key})
  const b = structuredClone(a)
  b.id = "after"
  b.accounts["n:inner"].needs = 1
  const x = diff(i,a,b)
  assert.deepEqual(x.rows.map(y => y.account),["n:outer"])
  assert.match(x.short,/^J and Z or K and Z together can now set a limit/)
})

test("node answers follow the measured contract and never classify a missing reply as no",() => {
  const d = room(), r = today()
  d.contracts.push(contract("Book"))
  d.rights.push({...right("Book.member"),read:"member({who})"})
  delete d.rights[0].read
  d.rights[0].same_as = {right:"Book.member",at:"book()"}
  Object.assign(r.contracts,{"n:left":"room/Book","n:right":"room/Book"})
  const i = catalog({room:d}), select = {who:["n:k"]}
  const batch = questions(i,r,select)
  const replies = batch.calls.filter(x => x.method !== "limit").map(x => ({
    id:x.id,value:x.method === "book" ? "left" : x.on === "n:left"
  }))
  const {reading,unread} = fromAnswers(i,r,select,replies)
  assert.deepEqual(reading.holders.map(x => x.on),["n:left","n:d"])
  assert.deepEqual(reading.no.map(x => x.on),["n:right"])
  assert.equal(reading.values.length,0)
  assert.equal(unread.length,1)
})

test("a missing removal list and a proven absence of removal calls stay distinct",() => {
  const d = room(), r = today(), a = ready(d,r).stop("n:j")
  assert.equal(a.short,"Nobody can stop J.")
  assert.deepEqual(a.lines,[])
  delete d.rights[0].given
  delete d.rights[0].taken
  const b = ready(d,r).stop("n:j")
  assert.equal(b.short,"Nobody who can stop J is known.")
  assert.match(b.lines.join(),/Nobody has recorded how “Dial.user” can be taken away/)
})

test("Names and waits distinguish a decision through a contract from a direct holding",async () => {
  const {load} = await import("../src/workspace.ts"), {names} = await import("../src/ask.ts")
  const w = load("examples/pool"), reading = w.readings.get("readings/today")!
  const q = authority(w.index,reading,names(w,reading)), a = q.who("controls/authority/Pool.clock")
  // The clock holds the right. The council decides what the clock does.
  assert.deepEqual(a.rows.map(x => [x.who,x.when,x.through]),[["Council of the pool","after 48 hours","Clock"]])
  assert.match(a.folds.map(f => f.items.join()).join(),/Clock/)
  assert.equal(q.what("pool:council").rows[0].what[0],"choose which plan to queue")
  const d = room(), r = today(), raw = "n:0x"+"1".repeat(40)
  r.holders[0].who = raw
  r.accounts[raw] = key
  d.rights[0].title = "Manager"
  // Without a name the right says who it is, and the address stands behind it.
  const b = ready(d,r).who(limit)
  assert.match(b.short,/^Only the manager \(0x1111…1111\) can change it at once/)
  assert.equal(b.rows[0].account,raw)
  assert.match(authority(catalog({room:d}),r,new Map([[raw,"Night desk"]])).who(limit).short,/^Only the Night desk can/)
})

test("A module can act for a Safe without signing or holding its right. A guard is only named",() => {
  const d = room(), r = today()
  r.holders = [h("n:s")]
  r.accounts["n:s"] = {...safe(2,"n:j","n:k"),guard:"n:watch"}
  r.accounts["n:relay"] = {kind:"contract"}
  const before = structuredClone(r)
  r.accounts["n:s"].modules = ["n:relay"]
  const q = ready(d,r)
  // Nobody has described the module. That is unknown, and no answer says "only".
  assert.equal(q.who(limit).short,"Both signers of S can change it at once.")
  assert.match(q.who(limit).lines.join(" "),/What one contract could do here is unknown.*Watch is the guard of S and can refuse its calls/)
  assert.deepEqual(q.what("n:watch").rows,[])
  assert.deepEqual(q.what("n:relay").rows.map(x => x.what),[["set a limit"]])
  r.accounts["n:relay"] = key
  assert.deepEqual(told(ready(d,r).who(limit)),["Relay, one, at once","S, 2 of 2, at once"].sort((x,y) => told(ready(d,r).who(limit)).indexOf(x)-told(ready(d,r).who(limit)).indexOf(y)))
  assert.match(ready(d,r).people(user).short,/^One key can do it alone, Relay/)
  before.accounts["n:relay"] = key
  assert.match(diff(catalog({room:d}),before,r).short,/^Nobody can stop Relay at once at D\. Relay can now set a limit at once/)
  r.accounts["n:relay"] = safe(1,"n:s")
  assert.deepEqual(signers(r,"n:s").missing,["n:s"])
})

test("An unchecked module list leaves a quorum open even on an inner Safe",() => {
  const r = today()
  r.holders = [h("n:s")]
  r.accounts["n:s"] = safe(1,"n:inner")
  r.accounts["n:inner"] = safe(2,"n:j","n:k")
  assert.equal(result(always(),fixture(r)).before.result,"holds")
  delete r.accounts["n:inner"].modules
  for (const a of [ready(room(),r).people(user),ready(room(),r).who(limit)]) {
    assert.match(a.lines.join(),/Nobody asked which modules can act for Inner/)
    assert.doesNotMatch(a.short,/^Only/)
  }
  assert.equal(result(always(),fixture(r)).before.result,"not read")
  assert.equal(result({...always(),test:() => ({result:"fails",note:"A known failure."})},fixture(r)).before.result,"fails")
  r.accounts["n:inner"].modules = ["n:j","n:j"]
  assert.throws(() => ready(room(),r),/duplicate items/)
  r.accounts["n:inner"].modules = ["other:j"]
  assert.throws(() => ready(room(),r),/network/)
  r.accounts["n:inner"].modules = []
  r.accounts["n:j"] = {...key,guard:"n:k"}
  assert.throws(() => ready(room(),r),/Safe fields/)
})

test("A two part index ending in account works for a right, a setting and a setup case",() => {
  const d = room(), r = today(), per = "TYPE/0x"+"a".repeat(40)
  d.settings[0].per = d.rights[0].per = "collateral type and account"
  r.holders[0].per = r.complete[0].per = per
  r.values = [{on:"n:d",setting:"room/Dial.limit",per,value:0}]
  const q = ready(d,r)
  assert.equal(q.who(limit,{per}).now,"0")
  assert.match(q.people(user,{per}).short,/^One key can do it alone, J/)
  assert.equal(result(always([{on:"n:d",item,per}]),{...fixture(r),index:catalog({room:d})}).before.result,"holds")
  d.rights[0].per = "recipient account"
  assert.throws(() => ready(d,r),/Write a network, a colon/)
})

test("An owner who is also a module has an independent route through the pool",async () => {
  const {load} = await import("../src/workspace.ts")
  const {ask} = await import("../src/ask.ts")
  const w = load("examples/pool"), r = w.readings.get("readings/today")!
  const safe = r.accounts["pool:freezer"]
  safe.modules = ["pool:alex"]
  // Alone as the module, or together with Bea as an owner.
  assert.deepEqual(authority(w.index,r).what("pool:alex").rows.filter(x => /remove the operator/.test(x.what[0])).map(x => x.people),["one","2 of 2"])
  const setup = async () => (await ask(w,["setup","readings/today"],{}) as {short:string}).short
  assert.match(await setup(),/requirement fails/)
  delete safe.modules
  assert.match(await setup(),/stays open/)
})
