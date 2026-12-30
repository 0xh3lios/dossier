import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { pool } from "./helpers.ts"
import { commandLine } from "../src/commands.ts"
function cli(root:string,...args:string[]) {
  const p = spawnSync(process.execPath,["bin/dossier",...args,"--root",root,"--json"],{encoding:"utf8"})
  assert.equal(p.status,0,p.stdout+p.stderr)
  return JSON.parse(p.stdout)
}
test("Help separates a comparison from a setup and reports the option to fix",async t => {
  const root = pool(t)
  const call = (...args:string[]) => commandLine(["--root",root,...args])
  const [help] = (await call("ask","--help")).usage
  assert.match(help,/diff <base> <other>, or setup <reading> \[<other>\] \[--save\]/)
  await assert.rejects(call("ask","diff","readings/today"),/diff <base> <other>/)
  await assert.rejects(call("read","pool","--typo"),/unknown option --typo/)
  assert.equal((await commandLine(["--version"])).text,JSON.parse(readFileSync("package.json","utf8")).version)
  await assert.rejects(call("ask","who","x","--reading","--json"),/value for --reading/)
})

test("Read and find return the same behavior with its evidence",t => {
  const root = pool(t)
  const found = cli(root,"find","payment").answers[0]
  assert.equal(found.address,"pool/claims/payment")
  assert.deepEqual(cli(root,"read",found.address),found)
  assert.ok(found.restsOn.includes(found.address+"/claims/full"))
  assert.equal(cli(root,"guide").topics.length,8)
})
test("New files and the outline change together only on save",async t => {
  const root = pool(t)
  const call = (...args:string[]) => commandLine([...args,"--root",root])
  const address = "properties/enough"
  const preview = await call("new","property",address)
  assert.equal(preview.writes.length,2)
  assert.ok(!existsSync(root+"/dossiers/"+address+".json"))
  await call("new","property",address,"--save")
  assert.equal((await call("read",address)).standing.is,"open")
  await assert.rejects(call("new","property",address,"--save"))
  await assert.rejects(call("read","pool","--save"))
})
test("A new requirement brings a function that asks and stays open until somebody lists the cases",async t => {
  const root = pool(t), {readFileSync} = await import("node:fs"), code = root+"/dossiers/requirements.mjs", before = readFileSync(code,"utf8")
  const {commandLine} = await import("../src/commands.ts")
  const run = (...args: string[]) => commandLine([...args,"--root",root]) as Promise<any>
  await run("new","requirement","requirements/open-limit","--property","properties/withdrawal-capacity","--save")
  const text = readFileSync(code,"utf8")
  assert.ok(text.startsWith(before.trimEnd()) && text.includes("export const open_limit = {"))
  const {tree} = await run("ask","setup","readings/today"), made = tree.requirements.find((x: any) => x.requirement.id === "open-limit").before
  assert.equal(made.result,"not read")
  assert.ok(made.setup.cases.length)
  assert.match(made.setup.missing.join(),/set complete to true/)
})

test("A saved command receipt can be reviewed only after the full preview",async t => {
  const root = pool(t), id = "pool/calculation/balance"
  const call = (...args:string[]) => commandLine([...args,"--root",root])
  const result = await call("run",id,"--save")
  assert.equal(result.record.outcome,"finished")
  const args = ["sign",id,"--as","reader","--because","The exact difference is one."]
  const preview = await call(...args)
  assert.equal(preview.seen.length,64)
  assert.equal(preview.preview[0].receipt.subject,id)
  await call(...args,"--seen",preview.seen)
  assert.equal((await call("read",id)).standing.is,"read")
  const out = spawnSync(process.execPath,["bin/dossier","read",id,"--root",root],{encoding:"utf8"})
  assert.equal(out.status,0)
  assert.match(out.stdout,/reader accept/)
  assert.ok(out.stdout.includes(result.address))
  assert.match(out.stdout,/The exact difference is one/)
})

test("A packet saves once in address order and rejects a changed comparison", async t => {
  const root = pool(t), call = (...args:string[]) => commandLine([...args,"--root",root])
  const exercise = "pool/run/exercise", claim = "pool/claims/payment/claims/calls"
  const book = "dossiers/pool/reviews.json"
  const {read,write} = await import("../src/files.ts")
  const {edit} = await import("./helpers.ts")
  await call("run",exercise,"--save")
  const flags = ["sign","--as","reader","--input","packet.jsonl"]
  write(root,"packet.jsonl",[{subject:exercise,judgment:"accept",because:"The test checks the return value."},
    {subject:claim,judgment:"accept"}].map(row => JSON.stringify(row)).join("\n"))
  const preview = await call(...flags)
  assert.equal(preview.preview.length,2)
  assert.ok(!existsSync(root+"/"+book))
  edit(root,"dossiers/pool/behaviors/claims.json",s => s.behaviors[0].claims[2].when = "One saver.")
  await assert.rejects(call(...flags,"--seen",preview.seen),/preview/)
  assert.ok(!existsSync(root+"/"+book))
  await call(...flags,"--seen",(await call(...flags)).seen)
  const rows = JSON.parse(read(root,book)).read
  assert.deepEqual(Object.keys(rows),[claim,exercise])
  assert.equal(rows[claim].because,undefined)
  assert.equal((await call("read",claim)).standing.is,"read")
  const both = ["sign",claim,exercise,"--as","author","--because","I checked the balances."]
  await call(...both,"--seen",(await call(...both)).seen)
  assert.equal((await call("read",claim)).standing.is,"stands")
  await assert.rejects(call("sign",exercise,"--as","author"),/reason/)
  await assert.rejects(call("sign",claim,claim,"--as","reader"),/duplicate/)
})

test("A dossier expands once and stale selection ignores unread judgments",async t => {
  const root = pool(t), call = (...args:string[]) => commandLine([...args,"--root",root])
  const {edit} = await import("./helpers.ts")
  const {read,replace} = await import("../src/files.ts")
  const {rmSync} = await import("node:fs")
  const balance = "pool/calculation/balance", exercise = "pool/run/exercise"
  edit(root,"dossiers/pool/evidence.json",s => s.evidence.pop())
  edit(root,"dossiers/pool/behaviors/claims.json",s => s.behaviors[0].claims[0].evidence.shift())
  rmSync(root+"/dossiers/pool/arguments.json")
  await assert.rejects(call("run",balance,"--jobs","0"),/positive/)
  const batch = await call("run",exercise,balance,exercise,"--jobs","2","--save")
  const subjects = (result:any) => result.results.map((r:any) => r.record.subject)
  assert.deepEqual(subjects(batch),[exercise,balance])
  assert.ok(batch.results.every((r:any) => r.record.outcome === "finished"))
  const stale = await call("run","pool","--stale","--save")
  assert.deepEqual(subjects(stale),["pool/search/short","pool/search/funded"])
  assert.deepEqual(subjects(await call("run","--stale")),[])
  replace(root,"pool.mjs",read(root,"pool.mjs")+"\n")
  assert.deepEqual(subjects(await call("run","controls","--stale")),[])
  assert.deepEqual(subjects(await call("run","pool","--stale")),[exercise])
  assert.deepEqual(subjects(await call("run","pool",balance)),[balance,exercise,"pool/search/short","pool/search/funded"])
})
