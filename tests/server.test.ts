import test from "node:test"
import assert from "node:assert/strict"
import { serve } from "../src/server.ts"
import { commandLine } from "../src/commands.ts"
import { pool,edit } from "./helpers.ts"
import { read, replace } from "../src/files.ts"

test("The reader and command agree and a later read sees file edits",async t => {
  const root = pool(t)
  const {url,server} = await serve(root)
  t.after(() => server.close())
  const get = (path:string) => fetch(url+path)
  const endpoint = "/api/read?arg=pool"
  const command = await commandLine(["read","pool","--root",root])
  assert.deepEqual(await (await get(endpoint)).json(),command)
  edit(root,"dossiers/pool/dossier.json",d => d.title = "The changed pool")
  assert.equal((await (await get(endpoint)).json()).title,"The changed pool")
  assert.match(await (await get("/")).text(),/app.js/)
  for (const path of ["/api/run?arg=pool","/api/read?arg=--root","/api/read?root=elsewhere","/package.json","/api/sign"])
    assert.ok(!(await get(path)).ok)
  assert.equal((await fetch(url+endpoint,{method:"POST"})).status,405)
})
test("A setup comparison preserves a separate attempt for each reading",async t => {
  const root = pool(t)
  const call = (...args:string[]) => commandLine([...args,"--root",root])
  const both = await call("ask","setup","readings/today","readings/one-key","--save")
  assert.equal(both.tree.requirements[0].comparison.change,"breaks")
  assert.equal(both.receipts.length,2)
  const [today,plan] = both.receipts
  assert.equal((await call("read",today.address)).standing.is,"stands")
  assert.equal((await call("read",plan.address)).record.note,"fails")
  assert.match((await call("ask","stop","pool:operator","--reading","readings/today")).short,/both signers of the freezer/)
})

test("A requirement follows the files that its program imports",async t => {
  const root = pool(t), subject = "requirements/two-keys"
  const call = (...args:string[]) => commandLine([...args,"--root",root])
  replace(root,"dossiers/agreed.json",'{"keys":2}\n')
  replace(root,"dossiers/requirements.mjs",'import agreed from "./agreed.json" with {type:"json"}\n'+
    read(root,"dossiers/requirements.mjs")+"\nexport const least = agreed.keys\n")
  const {receipts} = await call("ask","setup","readings/today","--save")
  assert.ok(receipts[0].record.inputs.some((i:{name:string}) => i.name === "dossiers/agreed.json"))
  replace(root,"dossiers/agreed.json",'{"keys":3}\n')
  assert.match((await call("read",subject)).standing.reasons.join(),/dossiers\/agreed.json/)
})

test("A list of questions gives the same bytes every time, one question in each line",async t => {
  const root = pool(t), {write} = await import("../src/files.ts")
  const rows = [{id:"limit",ask:["who","controls/authority/Pool.limit"],on:"pool:pool",says:"Kept for a reader."},{id:"stop",ask:["stop","pool:operator"]},
    {id:"plan",ask:["diff","readings/today","readings/one-key"]}]
  write(root,"questions.jsonl",rows.map(r => JSON.stringify(r)).join("\n")+"\n")
  const call = async () => JSON.stringify(await commandLine(["ask","--questions","questions.jsonl","--reading","readings/today","--root",root]))
  const first = await call(), {list} = JSON.parse(first)
  assert.equal(await call(),first)
  assert.deepEqual(list.map((a:any) => [a.id,a.question]),[["limit","who"],["stop","stop"],["plan","diff"]])
  const alone = await commandLine(["ask","who","controls/authority/Pool.limit","--on","pool:pool","--reading","readings/today","--root",root])
  assert.deepEqual(list[0],{id:"limit",...JSON.parse(JSON.stringify(alone))})
  write(root,"twice.jsonl",'{"id":"a","ask":["stop","pool:operator"]}\n{"id":"a","ask":["stop","pool:operator"]}\n')
  await assert.rejects(commandLine(["ask","--questions","twice.jsonl","--reading","readings/today","--root",root]),/its own id/)
})

test("A requirement can ask who decides and notices a new way in a plan",async t => {
  const root = pool(t)
  const call = (...args:string[]) => commandLine([...args,"--root",root])
  replace(root,"dossiers/requirements.mjs",read(root,"dossiers/requirements.mjs")+`
export const deciders = {
  cases:({deployments}) => ({expected:deployments.controls.filter(d => d.contract === "controls/Pool").map(d => ({on:d.network+":"+d.address,item:"controls/Pool.freezer"})),complete:true,missing:[]}),
  test({item,on},reading,ask) {
    const {rows} = ask("who",item,{on}), few = rows.filter(x => !x.first && x.people !== "2 of 2" && x.people !== "2 of 3")
    return few.length ? {result:"fails",note:few.map(x => x.who+", "+x.people).join(". ")+"."} : {result:"holds",note:"Two people decide everywhere."}
  }
}
`)
  replace(root,"dossiers/requirements/deciders.json",JSON.stringify({id:"deciders",says:"Two people decide.",protects:"Savers.",property:"properties/freeze",ask:"requirements.mjs#deciders",for:"Every pool."}))
  const {tree} = await call("ask","setup","readings/today","readings/one-key")
  const row = tree.requirements.find((x:any) => x.requirement.id === "deciders")
  assert.equal(row.before.result,"holds",JSON.stringify(row.before.setup.cases))
  assert.equal(row.comparison.change,"breaks")
  assert.match(row.after.setup.cases[0].note,/one|1 of/)
})

test("A requirement keeps one receipt per reading and its review in the workspace",async t => {
  const root = pool(t), subject = "requirements/two-keys"
  const call = (...args:string[]) => commandLine([...args,"--root",root])
  const a = await call("ask","setup","readings/today","--save")
  const b = await call("ask","setup","readings/today","--save")
  assert.equal(a.receipts[0].file,"dossiers/receipts/requirement-two-keys@today.json")
  assert.equal(b.receipts[0].file,a.receipts[0].file)
  assert.deepEqual(b.receipts[0].record.outputs,[])
  const flags = ["sign",subject,"--as","reader","--because","Every observed Safe requires two signers."]
  const sign = await call(...flags)
  assert.equal(sign.preview[0].file,"dossiers/reviews.json")
  await call(...flags,"--seen",sign.seen)
  assert.equal((await call("read",subject)).standing.is,"read")
  const {replace,read} = await import("../src/files.ts")
  const file = "dossiers/requirements.mjs"
  replace(root,file,read(root,file)+"\n")
  assert.equal((await call("read",subject)).standing.is,"open")
})

test("A requirement in a file of its own stays current when the other file changes",async t => {
  const root = pool(t), call = (...args:string[]) => commandLine([...args,"--root",root])
  const {replace,read,write} = await import("../src/files.ts")
  const code = "dossiers/requirements.mjs", own = "dossiers/slow.mjs", first = "dossiers/requirements/two-keys.json"
  write(root,own,"export {twoKeys as alone} from \"./keys.mjs\"\n")
  write(root,"dossiers/keys.mjs",read(root,code))
  write(root,"dossiers/requirements/alone.json",JSON.stringify({...JSON.parse(read(root,first)),id:"alone",ask:"slow.mjs#alone"}))
  const now = async (id:string) => (await call("read","requirements/"+id)).applications.find((a:any) => a.reading === "readings/today").standing.is
  const both = await call("ask","setup","readings/today","--save")
  assert.equal(both.receipts.length,2)
  const before = [await now("alone"),await now("two-keys")]
  assert.ok(!before.includes("open"))
  replace(root,code,read(root,code)+"\n")
  assert.deepEqual([await now("alone"),await now("two-keys")],[before[0],"open"])
  replace(root,"dossiers/keys.mjs",read(root,"dossiers/keys.mjs")+"\n")
  assert.equal(await now("alone"),"open")
})

test("A thrown setup test replaces the receipt only for the attempted reading",async t => {
  const root = pool(t), call = (...args:string[]) => commandLine([...args,"--root",root])
  const {replace,read} = await import("../src/files.ts")
  const both = await call("ask","setup","readings/today","readings/one-key","--save")
  const [today,plan] = both.receipts
  const kept = read(root,plan.file)
  const file = "dossiers/requirements.mjs"
  replace(root,file,read(root,file).replace("const matches =", 'throw Error("Missing response.")\n    const matches ='))
  await assert.rejects(call("ask","setup","readings/today","--save"),/Missing response/)
  assert.equal(JSON.parse(read(root,today.file)).outcome,"failed")
  assert.equal(read(root,plan.file),kept)
  const answer = await call("read","requirements/two-keys")
  assert.equal(answer.applications.find((a:any) => a.reading === "readings/today").standing.is,"open")
})

test("The directory, search and source share the command's workspace and restrictions",async t => {
  const root = pool(t), {server,url} = await serve(root)
  t.after(() => server.close())
  const api = (path:string) => fetch(url+"/api/"+path)
  const get = async (path:string) => (await api(path)).json()
  const d = await get("directory?owner=controls")
  assert.equal(d.selected,"readings/today")
  assert.equal(d.settings.length,2)
  const limit = d.settings.find((x:any) => x.address.endsWith("Pool.limit"))
  assert.deepEqual([limit.now,limit.who,limit.when],["20 units","Operator of the pool and Council of the pool","at once"])
  assert.equal((await get("directory?owner=pool")).settings.length,0)
  assert.equal((await get("directory?reading=readings/one-key")).selected,"readings/one-key")
  const words = "arg=free&arg=balance", hits = (await get("results?"+words)).answers
  assert.ok(hits.length)
  assert.deepEqual(hits.map((x:any) => x.address),(await get("find?"+words)).answers.map((x:any) => x.address))
  assert.deepEqual(Object.keys(hits[0]).sort(),["address","kind","title"])
  assert.equal((await get("page?arg=pool&tab=evidence")).evidence.length,5)
  const source = await get("source?arg=pool.mjs%23L7-L35&full=yes")
  assert.equal(source.first,1)
  assert.equal(source.lines.length,source.total)
  for (const path of ["source?arg=pool.mjs%23L35-L7","source?arg=pool.mjs%23L400","source?arg=../pool.mjs",
    "page?arg=pool&tab=other","page?arg=pool&root=elsewhere","results?arg=--save","results","directory?reading=pool",
    "directory?owner=workspace","ask?arg=setup&arg=readings/today&save=true"]) assert.equal((await api(path)).status,400,path)
  assert.equal((await fetch(url+"/api/page?arg=workspace",{headers:{Origin:"https://example.org"}})).status,403)
  const named = url.replace("127.0.0.1","localhost")
  assert.equal((await fetch(named+"/api/page?arg=workspace",{headers:{Origin:named}})).status,200)
})

test("Only changed inputs are read again, including new receipts, objections and missing files",async t => {
  const root = pool(t), id = "pool/run/exercise"
  const {load} = await import("../src/workspace.ts")
  const {replace,read} = await import("../src/files.ts")
  const {run} = await import("../src/receipts.ts")
  const {judge} = await import("./helpers.ts")
  const {rmSync} = await import("node:fs")
  const first = load(root)
  const {server,url} = await serve(root,0,first)
  t.after(() => server.close())
  const get = async (path:string) => (await fetch(url+"/api/"+path)).json()
  const page = () => get("page?arg="+id)
  const report = () => get("verify?unread=true")
  const stale = async () => (await report()).run.some((x:any) => x.address === id)
  const [before,entry] = await Promise.all([report(),page()])
  assert.equal(entry.standing.is,"open")
  assert.ok(!before.standing)
  const map = await get("verify?standing=true&unread=true")
  assert.equal(Object.keys(map.standing).length,map.checked)
  assert.deepEqual(map.standing[id],entry.standing)
  assert.ok(map.unread.every((row:any) => row.addresses))
  assert.ok((await get("verify?standing=false")).error)
  assert.ok(before.run.some((row:any) => row.owner === "pool"))
  assert.ok((await get("verify")).unread.every((x:any) => !x.addresses))
  run(load(root),id,{save:true})
  assert.equal(await stale(),false)
  assert.equal((await page()).standing.is,"stands")
  judge(root,id)
  assert.equal((await page()).standing.is,"read")
  const original = read(root,"exercise.json")
  replace(root,"exercise.json",original+" ")
  assert.match((await get("source?arg=exercise.json")).error,/changed/)
  assert.equal(await stale(),true)
  replace(root,"exercise.json",original)
  assert.equal(await stale(),false)
  const helper = read(root,"pool.mjs")
  rmSync(root+"/pool.mjs")
  assert.equal((await page()).standing.is,"open")
  replace(root,"pool.mjs",helper)
  assert.equal((await page()).standing.is,"read")
  judge(root,id,{object:"yes",because:"The first balance needs checking."})
  assert.match((await page()).standing.reasons.join(),/objection/)
  edit(root,"dossiers/pool/dossier.json",r => r.title = "Another pool title")
  const next = load(root,first.inputs)
  assert.equal(first.get(id).record,next.get(id).record)
  assert.notEqual(first.get("pool").record,next.get("pool").record)
  assert.equal((await get("results?arg=another")).answers[0].title,"Another pool title")
  assert.ok(JSON.stringify(await get("page?arg=workspace")).includes("Another pool title"))
  const record = "dossiers/pool/dossier.json", body = read(root,record)
  replace(root,record,"{")
  assert.match((await get("page?arg=pool")).error,/invalid JSON/)
  assert.equal((await report()).mistakes.length,1)
  assert.equal((await get("page?arg=controls")).address,"controls")
  assert.ok((await get("page?arg=workspace")).groups.length)
  replace(root,record,body)
  assert.equal((await get("page?arg=pool")).title,"Another pool title")
})

test("A question about a reading that a broken record spoils names that record",async t => {
  const root = pool(t)
  edit(root,"dossiers/controls/authority.json",r => { r.settings[0].kind = "rule" })
  const {url,server} = await serve(root)
  t.after(() => server.close())
  const reply = await (await fetch(url+"/api/ask?arg=who&arg=controls/authority/Pool.limit&reading=readings/today")).json()
  assert.match(JSON.stringify(reply),/readings\/today cannot be used yet\. .*kind/)
})

test("A plan reports repaired requirements before the change, without saving attempts",async t => {
  const root = pool(t)
  edit(root,"dossiers/readings/today.json",r => r.accounts["pool:freezer"].needs = 1)
  edit(root,"dossiers/readings/one-key.json",r => r.accounts["pool:freezer"].needs = 2)
  const {url,server} = await serve(root)
  t.after(() => server.close())
  const plan = await (await fetch(url+"/api/ask?arg=diff&arg=readings/today&arg=readings/one-key")).json()
  assert.match(plan.short,/^The plan repairs “Every pool has a freezer.*two signatures instead of one/)
  assert.equal(plan.requirements[0].comparison.change,"repairs")
  const {existsSync} = await import("node:fs")
  assert.equal(existsSync(root+"/dossiers/receipts"),false)
})

test("The source pane checks the pin again after an edit",async t => {
  const root = pool(t)
  const {bytes,replace} = await import("../src/files.ts")
  replace(root,"vendor/Pool.mjs","first\nsecond\n")
  edit(root,"dossiers/sources.json",r => r.sources.pool = {repository:"Local example",commit:"b".repeat(40),
    checkout:"vendor",files:{"Pool.mjs":bytes("first\nsecond\n")}})
  edit(root,"dossiers/pool/behaviors/claims.json",s => s.behaviors[0].sources = ["@pool/Pool.mjs#L1-L2"])
  const {url,server} = await serve(root)
  t.after(() => server.close())
  const source = () => fetch(url+"/api/source?arg=%40pool%2FPool.mjs%23L2")
  assert.deepEqual((await (await source()).json()).lines,["first","second"])
  replace(root,"vendor/Pool.mjs","other\nsecond\n")
  const changed = await source()
  assert.equal(changed.status,400)
  assert.match((await changed.json()).error,/pinned source/)
  const {rmSync} = await import("node:fs")
  rmSync(root+"/vendor/Pool.mjs")
  const missing = await (await fetch(url+"/api/verify?missingSources=true")).json()
  assert.deepEqual(missing.missingSources,{count:1,files:["@pool/Pool.mjs"]})
  assert.deepEqual(missing.mistakes,[])
  assert.match((await (await source()).json()).error,/not on this computer/)
  assert.deepEqual((await (await fetch(url+"/api/page?arg=pool/claims/payment")).json()).missingSources,["@pool/Pool.mjs"])
  replace(root,"dossiers/.scratch/sources/"+bytes("first\nsecond\n"),"first\nsecond\n")
  assert.deepEqual((await (await source()).json()).lines,["first","second"])
})
