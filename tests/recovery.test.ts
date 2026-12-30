import assert from "node:assert/strict"
import { existsSync, rmSync, symlinkSync } from "node:fs"
import test from "node:test"
import { Answers } from "../src/answers.ts"
import { ask } from "../src/ask.ts"
import { exitCode, parse } from "../src/commands.ts"
import { bytes, read, replace, write } from "../src/files.ts"
import { packetText } from "../src/packetText.ts"
import { reader, source } from "../src/pages.ts"
import { run } from "../src/receipts.ts"
import { sign } from "../src/sign.ts"
import { load } from "../src/workspace.ts"
import { pool, edit, judge } from "./helpers.ts"

const evidence = "dossiers/pool/evidence.json", section = "dossiers/pool/behaviors/claims.json"
const searches = "dossiers/pool/searches.json", book = "dossiers/pool/reviews.json"
const page = "pool/claims/payment", full = page+"/claims/full", calls = page+"/claims/calls"
const exercise = "pool/run/exercise", short = "pool/search/short"

test("A search step can cite another claim about a listed function",t => {
  const root = pool(t)
  edit(root,searches,r => r.searches[0].steps[0].calls[0].claim = full)
  const w = load(root)
  assert.deepEqual(w.mistakes,[])
  assert.ok(w.get(short).rests.has(full))
  edit(root,searches,r => r.searches[0].steps[0].calls[0].function = "Pool.pay")
  const broken = new Answers(load(root))
  const report = broken.verify([],false,true)
  assert.equal(report.mistakes.length,1)
  assert.equal(report.mistakes[0].address,short)
  assert.match(report.mistakes[0].reasons.join(),/Pool.pay.*operations\/release/)
  assert.equal(report.standing![short].is,"open")
  assert.deepEqual(broken.verify([exercise]).mistakes,[])
})

test("Independent file and citation mistakes leave other answers and signatures usable",async t => {
  const root = pool(t)
  run(load(root),exercise,{save:true})
  replace(root,searches,"{")
  edit(root,"dossiers/properties/freeze.json",r => r.extra = true)
  edit(root,section,r => {
    r.behaviors[0].claims[0].evidence[0].from = "run/absent"
    r.behaviors[0].sources = ["pool.mjs#L500","pool.mjs#L501"]
  })
  const w = load(root), a = new Answers(w), report = a.verify([],false,true)
  assert.equal(report.checked,w.entries.size)
  assert.equal(Object.keys(report.standing!).length,report.checked)
  assert.equal(report.mistakes.length,4,JSON.stringify(report.mistakes))
  assert.equal(report.mistakes.filter(i => i.file === searches).length,1)
  assert.match(report.mistakes.find(i => i.address === full)!.reasons.join(),/run\/absent/)
  assert.equal(report.mistakes.find(i => i.address === page)!.reasons.length,2)
  assert.equal(report.standing![calls].is,"open")
  assert.match(report.standing![calls].reasons.join(),/searches.json.*invalid JSON/)
  assert.equal(a.verify([calls]).mistakes.length,1)
  assert.equal(a.verify([short]).mistakes.length,1)
  assert.equal(exitCode(a.verify([exercise])),0)
  assert.equal(exitCode(report),1)
  assert.ok(a.find(["payment"]).answers.length)
  const view = reader(w)
  for (const id of w.entries.keys()) assert.doesNotThrow(() => view.page(id),id)
  assert.match((await ask(w,["stop","pool:operator"],{reading:"readings/today"}) as {short:string}).short,/both signers of the freezer/)
  judge(root,exercise)
  assert.equal(new Answers(load(root)).read(exercise).standing.is,"read")
})

test("A mistake in the file of names is reported and costs only the names",async t => {
  const root = pool(t), before = load(root)
  const who = async (w:ReturnType<typeof load>) => (await ask(w,["who","controls/authority/Pool.limit"],{reading:"readings/today"}) as {short:string}).short
  assert.match(await who(before),/operator of the pool/)
  replace(root,"dossiers/names.json",'{"pool:operator":7}')
  const w = load(root), report = new Answers(w).verify([],false,true)
  assert.deepEqual(report.mistakes.map(i => i.file),["dossiers/names.json"])
  assert.match(await who(w),/^One of two signers of Operator can set any withdrawal limit/)
})

test("A broken file has one repair even with receipts, reviews and several users",t => {
  const root = pool(t)
  run(load(root),exercise,{save:true})
  judge(root,exercise)
  judge(root,calls)
  for (const value of ["{","{}"]) {
    replace(root,evidence,value)
    const w = load(root), report = new Answers(w).verify([],true,true)
    assert.equal(report.mistakes.length,1,JSON.stringify(report.mistakes))
    assert.equal(report.mistakes[0].file,evidence)
    assert.ok(!w.entries.has(exercise))
    for (const id of [full,calls,"receipts/pool/run-exercise"]) {
      assert.equal(report.standing![id].is,"open")
      assert.match(report.standing![id].reasons.join(),/evidence.json/)
    }
    assert.ok(reader(w).page(page))
  }
})

test("A damaged review book cannot be replaced by a signature",t => {
  const root = pool(t)
  write(root,book,"{")
  const w = load(root)
  assert.equal(w.mistakes.length,1)
  assert.match(new Answers(w).read(calls).standing.reasons.join(),/reviews.json/)
  assert.throws(() => sign(w,[calls],{as:"reader"}),/Repair.*reviews.json/)
  assert.equal(read(root,book),"{")
})

test("A broken authority file or reading leaves the rest of the workspace usable",t => {
  const root = pool(t), file = "dossiers/controls/authority.json", original = read(root,file)
  replace(root,file,"{")
  let w = load(root)
  assert.equal(w.mistakes.length,1)
  assert.equal(w.readings.size,0)
  assert.match(w.get("readings/today").problems.join(),/authority.json/)
  assert.deepEqual(reader(w).directory().settings,[])
  replace(root,file,original)
  edit(root,file,r => r.settings[0].set[0].by = ["Pool.absent"])
  w = load(root)
  assert.equal(w.mistakes.length,1)
  assert.match(w.mistakes[0].reasons.join(),/Pool.absent/)
  assert.doesNotThrow(() => reader(w).directory())
  replace(root,file,original)
  edit(root,"dossiers/readings/today.json",r => r.holders.reverse())
  w = load(root)
  assert.equal(w.mistakes.length,1)
  assert.match(w.get("readings/one-key").problems.join(),/today.json/)
  assert.equal(w.readings.size,0)
})

const ref = "@pool/Pool.sol", checkout = "vendor/Pool.sol", text = "one\ntwo\n"
const hash = bytes(text), cache = "dossiers/.scratch/sources/"+hash
function pin(root:string) {
  edit(root,"dossiers/sources.json",r => r.sources.pool = {repository:"Example",commit:"a".repeat(40),
    checkout:"vendor",files:{"Pool.sol":hash}})
  edit(root,section,r => r.behaviors[0].sources = [ref+"#L2"])
  edit(root,evidence,r => r.evidence[1].files.push(ref))
}

test("Absent pins preserve reviews and receipts but cannot run evidence",t => {
  const root = pool(t)
  pin(root)
  write(root,checkout,text)
  const saved = run(load(root),exercise,{save:true})
  assert.equal(saved.record.outcome,"finished",saved.record.note)
  judge(root,exercise)
  rmSync(root+"/"+checkout)
  const w = load(root), a = new Answers(w)
  assert.equal(w.hash(ref),hash)
  assert.equal(a.read(exercise).standing.is,"read")
  assert.equal(a.read(exercise).standing.review?.below[ref],hash)
  assert.equal(exitCode(a.verify([exercise])),0)
  assert.deepEqual(a.verify([]).missingSources,{count:1})
  assert.equal(parse(["verify","--missing-sources"]).flags["missing-sources"],"yes")
  assert.deepEqual(a.verify([],false,true,true).missingSources,{count:1,files:[ref]})
  assert.deepEqual(a.verify(["controls"]).missingSources,{count:0})
  assert.deepEqual(a.read(page).missingSources,[ref])
  assert.match(packetText(w,[w.get(calls)],false).markdown,/not on this computer/)
  assert.throws(() => source(w,ref),/not on this computer/)
  edit(root,"dossiers/sources.json",r => r.sources.pool.files["Pool.sol"] = "c".repeat(64))
  const changed = new Answers(load(root)).read(exercise)
  assert.equal(changed.standing.is,"open")
  assert.equal(changed.standing.review?.current,false)
  replace(root,"exercise.mjs",'import {writeFileSync} from "node:fs"\nwriteFileSync("ran","yes")\n')
  const attempt = run(load(root),exercise,{save:true})
  assert.equal(attempt.record.outcome,"unavailable")
  assert.match(attempt.record.note,/Supply.*Pool.sol/)
  assert.ok(!existsSync(root+"/ran"))
})

test("The checkout wins over the cache and only verified pinned bytes can be displayed",t => {
  const root = pool(t)
  pin(root)
  edit(root,section,r => r.behaviors[0].sources = [ref+"#L3"])
  let w = load(root)
  assert.deepEqual(w.mistakes,[])
  write(root,cache,text)
  assert.ok(w.inputs.changed())
  w = load(root,w.inputs)
  assert.equal(w.missingSources.size,0)
  assert.match(w.get(page).problems.join(),/range/)
  assert.deepEqual(source(w,ref+"#L2").lines,["one","two"])
  assert.throws(() => source(w,cache),/cited input/)
  write(root,checkout,"wrong")
  assert.ok(w.inputs.changed())
  w = load(root,w.inputs)
  assert.equal(w.mistakes.length,1)
  assert.match(w.get(page).problems.join(),/pinned bytes/)
  assert.throws(() => source(w,ref),/differs/)
  replace(root,checkout,text)
  replace(root,cache,"wrong")
  assert.equal(load(root).path(ref),checkout)
  edit(root,"dossiers/sources.json",r => delete r.sources.pool.checkout)
  w = load(root)
  assert.throws(() => w.hash(ref),/pinned bytes/)
  assert.throws(() => source(w,ref),/differs/)
  rmSync(root+"/"+cache)
  symlinkSync("../../../vendor/Pool.sol",root+"/"+cache)
  assert.match(load(root).get(page).problems.join(),/link/)
  replace(root,"dossiers/sources.json","{")
  w = load(root)
  assert.equal(w.mistakes.length,1)
  assert.match(w.get(page).problems.join(),/sources.json/)
})

test("A malformed outline cannot turn unknown collections into broken citations",t => {
  const root = pool(t)
  replace(root,"dossiers/workspace.json","{")
  const w = load(root), report = new Answers(w).verify([],false,true)
  assert.equal(report.mistakes.length,1,JSON.stringify(report.mistakes))
  assert.ok(w.entries.has("properties/freeze"))
  assert.ok(!w.entries.has("workspace"))
  assert.match(w.get("components/pool/operations/release").problems.join(),/workspace.json/)
})

test("A malformed receipt cannot leave a reviewed run standing",t => {
  const root = pool(t)
  const {file} = run(load(root),exercise,{save:true})
  judge(root,exercise)
  replace(root,file,"[]")
  const report = new Answers(load(root)).verify([exercise],false,true)
  assert.equal(report.mistakes.length,1)
  assert.equal(report.mistakes[0].file,file)
  assert.match(report.standing![exercise].reasons.join(),/run-exercise.json/)
  assert.equal(report.standing![exercise].is,"open")
})
