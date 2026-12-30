// A made-up harbour with everything that makes the question hard: members who
// vote behind a wait, a letter to a second network, a setter with limits, a
// watch that misses one way, a holder nobody has described and shared keys.
import test from "node:test"
import assert from "node:assert/strict"
import { authority, catalog, diff } from "../src/authority.ts"
import { amount, can } from "../src/sentences.ts"
import type { Act, Authority, Right, Setter, Setting } from "../src/records/authority.ts"
import { loadReading } from "../src/readings.ts"
import type { Holding, Reading } from "../src/records/reading.ts"

const at = "src/harbour.sol#L1"
const by = (right:string,method:string,effect = "Changes it.",more = {}):Setter => ({by:[right],with:method,at,effect,...more})
const right = (id:string,title:string,allows:string,more:Partial<Right> = {}):Right =>
  ({id,title,asked:at,allows,read:id.split(".")[1]+"({who})",given:[],taken:[],...more})
const setting = (id:string,title:string,read:string,set:Setter[],more:Partial<Setting> = {}):Setting =>
  ({id,kind:"limit",title,meaning:"A term.",if_wrong:"Ships wait.",read,set,used_by:[],...more})
const act = (id:string,title:string,callers:string[],more:Partial<Act> = {}):Act => ({id,title,by:callers,at,...more})
const office = (title:string) => right("Ledger.office",title,"Sets every term.")

const harbour = ():Authority => ({
  contracts:["Vote","Queue","Office","Ledger","Dial","Crane","Gate","Post","Station"].map(id => ({id,title:id,source:at})),
  rights:[
    right("Vote.elected","Elected plan","Runs a plan.",{decider:{who:"Members",people:"a vote"}}),
    right("Office.queue","Queue of the office","Runs a plan as the office."),
    office("Office of the ledger"),
    right("Dial.operator","Operator of the dial","Turns the fee within its limits.",{taken:[by("Dial.owner","dismiss")]}),
    right("Dial.owner","Owner of the dial","Chooses the operator."),
    right("Crane.driver","Driver of the crane","Moves goods with the crane.",{taken:[by("Crane.watch","freeze"),by("Crane.owner","dismiss")]}),
    right("Crane.watch","Watch at the crane","Removes the driver of the crane."),
    right("Crane.owner","Owner of the crane","Chooses the driver and the watch."),
    // The watch has no right here. That is the way it misses.
    right("Gate.keeper","Keeper of the gate","Opens the gate.",{taken:[by("Gate.owner","dismiss")]}),
    right("Gate.owner","Owner of the gate","Chooses the keeper."),
    right("Post.sender","Sender of letters","Sends a letter to the other shore."),
    right("Station.letters","Letters from the first shore","Runs what a letter says.",{same_as:{at:"home()"},given:undefined,taken:undefined,read:undefined})
  ],
  settings:[
    setting("Ledger.fee","Harbour fee","fee()",[by("Ledger.office","setFee","Sets any fee.")],{unit:"%",decimals:2}),
    setting("Ledger.toll","Bridge toll","toll()",[by("Ledger.office","setToll","Sets any toll, even none.")],{unit:"coins"}),
    setting("Queue.delay","Wait for a plan","delay()",[],{kind:"delay",unit:"hours"}),
    setting("Dial.pause","Wait between two turns","pause()",[],{kind:"delay",unit:"seconds"}),
    setting("Dial.bounds","Range and step of the fee","bounds()",[],{unit:"%",decimals:2,fields:["lowest","highest","step (percentage points)"]}),
    setting("Dial.halted","Halt of the dial","halted()",[],{kind:"stop",words:["running","halted"]}),
    setting("Station.home","Sender on the first shore","home()",[],{kind:"address"})
  ],
  acts:[
    act("Queue.plan","Queue a plan",["Vote.elected"]),
    act("Queue.run","Run a waiting plan",["anybody"],{after:"Queue.plan",carries:"Office",waits:{setting:"Queue.delay",for:"a plan"}}),
    act("Dial.turn","Turn the fee",["Dial.operator"],{while:["not Dial.halted"],waits:{setting:"Dial.pause",for:"every turn"},
      sets:[{setting:"Ledger.fee",with:"setFee",effect:"Moves it by at most {Dial.bounds step}, between {Dial.bounds lowest} and {Dial.bounds highest}."}]}),
    act("Station.run","Run a letter",["Station.letters"],{carries:"Station"})
  ]
})
const word = (n:number) => n.toString(16).padStart(64,"0")
const on = (where:string,name:string,who:string):Holding => ({right:"harbour/"+name,on:where,who})
function day():Reading {
  const holders = [
    on("shore:vote","Vote.elected","shore:plan"),on("shore:office","Office.queue","shore:queue"),
    on("shore:ledger","Ledger.office","shore:office"),on("shore:ledger","Ledger.office","shore:dial"),on("shore:ledger","Ledger.office","shore:mystery"),
    on("shore:dial","Dial.operator","shore:crew"),on("shore:dial","Dial.owner","shore:office"),
    on("shore:crane","Crane.driver","shore:crew"),on("shore:crane","Crane.watch","shore:watch"),on("shore:crane","Crane.owner","shore:office"),
    on("shore:gate","Gate.keeper","shore:crew"),on("shore:gate","Gate.owner","shore:office"),
    on("isle:ledger","Ledger.office","isle:station")
  ]
  const key = {kind:"key" as const}, contract = {kind:"contract" as const}
  const values = [["Dial.bounds","shore:dial","0x"+word(0)+word(1000)+word(200)],["Dial.halted","shore:dial","0"],["Dial.pause","shore:dial","28800"],
    ["Ledger.fee","shore:ledger","300"],["Ledger.toll","isle:ledger","7"],["Queue.delay","shore:queue","48"],["Station.home","isle:station","shore:office"]]
  const sorted = <T extends {on:string}>(rows:T[],id:(row:T) => string) => rows.sort((a,b) => [id(a),a.on].join() < [id(b),b.on].join() ? -1 : 1)
  return {id:"day",kind:"observed",files:["answers.json"],no:[],
    networks:Object.fromEntries(["shore","isle"].map((n,i) => [n,{block:i+1,hash:"0x"+"1".repeat(64),time:"2026-02-01T00:00:00Z"}])),
    contracts:{"shore:vote":"harbour/Vote","shore:queue":"harbour/Queue","shore:office":"harbour/Office","shore:ledger":"harbour/Ledger","shore:dial":"harbour/Dial",
      "shore:crane":"harbour/Crane","shore:gate":"harbour/Gate","isle:ledger":"harbour/Ledger","isle:station":"harbour/Station"},
    holders:sorted(holders,h => h.right).sort((a,b) => JSON.stringify([a.right,a.on,"",a.who]) < JSON.stringify([b.right,b.on,"",b.who]) ? -1 : 1),
    complete:sorted([...new Map(holders.map(h => [h.right+h.on,{right:h.right,on:h.on,how:"Read every event."}])).values()],x => x.right),
    values:sorted(values.map(([id,where,value]) => ({setting:"harbour/"+id,on:where,value})),x => x.setting),
    accounts:{"shore:ann":key,"shore:bo":key,"shore:cy":key,"shore:dee":key,"shore:mystery":contract,"shore:plan":contract,
      "shore:crew":{kind:"safe",needs:1,owners:["shore:ann","shore:bo"],modules:[]},
      "shore:watch":{kind:"safe",needs:2,owners:["shore:ann","shore:cy","shore:dee"],modules:[]}}}
}
const names = new Map([["shore:crew","Night crew"],["shore:watch","Harbour watch"],["shore:mystery","Old warehouse"]])
const index = catalog({harbour:harbour()})
const ask = (r = day(),i = index) => authority(i,loadReading(i,r),names)
const fee = "harbour/authority/Ledger.fee", toll = "harbour/authority/Ledger.toll"

test("A question about a setting names each decider once with limits, wait and people",() => {
  const a = ask().who(fee,{on:"shore:ledger"})
  assert.equal(a.now,"3%")
  assert.equal(a.short,"One of two signers of the Night crew can move it by at most 2 percentage points, between 0% and 10%, once every 8 hours. "+
    "Members can set any fee after 48 hours.")
  assert.deepEqual(a.rows.map(r => [r.who,r.people,r.when,r.through]),
    [["Night crew","1 of 2","once every 8 hours","Dial"],["Members","a vote","after 48 hours","Vote, Queue, Office"]])
  // One undescribed holder is one line, not a decider and not a reason to stay silent.
  assert.deepEqual(a.lines,["What one contract could do here is unknown, because nobody has described it."])
  assert.deepEqual(a.folds.find(f => /nobody has described/.test(f.title))!.items,["Old warehouse"])
})

test("An order reaches the second network by letter, and a halted dial leaves only the vote",() => {
  const a = ask().who(toll,{on:"isle:ledger"})
  assert.equal(a.short,"Only Members can set any toll after 48 hours.")
  assert.equal(a.rows[0].through,"Vote, Queue, Office, Station")
  const r = day()
  r.values.find(v => v.setting === "harbour/Dial.halted")!.value = "1"
  const b = ask(r).who(fee,{on:"shore:ledger"})
  assert.deepEqual(b.rows.map(x => x.who),["Members"])
  assert.match(b.lines.join(" "),/Closed now: Turn the fee at Dial. Halt of the dial: halted/)
  // Nobody opened the dial to the ledger of the other shore.
  assert.deepEqual(ask().who(fee,{on:"isle:ledger"}).rows.map(x => x.who),["Members"])
})

test("After a stop the way that the watch misses stays open and only the vote closes it",() => {
  const a = ask().stop("shore:crew")
  assert.match(a.short,/^After a stop the Night crew can still .* It takes two of three signers of the Harbour watch, at once. Only Members can end the rest after 48 hours.$/)
  assert.deepEqual(a.rows.map(r => [r.who,r.what,r.when]),[["Harbour watch",["move goods with the crane (Crane)"],"at once"],["Members",["everything"],"after 48 hours"]])
  assert.deepEqual([...a.rows[0].open!].sort(),["open the gate (Gate)","turn the fee within its limits (Dial)"])
  assert.match(a.lines.join(" "),/Ann signs for the Night crew and the Harbour watch/)
})

test("What an account can do is grouped by purpose, and people are counted by keys",() => {
  const q = ask()
  assert.deepEqual(q.what("shore:crew").rows.map(r => [r.what[0],r.where]).sort(),
    [["move goods with the crane","Crane"],["open the gate","Gate"],["turn the fee within its limits","Dial"]])
  assert.match(q.what("shore:ann").rows.at(-1)!.what[0],/^sign for the Harbour watch, which can remove the driver of the crane/)
  assert.match(q.what("harbour/authority/Vote.elected").short,/^Members can /)
  assert.doesNotMatch(q.what("harbour/authority/Vote.elected").short,/\bIt can/)
  assert.equal(q.people(fee,{on:"shore:ledger"}).short,"Either of two keys can do it alone, Ann or Bo. Or Members after 48 hours.")
  assert.equal(q.people("shore:watch").short,"Two keys are enough, any two of the three signers of the Harbour watch.")
})

test("A plan tells what somebody can newly do before it lists the facts",() => {
  const before = day(), after = structuredClone(before)
  after.id = "plan"
  after.accounts["shore:watch"].needs = 1
  after.values.find(v => v.setting === "harbour/Ledger.fee")!.value = "450"
  const a = diff(index,loadReading(index,before),loadReading(index,after),names)
  assert.equal(a.short,"Ann, Cy or Dee alone can now remove the driver of the crane. Harbour watch now needs one signature instead of two. "+
    "Harbour fee at Ledger changes from 3% to 4.5%.")
  assert.deepEqual(a.rows.map(r => [r.who,r.people,r.was]),[["Harbour watch","1 of 3","2 of 3, at once"]])
})

test("A plan that only changes settings says so and shows each of them before and after",() => {
  const before = day(), after = structuredClone(before), h = harbour()
  after.id = "plan"
  after.values.find(v => v.setting === "harbour/Ledger.fee")!.value = "450"
  const one = diff(index,loadReading(index,before),loadReading(index,after),names)
  assert.equal(one.short,"Nobody gained or lost a power. Harbour fee at Ledger changes from 3% to 4.5%.")
  assert.deepEqual(one.tables,[{title:"Settings",columns:["Setting","Where","Before","After"],rows:[["Harbour fee","Ledger","3%","4.5%"]]}])
  // From three settings on the table tells more than sentences do. A record of the past stays out of both.
  h.settings.find(s => s.id === "Ledger.fee")!.kind = "record"
  assert.equal(diff(catalog({harbour:h}),before,after).tables,undefined)
})

test("An index gives its name and its unit to an amount that has none",() => {
  const h = harbour(), before = day(), limit = "0x"+"5f".repeat(32)
  h.settings.push({...h.settings.find(s => s.id === "Ledger.fee")!,id:"Ledger.room",title:"Room for one purpose",read:"room({per})",per:"purpose",unit:undefined,decimals:undefined} as never)
  before.values.push({setting:"harbour/Ledger.room",on:"shore:ledger",per:limit,value:"2500000"} as never)
  before.values.sort((a,b) => a.setting < b.setting ? -1 : a.setting > b.setting ? 1 : 0)
  const after = structuredClone(before), i = catalog({harbour:h})
  after.id = "plan"
  after.values.find(v => v.per === limit)!.value = "5000000"
  const row = () => diff(i,before,after,new Map([...names,[limit,"Hay for the stable"]])).tables![0].rows[0]
  assert.deepEqual(row().slice(1),["Ledger for Hay for the stable","2,500,000","5,000,000"])
  i.units = new Map([[limit,{unit:"bales",decimals:6}]])
  assert.deepEqual(row().slice(1),["Ledger for Hay for the stable","2.5 bales","5 bales"])
  h.settings.find(s => s.id === "Ledger.room")!.unit = "per second"
  const j = catalog({harbour:h})
  j.units = i.units
  assert.deepEqual(diff(j,before,after).tables![0].rows[0].slice(2),["2.5 bales per second, 216,000 a day","5 bales per second, 432,000 a day"])
  // The same amount twice in a row of the table would only confuse.
  after.values.find(v => v.per === limit)!.value = "2500001"
  const slight = diff(i,before,after,new Map([...names,[limit,"Hay for the stable"]]))
  assert.equal(slight.tables,undefined)
  assert.deepEqual(slight.folds.map(f => [f.title,f.items]),[["Changes smaller than the rounding",["Room for one purpose at Ledger for Hay for the stable from 2500000 to 2500001."]]])
})

test("The values of a contract stand side by side, and what is at zero is only counted",() => {
  const h = harbour(), r = day(), of = (id: string) => "harbour/authority/"+id
  const room = {...h.settings.find(s => s.id === "Ledger.fee")!,id:"Ledger.room",title:"Room",read:"room({per})",per:"purpose",unit:"bales",decimals:undefined}
  h.settings.push(room as never,{...room,id:"Ledger.used",title:"Used"} as never)
  for (const [setting,per,value] of [["room","HAY-A","12"],["room","oats","0"],["used","HAY-A","1"],["used","oats","0"]]) r.values.push({setting:"harbour/Ledger."+setting,on:"shore:ledger",per,value} as never)
  const q = authority(catalog({harbour:h}),r,names), a = q.now([of("Ledger.room"),of("Ledger.used")])
  assert.equal(a.short,"One entry is in use.")
  assert.deepEqual(a.tables![0].columns,["Where","Room","Used"])
  assert.deepEqual(a.tables![0].rows,[["Ledger for HAY-A","12 bales","1 bale"]])
  assert.deepEqual(a.lines,["One more entry stands at zero.","One entry was not read."])
  assert.deepEqual(q.now([of("Ledger.fee")]).tables![0].rows,[["Ledger","3%"]])
  assert.throws(() => q.now([of("Ledger.fee"),of("Ledger.room")]),/one contract with the same index/)
})

test("A plan that moves an order says who can no longer stop it, who newly can and where nobody can",() => {
  const index = catalog({harbour:harbour()}), before = day()
  // The watch at the crane is exchanged. Then the crane has no watch at all.
  const swap = (who:string[]):Reading => {
    const next = structuredClone(before)
    next.id = "next"
    next.holders = [...next.holders.filter(h => h.right !== "harbour/Crane.watch"),...who.map(w => on("shore:crane","Crane.watch",w))]
    return next
  }
  const other = "shore:newcomer"
  const moved = swap([other])
  moved.accounts[other] = before.accounts[other] = {kind:"key"}
  const told = diff(index,before,moved).short
  assert.ok(told.startsWith("Two of three signers of Watch can no longer stop Crew at Crane. Newcomer can now stop Crew at Crane. Newcomer can now remove"),told)
  assert.match(diff(index,before,swap([])).short,/Nobody can stop Crew at once at Crane\./)
})
test("An answer with several parts shows each of them in its own unit",() => {
  const word = (x:bigint | number) => BigInt(x).toString(16).padStart(64,"0"), ascii = (s:string) => Buffer.from(s).toString("hex")
  const show = (d:object,value:string) => amount({kind:"record",...d} as never,value,id => "Name of "+id)
  assert.equal(show({fields:["last change (time)","window (seconds)","used","open (yes or no)"],unit:"USDS",decimals:18},"0x"+word(0)+word(86400)+word(25n*10n**17n)+word(1)),
    "last change never, window 24 hours, used 2.5 USDS, open yes")
  assert.equal(show({kind:"code",fields:["payload (account)","deadline (time)"]},"0x"+word(0)+word(0)),"payload none, deadline never")
  assert.equal(show({fields:["payload (account)"]},"0x"+word(0x105d08cd93f31ecec6f60b22d37ef9b56125307fn)),"payload 0x105d…307f")
  assert.equal(show({unit:"account"},"shore:0x0000000000000000000000000000000000000000"),"none")
  assert.equal(show({unit:"account"},"shore:ann"),"Name of shore:ann")
  // One word holds a short name. A longer text says first where it starts and how long it is.
  assert.equal(show({unit:"text"},"0x"+ascii("ETH-A").padEnd(64,"0")),"ETH-A")
  assert.equal(show({unit:"text"},BigInt("0x"+ascii("ETH-A").padEnd(64,"0")).toString()),"ETH-A")
  assert.equal(show({unit:"text"},"0x"+word(32)+word(6)+ascii("1.20.0").padEnd(64,"0")),"1.20.0")
  assert.deepEqual(["0","1"].map(v => show({unit:"yes or no"},v)),["no","yes"])
  assert.equal(show({unit:"growth per second",decimals:27},"0"),"not set")
  const most = ((1n << 256n)-1n).toString()
  assert.deepEqual([{},{top:"no limit"}].map(d => show({...d,kind:"limit",unit:"USDS",decimals:18},most)),["the largest number there is","no limit"])
  assert.equal(show({unit:"tokens per second",decimals:18},"0"),"0 tokens per second")
  assert.equal(show({fields:["last block","code"]},"0x"+word(26713777)+word(1n << 200n)),"last block 26,713,777, code 0x0000…0000")
  assert.deepEqual(["dollars","tokens per share","savings shares","USDS"].map(unit => show({unit,decimals:2},"100")),["1 dollar","1 token per share","1 savings share","1 USDS"])
})

test("Records about amounts, waits and conditions have to fit together",() => {
  const broken = (edit:(d:Authority) => void) => { const d = harbour(); edit(d); return () => catalog({harbour:d}) }
  assert.throws(broken(d => d.acts[2].while = ["Dial.nothing"]),/needs harbour\/Dial.nothing in settings or rights/)
  assert.throws(broken(d => d.acts[2].sets![0].effect = "Moves it by {Dial.nothing}."),/needs harbour\/Dial.nothing in settings/)
  assert.throws(broken(d => d.rights[0].decider = {who:"Members"} as never),/people/)
})

test("A deed becomes one phrase and says “can” only once",() => {
  const known = new Set(["sets","adds","removes","chooses","stops"])
  assert.equal(can("Sets the fee, adds keepers and can stop loans.",known),"set the fee, add keepers and stop loans")
  assert.equal(can("Chooses which clerks the job can call and can remove them.",known),"choose which clerks the job can call and remove them")
  assert.equal(can("Can stop loans.",known),"stop loans")
})
