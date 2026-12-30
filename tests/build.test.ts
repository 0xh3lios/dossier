import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { commandLine } from "../src/commands.ts"
import type { Catalog, Page, Passage } from "../src/model.ts"
import { fileOf, key } from "../src/places.ts"
import { serve } from "../src/server.ts"
import { edit, pool } from "./helpers.ts"

const folder = "dossiers/.build"
function bare(t:Parameters<typeof pool>[0]) {
  const root = pool(t)
  rmSync(join(root,folder),{recursive:true})
  return root
}
const build = (root:string,...args:string[]) => commandLine(["build",...args,"--root",root])
const write = (root:string,file:string,value:unknown) => {
  const path = join(root,folder,"content",file)
  mkdirSync(dirname(path),{recursive:true})
  writeFileSync(path,typeof value === "string" ? value : JSON.stringify(value))
}
const parts = (root:string) => Object.fromEntries((JSON.parse(readFileSync(join(root,folder,"parts.json"),"utf8")).parts as {file:string,state:string,basis:string,reasons:string[]}[]).map(p => [p.file.replace("content/",""),p]))
const files = (path:string):string[] => readdirSync(path,{withFileTypes:true}).flatMap(d => d.isDirectory() ? files(join(path,d.name)) : [join(path,d.name)])
// Read the site as a browser does: run its scripts in order.
function open(root:string,at = join(root,folder,"site")) {
  const answers:Record<string,unknown> = {}, scope:{dossierSite?:{catalog:Catalog,files:string[],add:(n:string,d:object) => void}} = {}
  const run = (name:string) => Function("globalThis","dossierSite",readFileSync(join(at,"data",name+".js"),"utf8"))(scope,scope.dossierSite)
  run("catalog")
  scope.dossierSite!.add = (_n,data) => Object.assign(answers,data)
  for (const name of scope.dossierSite!.files) run(name)
  return {catalog:scope.dossierSite!.catalog,answers,files:scope.dossierSite!.files}
}

test("The first build works without any content and ignores itself",async t => {
  const root = bare(t)
  const before = await commandLine(["verify","--root",root])
  const made = await build(root)
  assert.deepEqual([made.parts.filled,made.parts.empty,made.left],[0,6,[]])
  assert.equal(readFileSync(join(root,folder,".gitignore"),"utf8"),"*\n")
  const {catalog} = open(root)
  assert.deepEqual(catalog.systems.map(s => s.title),["Withdrawals","Pool"])
  assert.equal(catalog.systems[0].topics[0].summary,"The pool owes two units. It can release one. A contributor can supply the difference.")
  assert.ok(!("attention" in catalog))
  assert.deepEqual(await commandLine(["verify","--root",root]),before)
  execFileSync("git",["init","-q"],{cwd:root})
  assert.doesNotMatch(execFileSync("git",["status","--porcelain","-uall"],{cwd:root,encoding:"utf8"}),/\.build/)
})

test("Every page of the site is the answer of the live server",async t => {
  const root = bare(t)
  await build(root)
  const {catalog,answers} = open(root), {url,server} = await serve(root)
  t.after(() => server.close())
  const live = async (id:string) => (await fetch(url+"/api/"+id)).json()
  const {attention,...rows} = await live("catalog")
  assert.deepEqual(catalog,rows)
  assert.ok(attention.run.length)
  for (const {address} of [...catalog.claims,...catalog.evidence,...catalog.properties,...catalog.named]) {
    const id = key("page",[address]), {record,standing,title} = answers[id] as Page, now = await live(id)
    assert.deepEqual({record,standing,title},{record:now.record,standing:now.standing,title:now.title},address)
  }
  for (const id of [key("directory",[]),key("ask",["setup","readings/one-key"]),key("ask",["diff","readings/today","readings/one-key"]),key("ask",["stop","pool:operator"],{reading:"readings/today"}),key("code",["pool.mjs#L7-L35"]),key("code",["lean/Pool.lean::capacity"])])
    assert.deepEqual(answers[id],await live(id),id)
  assert.equal(fileOf("page",["pool/claims/payment"]),"records/pool")
})

test("Written parts are used, kept, and marked after a change of their records",async t => {
  const root = bare(t)
  await build(root)
  write(root,"site.json",{basis:parts(root)["site.json"].basis,title:"Our <pool>",intro:"Read [this](pool/claims/payment) and [that](pool/claims/gone)."})
  write(root,"topics/withdrawals/pool.json",{basis:parts(root)["topics/withdrawals/pool.json"].basis,summary:"One unit [stays due](pool/claims/payment)."})
  const made = await build(root), one = open(root).catalog
  assert.equal(one.title,"Our <pool>")
  assert.match(readFileSync(join(root,folder,"site/index.html"),"utf8"),/<title>Our &#60;pool&#62;<\/title>/)
  // A dead link keeps its words and the list says what to repair.
  assert.equal(one.intro,"Read [this](pool/claims/payment) and that.")
  assert.deepEqual(made.attention.map((a:{file:string}) => a.file),["content/site.json"])
  assert.match(made.attention[0].reasons[0],/pool\/claims\/gone/)
  assert.deepEqual([one.systems[0].topics[0].summary,one.systems[0].topics[0].old],["One unit [stays due](pool/claims/payment).",undefined])
  edit(root,"dossiers/pool/behaviors/claims.json",d => { d.behaviors[0].claims[0].statement = "The debt never clears." })
  await build(root)
  const {summary,old} = open(root).catalog.systems[0].topics[0]
  assert.deepEqual([summary,old],["One unit [stays due](pool/claims/payment).",true])
  assert.equal(parts(root)["topics/withdrawals/pool.json"].state,"check")
  assert.match(readFileSync(join(root,folder,"content/topics/withdrawals/pool.json"),"utf8"),/One unit \[stays due\]/)
  assert.equal(open(root).catalog.claims.length,4)
  await build(root,"--defaults")
  assert.equal(open(root).catalog.intro,undefined)
})

test("A part notices when a claim behind it is settled or loses its evidence, and says so",async t => {
  const root = bare(t), id = "topics/withdrawals/pool", file = id+".json"
  const call = (...args:string[]) => commandLine([...args,"--root",root])
  await build(root)
  write(root,file,{basis:parts(root)[file].basis,summary:"Nobody has run [the calculation](pool/calculation/balance) yet."})
  assert.equal((await build(root)).parts.filled,1)
  await call("run","pool/calculation/balance","--save")
  await build(root)
  assert.deepEqual([parts(root)[file].state,parts(root)[file].reasons.length],["check",1])
  assert.match(parts(root)[file].reasons[0],/opened or settled/)
  assert.equal(open(root).catalog.systems[0].topics[0].old,true)
  // Another case: the claim stood while somebody wrote, and then its file changed.
  write(root,file,{basis:parts(root)[file].basis,summary:"[One unit](pool/claims/payment/claims/balance) is available."})
  await build(root)
  assert.equal(parts(root)[file].state,"filled")
  writeFileSync(join(root,"observation.json"),readFileSync(join(root,"observation.json"),"utf8")+"\n")
  await build(root)
  assert.match(parts(root)[file].reasons.join(),/opened or settled/)
  // A condition is as important as the sentence.
  write(root,file,{basis:parts(root)[file].basis,summary:"[One unit](pool/claims/payment/claims/balance) is available."})
  edit(root,"dossiers/pool/behaviors/claims.json",d => { d.behaviors[0].claims[0].when = "Two units can be released." })
  await build(root)
  assert.match(parts(root)[file].reasons.join(),/words of its records have changed/)
  // Words without a claim behind them are used, and the list asks for the claim.
  write(root,file,{basis:parts(root)[file].basis,summary:"No, never."})
  await build(root)
  assert.deepEqual([parts(root)[file].state,parts(root)[file].reasons],["check",["Link at least one claim or property that says this."]])
  for (const [basis,reason] of [[undefined,/Copy the basis/],["0000",/does not come from the list/]] as const) {
    write(root,file,{basis,summary:"One."})
    await build(root)
    assert.match(parts(root)[file].reasons[0],reason)
  }
})

test("A file with nothing to show is not written, a part can change its title, and text can link a topic",async t => {
  const root = bare(t)
  await build(root)
  const at = parts(root)
  write(root,"systems/pool.json",{basis:at["systems/pool.json"].basis})
  write(root,"topics/pool/controls.json",{basis:at["topics/pool/controls.json"].basis,title:"Can somebody stop the operator?"})
  write(root,"site.json",{basis:at["site.json"].basis,title:"Pool",intro:"Start [here](withdrawals/pool) or [there](pool)."})
  const made = await build(root), {catalog} = open(root)
  assert.deepEqual([made.parts.filled,made.parts.empty],[2,4])
  assert.match(parts(root)["systems/pool.json"].reasons[0],/nothing to show/)
  assert.equal(catalog.systems[1].topics[0].title,"Can somebody stop the operator?")
  // A record with the same name comes before a system.
  assert.equal(catalog.intro,"Start [here](#/behaviors/withdrawals/pool) or [there](pool).")
})

test("One part comes with its records, their states and a file to start from, and nothing is written",async t => {
  const root = bare(t), b = await build(root,"--part","controls")
  assert.ok(!existsSync(join(root,folder)))
  assert.deepEqual([b.part,b.state,Object.keys(b.template)],["topics/pool/controls","empty",["basis","summary"]])
  assert.deepEqual(b.records[0].claims.map((c:{state:string,gap:string}) => [c.state,c.gap]),[["open","The example tests the setup. It does not prove all call orders."]])
  assert.ok(b.example.summary)
  const pay = await build(root,"--part","topics/withdrawals/pool"), [short] = pay.records[0].claims[0].evidence.filter((e:{address:string}) => e.address === "pool/search/short")
  assert.deepEqual([short.role,short.result,short.asks.length],["illustrates","No result",1])
  assert.match(short.asks[0],/Expected/)
  const site = await build(root,"--part","site")
  assert.deepEqual(site.dossiers.map((d:{address:string,claims:number,open:number}) => [d.address,d.claims,d.open]),[["pool",3,3],["controls",1,1]])
  assert.deepEqual(pay.properties.map((p:{address:string,answer:string}) => [p.address,p.answer]),[["properties/withdrawal-capacity","open"]])
  // The same call checks the file after an edit.
  write(root,"topics/pool/controls.json",{...b.template,summary:"See [it](nowhere/at)."})
  assert.match((await build(root,"--part","controls")).reasons[0],/nowhere\/at/)
  assert.deepEqual((await build(root,"--part","withdrawals")).matches.map((m:{id:string}) => m.id),["systems/withdrawals","topics/withdrawals/pool","topics/pool/controls"])
  // The outline to start from is the order that stands now.
  const {template} = await build(root,"--part","outline")
  write(root,"outline.json",template)
  const before = (await build(root,"--defaults"),open(root).catalog.systems)
  await build(root)
  assert.deepEqual(open(root).catalog.systems.map(s => [s.id,s.topics.map(x => [x.id,x.groups.flatMap(g => g.behaviors)])]),before.map(s => [s.id,s.topics.map(x => [x.id,x.groups.flatMap(g => g.behaviors)])]))
  await assert.rejects(build(root,"--part","zebra"),/No part matches zebra/)
})

test("Two groups with one title keep addresses that say which is which",async t => {
  const root = bare(t)
  edit(root,"dossiers/workspace.json",d => { d.groups = [{title:"Pool",dossiers:["pool"]},{title:"Modules",groups:[{title:"Pool",dossiers:["controls"]}]}] })
  await build(root)
  assert.deepEqual(open(root).catalog.systems.map(s => [s.id,s.group]),[["pool",undefined],["modules-pool","Modules"]])
})

test("A broken part shows its default, and an outline cannot lose a behavior",async t => {
  const root = bare(t)
  write(root,"site.json","{ not json")
  write(root,"outline.json",{systems:[{id:"pay",title:"Pay",topics:[{id:"all",title:"All",behaviors:["pool/claims/payment","pool/claims/old"]}]}]})
  const made = await build(root), {catalog} = open(root)
  assert.equal(parts(root)["site.json"].state,"broken")
  assert.deepEqual(catalog.systems.map(s => s.id),["pay","everything-else"])
  assert.deepEqual(catalog.systems[1].topics[0].groups[0].behaviors,["controls/freeze/remove"])
  assert.match(parts(root)["outline.json"].reasons.join(" "),/pool\/claims\/old/)
  assert.ok(made.parts.total > 4)
  write(root,"outline.json",{systems:[{id:"a",title:"A",topics:[]},{id:"a",title:"B",topics:[]}]})
  await build(root)
  assert.match(parts(root)["outline.json"].reasons[0],/default is shown.*Two systems/)
  assert.deepEqual(open(root).catalog.systems.map(s => s.title),["Withdrawals","Pool"])
  write(root,"systems/pool.json",{summary:"[Fine](controls/freeze/remove).",map:{nodes:[{id:"x",label:"X"}],connections:[{from:"x",to:"y",title:"calls."}]},facts:[{label:"Paid",value:"3"},{label:"Due",value:"1",network:"pool",block:4,time:"2026-01-01T00:00:00Z"}],extra:1})
  await build(root)
  const part = parts(root)["systems/pool.json"], system = open(root).catalog.systems[1]
  assert.deepEqual([part.state,part.reasons.length],["check",4],part.reasons.join("\n"))
  assert.deepEqual([system.summary,system.map,system.facts?.map(f => f.label)],["[Fine](controls/freeze/remove).",undefined,["Due"]])
})

test("The same records and content give the same bytes, and nobody's own files are replaced",async t => {
  const root = pool(t), site = join(root,folder,"site")
  await build(root)
  const bytes = () => files(site).sort().map(f => [f,readFileSync(f,"utf8")])
  const first = bytes()
  writeFileSync(join(root,folder,".gitignore"),"site/\n")
  await build(root)
  assert.deepEqual(bytes(),first)
  assert.equal(readFileSync(join(root,folder,".gitignore"),"utf8"),"site/\n")
  assert.deepEqual(readdirSync(join(root,folder)).filter(f => f.startsWith("site-")),[])
  rmSync(site,{recursive:true})
  mkdirSync(site)
  writeFileSync(join(site,"mine.txt"),"keep")
  await assert.rejects(build(root),/was not made by dossier build/)
  assert.ok(existsSync(join(site,"mine.txt")))
  await assert.rejects(build(root,"--out",root),/folder of its own/)
})

test("A site does not tell where the project stands, and can leave the code out",async t => {
  const root = bare(t), other = join(root,"elsewhere")
  edit(root,"dossiers/pool/dossier.json",d => { d.limits = ["Written in "+homedir()+"/pool."] })
  const made = await build(root,"--out",other)
  assert.equal(made.folder.endsWith("elsewhere"),true)
  assert.ok(!existsSync(join(root,folder)))
  for (const f of files(join(other,"site/data"))) assert.ok(!readFileSync(f,"utf8").includes(homedir()),f)
  const code = (at:string) => Object.entries(open(root,at).answers).filter(([id]) => id.startsWith("code?")) as [string,Passage][]
  assert.ok(code(join(other,"site")).some(([,p]) => p.lines.join().includes("release")))
  await build(root,"--out",other,"--without-code")
  assert.deepEqual(code(join(other,"site")),[])
})

test("An open page learns that a file has changed, and code outside the records stays closed",async t => {
  const root = bare(t), {url,server} = await serve(root)
  t.after(() => server.close())
  const get = async (id:string) => (await fetch(url+"/api/"+id)).json()
  const {version} = await get("version")
  assert.equal((await get("version")).version,version)
  edit(root,"dossiers/pool/dossier.json",d => { d.title = "Another pool" })
  assert.notEqual((await get("version")).version,version)
  assert.equal((await get("catalog")).dossiers[0].title,"Another pool")
  assert.match((await get("code?arg=README.md")).error,/not a cited input/)
  assert.match((await get("code?arg=pool.mjs%23L900")).error,/outside the file/)
  const page = await fetch(url), policy = page.headers.get("content-security-policy")!
  assert.ok((await page.text()).includes(/'nonce-([^']+)'/.exec(policy)![1]))
  assert.equal((await fetch(url+"/inter.woff2")).headers.get("content-type"),"font/woff2")
})
