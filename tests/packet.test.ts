import test, {type TestContext} from "node:test"
import assert from "node:assert/strict"
import { existsSync, readdirSync, symlinkSync } from "node:fs"
import { resolve } from "node:path"
import { Answers } from "../src/answers.ts"
import { commandLine, parse } from "../src/commands.ts"
import { bytes, pretty, read, replace, write } from "../src/files.ts"
import { run } from "../src/receipts.ts"
import { load } from "../src/workspace.ts"
import { edit, judge, pool, state } from "./helpers.ts"

const page = "pool/claims/payment", calls = page+"/claims/calls", full = page+"/claims/full"
const section = "dossiers/pool/behaviors/claims.json", book = "dossiers/pool/reviews.json"
const exercise = "pool/run/exercise", property = "properties/withdrawal-capacity"
const argument = property+"/arguments/shortfall"
const cli = (root:string,...args:string[]) => commandLine([...args,"--root",root])
async function send(root:string,name:string,...args:string[]) {
  const result = await cli(root,"packet",...args,"--out",name,"--key",name+".json")
  const {packets} = JSON.parse(read(root,name+".json"))
  assert.equal(packets.length,result.packets.length)
  assert.deepEqual(readdirSync(root+"/"+name),packets.map((p:any) => p.file))
  return packets.map((p:any) => ({...p,text:read(root,name+"/"+p.file)}))
}

test("The pool puts the statement, citations, limits and numbered code on the same page",async t => {
  const root = pool(t)
  const [claims,args,evidence] = await send(root,"round",page,argument,exercise)
  assert.deepEqual(claims.subjects,[full,page+"/claims/balance",calls])
  assert.ok(!claims.mistake)
  for (const s of ["Some packets contain a mistake that we put there.","Release alone leaves one unit unpaid",
      "The theorem describes the ledger.","theorem capacity","One unit can be released",
      "model funded","pool.mjs#L7-L35","The test checks the return values","Only these call orders",
      '23    attempt(partial, "pay", 2n, false', "The pool refuses two units"]) assert.ok(claims.text.includes(s),s)
  for (const s of ["The saver uses only release and pay.","Only assets available at the start",
      "Any finite sequence","The reservation leaves one unit","The initial one-unit deficit"]) assert.ok(args.text.includes(s),s)
  assert.match(evidence.text,/No saved receipt/)
  assert.match(evidence.text,/assert\.deepEqual\(state/)
  assert.ok(!existsSync(root+"/"+book))
})

function paid(t:TestContext,count=5) {
  const root = pool(t)
  edit(root,section,s => {
    const b = s.behaviors[0]
    const statements = ["The first payment of two returns false.","The first payment of one returns true.",
      "The next request for one returns false.","The funded payment of two returns true.",
      "The release returns true."]
    b.claims = Array.from({length:count},(_,i) => ({id:i ? "call"+i : "calls",statement:statements[i%5],
      evidence:[{from:"run/exercise",role:"supports",shows:"The test compares each call with the expected result."}]}))
    delete b.example
  })
  edit(root,"dossiers/pool/arguments.json",s => s.arguments[0].evidence = [calls])
  run(load(root),exercise,{save:true})
  return root
}
const reply = (root:string,rows:any[]) => replace(root,"answers.jsonl",rows.map(row => JSON.stringify(row)).join("\n"))
const flags = ["sign","--input","answers.jsonl","--as","reader","--key","round.json"]
const answers = (p:any) => p.subjects.map((subject:string) => ({subject,judgment:"accept"}))
const catchIt = (p:any) => answers(p).map((a:any) => a.subject === p.mistake.subject ?
  {...a,judgment:"object",because:"The return value in exercise.mjs lines 22 to 28 is the opposite."} : a)

test("One reversal contradicts the pool calls. Missing it or omitting it signs nothing",async t => {
  const root = paid(t), [p] = await send(root,"round",page)
  const {subject,original,changed} = p.mistake
  const testLines = [23,24,25,28,22]
  const assertion = read(root,"exercise.mjs").split("\n")[testLines[p.subjects.indexOf(subject)]-1]
  assert.ok(p.text.includes(assertion))
  assert.ok(assertion.includes(", "+original.split(" ").at(-1).slice(0,-1)+","))
  assert.ok(!assertion.includes(", "+changed.split(" ").at(-1).slice(0,-1)+","))
  assert.equal(p.text.split("Some packets contain a mistake that we put there.").length,2)
  assert.ok(p.text.includes(changed) && !p.text.includes(original))
  assert.equal(load(root).get(subject).record.statement,original)
  for (const rows of [answers(p),answers(p).filter((a:any) => a.subject !== subject)]) {
    reply(root,rows)
    const result = await cli(root,...flags)
    assert.match(result.skipped[0].reason,/missed/)
    assert.deepEqual(result.preview,[])
    assert.equal((await cli(root,...flags,"--seen",result.seen)).saved,false)
    assert.ok(!existsSync(root+"/"+book))
  }
})

test("One missed packet leaves the other free to sign. Its real objection needs a later answer",async t => {
  const root = paid(t,10), [a,b] = await send(root,"round",page,"--size","5")
  const rows = catchIt(b), objection = rows.find((r:any) => r.judgment === "accept")
  Object.assign(objection,{judgment:"object",because:"Line 24 also needs a balance check."})
  reply(root,[...answers(a),...rows])
  const preview = await cli(root,...flags)
  assert.equal(preview.skipped[0].file,a.file)
  assert.equal(preview.withheld[0].subject,b.mistake.subject)
  assert.match(preview.withheld[0].because,/opposite/)
  assert.equal(preview.preview.length,4)
  assert.ok(!existsSync(root+"/"+book))
  reply(root,[...answers(a),...rows.map((row:any) => row.subject === b.mistake.subject ?
    {...row,because:"A different objection."} : row)])
  await assert.rejects(cli(root,...flags,"--seen",preview.seen),/current preview/)
  reply(root,[...answers(a),...rows])
  await cli(root,...flags,"--seen",preview.seen)
  const reviews = JSON.parse(read(root,book)).read
  assert.equal(Object.keys(reviews).length,4)
  for (const id of [...a.subjects,b.mistake.subject]) assert.ok(!reviews[id])
  assert.equal(reviews[objection.subject].because,objection.because)
  assert.equal(state(root,objection.subject).is,"open")
  assert.throws(() => judge(root,objection.subject,{because:objection.because}),/Answer the objection/)
  judge(root,objection.subject,{because:"The attempt helper compares both balances on line 19."})
  assert.equal(state(root,objection.subject).is,"read")
  const unread = await send(root,"next",page,"--unread","--size","4")
  assert.deepEqual(unread.flatMap((p:any) => p.subjects),[...a.subjects,b.mistake.subject])
})

test("The key catches changed claims and citations even before the first preview",async t => {
  const root = paid(t), [p] = await send(root,"round",page)
  reply(root,catchIt(p))
  const original = read(root,section)
  edit(root,section,s => s.behaviors[0].claims[p.subjects.indexOf(p.mistake.subject)].statement = "A changed result.")
  await assert.rejects(cli(root,...flags),/changed since/)
  replace(root,section,original)
  edit(root,section,s => s.behaviors[0].claims[0].consequence = "The saver needs more funds.")
  await assert.rejects(cli(root,...flags),/changed since/)
  replace(root,section,original)
  edit(root,"dossiers/pool/evidence.json",s => s.evidence[1].limits.push("One amount."))
  await assert.rejects(cli(root,...flags),/changed since/)
  reply(root,[{subject:exercise,judgment:"accept",because:"Unexpected."}])
  await assert.rejects(cli(root,...flags),/no subject/)
  assert.ok(!existsSync(root+"/"+book))
})

test("Changed pages lead, then property claims. A random sample contains only current independent readings",async t => {
  const root = pool(t)
  run(load(root),exercise,{save:true})
  edit(root,section,s => {
    const b = s.behaviors[0]
    s.behaviors = ["other","changed","sample"].map(id => ({...b,id,example:undefined,claims:[b.claims[2]]})).concat(b)
  })
  const id = (name:string) => "pool/claims/"+name+"/claims/calls"
  for (const name of ["changed","sample"]) judge(root,id(name))
  judge(root,id("other"),{as:"author"})
  edit(root,section,s => s.behaviors[1].claims[0].when = "After release.")
  const selected = await send(root,"ordered","pool/claims","--unread","--size","3")
  assert.deepEqual(selected.map((p:any) => p.subjects),[[id("changed")],[full,page+"/claims/balance",calls],[id("other")]])
  assert.deepEqual((await send(root,"sample","pool/claims","--sample","1"))[0].subjects,[id("sample")])
  const both = await send(root,"both","pool/claims","--unread","--sample","1","--size","3")
  assert.deepEqual(both.at(-1).subjects,[id("other"),id("sample")])
  await assert.rejects(send(root,"bad",page,"--size","0"),/positive/)
  await assert.rejects(send(root,"bad",page,"--sample","1.1"),/nonnegative/)
})

test("A packet keeps the key private even through an alias and refuses to overwrite a round",async t => {
  const root = pool(t)
  await assert.rejects(cli(root,"packet",page,"--out","round","--key","round/secret.json"),/outside/)
  await send(root,"round",page)
  symlinkSync(resolve(root,"round"),root+"/alias","dir")
  await assert.rejects(cli(root,"packet",page,"--out","round","--key","alias/secret.json"),/outside/)
  await assert.rejects(send(root,"round",page),/empty/)
  await assert.rejects(cli(root,"sign",calls,"--as","reader","--key","round.json"),/--input/)
})

test("Named tests, rule ranges and pinned sources keep every cited line and disclose missing files",async t => {
  const root = pool(t)
  write(root,"Pay.t.sol","// preamble\n".repeat(119)+"function testPaid() public {\n"+"  pay();\n".repeat(40)+"  assertEq(middle, 3);\n"+"  pay();\n".repeat(39)+"  assertEq(left, 1);\n}\n// unrelated\n")
  write(root,"Payment.spec","// first\nrule exact {\n    assert paid == 1;\n}\n// other\n")
  write(root,"vendor/Pay.sol","// first\nrequire(free >= amount);\n// other\n")
  edit(root,"dossiers/sources.json",s => s.sources.pool = {repository:"Example",commit:"a".repeat(40),checkout:"vendor",
    files:{"Pay.sol":bytes(read(root,"vendor/Pay.sol"))}})
  edit(root,"dossiers/pool/evidence.json",s => s.evidence[1].files.push("Pay.t.sol"))
  write(root,"dossiers/pool/certora/projects.json",pretty({projects:[{id:"paid",title:"Check the payment",
    version:"1",compiler:"Example",provenance:"Local example.",config:"pay.conf",source:"@pool/Pay.sol",
    spec:"Payment.spec",rules:[{name:"exact",title:"The amount matches",kind:"rule",lines:"L2-L4"}],
    assumptions:["One asset."],limits:["One caller."],sanity:["basic"]}]}))
  edit(root,section,s => {
    const b = s.behaviors[0], c = b.claims[2]
    b.sources = ["@pool/Pay.sol#L2"]
    c.exception = "A refusal leaves the debt unchanged."
    c.consequence = "One unit remains due."
    c.evidence[0].at = "Pay.t.sol · testPaid"
    c.evidence.push({from:"rule/paid/exact",role:"supports",shows:"The rule checks the amount."})
  })
  const [p] = await send(root,"round",calls)
  for (const term of ["120  function testPaid","201    assertEq(left, 1)","161    assertEq(middle, 3)","2  require(free >= amount)",
    "3      assert paid == 1","One asset.","One caller.","One unit remains due.","A refusal leaves the debt unchanged."])
    assert.ok(p.text.includes(term),term)
  assert.doesNotMatch(p.text,/preamble|unrelated|\/\/ other/)
  replace(root,"vendor/Pay.sol","changed bytes\n")
  assert.match((await send(root,"missing",calls))[0].text,/differs from its pinned source/)
})

test("The standing map is optional and agrees with a read at every checked address",t => {
  const root = pool(t), w = load(root), a = new Answers(w)
  assert.equal(parse(["verify","--standing"]).flags.standing,"yes")
  assert.ok(!a.verify([]).standing)
  for (const ids of [[],[property]]) {
    const report = a.verify(ids,true,true)
    assert.equal(Object.keys(report.standing!).length,report.checked)
    for (const [id,standing] of Object.entries(report.standing!)) assert.deepEqual(standing,a.read(id).standing)
    assert.equal(report.standing![property].is,"open")
  }
})

test("A page names whole files. A citation without a place quotes at most two inputs",async t => {
  const root = pool(t)
  for (const file of ["page","first","second","third"]) write(root,file+".mjs","// "+file+" body\n")
  edit(root,section,s => {
    const b = s.behaviors[0]
    b.sources = ["page.mjs","pool.mjs#L7-L15","pool.mjs#L12-L18"]
    b.claims[2].evidence.length = 1
  })
  edit(root,"dossiers/pool/evidence.json",s => s.evidence[1].files = ["first.mjs","second.mjs","third.mjs","observation.json"])
  const [p] = await send(root,"few",calls)
  assert.match(p.text,/Whole files.*page.mjs/)
  assert.match(p.text,/Further files.*third.mjs.*observation.json/)
  assert.match(p.text,/first body/)
  assert.match(p.text,/second body/)
  assert.doesNotMatch(p.text,/page body|third body/)
  assert.match(p.text,/12 to 15 in excerpt 1/)
  assert.equal(p.text.match(/^ +13  /gm).length,1)
})

test("Long packets split at page boundaries without losing the middle of a named test",async t => {
  const root = paid(t,20)
  edit(root,"dossiers/pool/evidence.json",s => s.evidence[1].files.push("Long.t.sol"))
  let code = ""
  edit(root,section,s => {
    const b = s.behaviors[0]
    for (const [i,c] of b.claims.entries()) {
      c.evidence[0].at = "Long.t.sol · testPay"+i
      code += "function testPay"+i+"() public {\n"+"  require(ready == true);\n".repeat(100)+
        "  assertEq(amount, "+i+");\n"+"  require(paid == true);\n".repeat(100)+"}\n"
    }
    s.behaviors = [b,{...b,id:"retry",claims:b.claims.splice(10)}]
  })
  write(root,"Long.t.sol",code)
  const packets = await send(root,"long","pool/claims","--size","20")
  assert.deepEqual(packets.map((p:any) => p.subjects.length),[10,10])
  assert.equal(new Set(packets.flatMap((p:any) => p.subjects)).size,20)
  for (const [n,p] of packets.entries()) {
    assert.ok(p.text.trim().split(/\s+/).length <= 12000)
    assert.ok(p.mistake && p.subjects.includes(p.mistake.subject))
    for (let i=0;i<10;i++) assert.ok(p.text.includes("assertEq(amount, "+(10*n+i)+");"))
  }
})

test("A named range inside a long file survives a short preview and unrelated page sources",async t => {
  const root = pool(t)
  write(root,"one.mjs","// other background\n".repeat(50))
  write(root,"two.mjs","// second background\n".repeat(50))
  write(root,"Range.t.sol","// before\n".repeat(50)+"  assertEq(paid, 42);\n"+"// after\n".repeat(50))
  edit(root,"dossiers/pool/evidence.json",s => s.evidence[1].files = ["Range.t.sol"])
  edit(root,section,s => {
    const b = s.behaviors[0]
    b.sources = ["one.mjs#L1-L40","two.mjs#L1-L40"]
    b.claims[2].evidence[0].at = "Range.t.sol · pay, lines 50 to 52"
    b.claims[2].evidence.push({from:"run/exercise",role:"supports",shows:"The amount is 42."})
  })
  const [p] = await send(root,"range",calls)
  assert.match(p.text,/Other page sources.*one.mjs#L1-L40.*two.mjs#L1-L40/)
  assert.doesNotMatch(p.text,/other background|second background/)
  assert.match(p.text,/Range.t.sol#L50-L52/)
  assert.match(p.text,/51    assertEq\(paid, 42\)/)
})
