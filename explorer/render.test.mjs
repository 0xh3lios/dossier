import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { transformSync } from "esbuild"
import { createElement as h } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { Answers } from "../src/answers.ts"
import { ask } from "../src/ask.ts"
import { catalog } from "../src/catalog.ts"
import { assemble } from "../src/content.ts"
import { reader } from "../src/pages.ts"
import { load } from "../src/workspace.ts"
import { index } from "./logic.ts"

// Compile the same components in memory. No browser is involved.
const hooks = registerHooks({load(url,context,next) {
  if (!url.endsWith(".tsx")) return next(url,context)
  return {format:"module",shortCircuit:true,source:transformSync(readFileSync(new URL(url),"utf8"),{loader:"tsx",jsx:"automatic",format:"esm"}).code}
}})
const {Site,Judgment} = await import("./ui.tsx")
const {Argued,EvidenceBody} = await import("./evidence.tsx")
const {AnswerView,AuthorityRecord,Requirements} = await import("./authority.tsx")
const {Guide,Overview} = await import("./guide.tsx")
const {ContractMap} = await import("./map.tsx")
const {inline,plain} = await import("./prose.tsx")
const {hits} = await import("./finder.tsx")
hooks.deregister()

const root = fileURLToPath(new URL("../examples/pool",import.meta.url))
const w = load(root), answers = new Answers(w), views = reader(w,answers), rows = catalog(w,answers,views.chain)
const show = (site,component,props = {}) => renderToStaticMarkup(h(Site.Provider,{value:index(site)},h(component,props)))
const route = rest => ({view:"behaviors",rest,params:new URLSearchParams()})
const written = assemble(rows,w,id => answers.judgments.get(id),root+"/dossiers/.build").catalog

test("Without any content the guide follows the outline of the project",() => {
  const page = show(rows,Overview)
  for (const text of ["Withdrawals","The withdrawal pool","Freezing takes two keys","What these contracts do"]) assert.ok(page.includes(text),text)
  assert.match(show(rows,Guide,{route:route("withdrawals/pool")}),/Release alone leaves one unit unpaid.*3 of 3 open/)
  assert.match(show(rows,Guide,{route:route("nowhere")}),/not in the guide/)
})

test("Written content replaces the defaults, and a row never holds a link inside its link",() => {
  const page = show(written,Overview), system = show(written,Guide,{route:route("control")})
  assert.match(page,/A saver puts whole units.*href="#\/behaviors\/paying\/refusal"/s)
  assert.match(system,/href="#\/read\/controls\/authority\/Pool.freezer".*20 units.*block 1 .*Waits 48 hours.*Freezer → Pool/s)
  assert.doesNotMatch(system,/changed since it was written/)
  for (const html of [page,system]) for (const [link] of html.matchAll(/<a [^>]*>.*?<\/a>/gs)) assert.equal(link.match(/<a /g).length,1,link)
  assert.match(show({...written,systems:written.systems.map(s => ({...s,old:true}))},Guide,{route:route("control")}),/changed since it was written/)
})

test("A link says that its record is open now, whatever the text around it says",() => {
  const topic = show(written,Guide,{route:route("paying/refusal")}), settled = {...written,claims:written.claims.map(c => ({...c,is:"stands"}))}
  assert.equal(topic.match(/class="open-mark"/g).length,2)
  assert.doesNotMatch(show(settled,Guide,{route:route("paying/refusal")}),/open-mark/)
  assert.match(show(written,Overview),/Claims<span class="warn">, 4 open/)
  assert.match(show(written,Guide,{route:route("paying")}),/Read the behavior<\/a> <span class="state state-open"/)
})

test("An unfinished search never claims absence, and a path without a replay stays a path of the model",() => {
  const page = views.page("pool/search/funded"), target = page.record.looks_for[0], witness = {steps:1,trace:{hash:"sample",path:"path.json"}}
  const say = (result,paths = []) => { page.search = {scope:"",targets:result ? [{id:target.id,states:943025,complete:false,reached:false,paths:[],...result}] : [],paths}; return show(rows,EvidenceBody,{page}) }
  assert.match(say(),/No saved result/)
  assert.match(say({}),/The search did not finish/)
  assert.match(say({complete:true}),/Never, in 943,025 states/)
  assert.match(say({reached:true,paths:[witness]},[{...witness,actions:["Pool::contribute"],matched:false}]),/Reached in 1 step.*Steps of this path · 1/s)
})

test("An answer starts with its sentence and keeps functions below the table",async () => {
  for (const [args,...phrases] of [[["who","controls/authority/Pool.limit"],"Now 20 units","after 48 hours"],[["stop","pool:operator"],"both signers of the freezer"],[["diff","readings/today","readings/one-key"],"Alex or Bea alone can now remove the operator"]]) {
    const html = show(rows,AnswerView,{answer:await ask(w,args,args[0] === "diff" ? {} : {reading:"readings/today"})})
    for (const phrase of phrases) assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),phrase)
    const [short,table,code] = ['class="short"','class="plain-table"',"Contracts, functions and source lines"].map(x => html.indexOf(x))
    assert.ok(0 < short && short < table && table < code,args[0])
  }
})

test("A requirement that a plan breaks comes first and says what held before",async () => {
  const {tree} = await ask(w,["setup","readings/today","readings/one-key"],{}), other = structuredClone(tree.requirements[0])
  Object.assign(other.requirement,{id:"calm",says:"Nothing moved."})
  other.after = other.before
  other.comparison.cases = []
  const html = show(rows,Requirements,{items:[other,...tree.requirements]})
  assert.match(html,/Before: holds/)
  assert.ok(html.indexOf("Each freezer Safe") < html.indexOf("Nothing moved."))
})

test("A setting names the right behind each function, and an argument shows its steps before its verdict",() => {
  const setting = show(rows,AuthorityRecord,{page:views.page("controls/authority/Pool.limit")})
  assert.match(setting,/Functions that change it.*href="#\/read\/controls\/authority\/Pool.operator"/s)
  const html = show(rows,Argued,{a:views.page("properties/withdrawal-capacity").arguments[0]})
  assert.ok(html.indexOf("The saver releases one unit.") < html.indexOf("What it takes for granted"))
  assert.match(html,/Speaks against the statement · Its answer: Does not hold/)
  const review = {as:"reader",judgment:"accept",current:false,time:"2026-12-25T00:00:00.000Z",because:"The shortfall survives."}
  assert.match(show(rows,Judgment,{standing:{is:"stands",reasons:[],review}}),/A second reader accepted this on .*Something has changed since\. The shortfall survives\./)
})

test("The map draws one line for a pair and lists every sentence",() => {
  const html = show(rows,ContractMap,{map:{nodes:[{id:"a",label:"A"},{id:"b",label:"B"}],connections:[{from:"a",to:"b",title:"asks."},{from:"a",to:"b",title:"pays."},{from:"b",to:"b",title:"counts."}]}})
  assert.equal(html.match(/class="edge"/g).length,1)
  assert.match(html,/>1, 2</)
  assert.equal(html.match(/<li/g).length,3)
})

test("Written text can link a record or the web and nothing else",() => {
  const links = text => inline(text).filter(x => typeof x === "object").length
  assert.equal(links("See [it](pool/claims/payment) and [web](https://example.org)."),2)
  assert.equal(links("[x](javascript:alert) <b>no</b>"),0)
  assert.equal(plain("See [the **pool**](pool/run/x) and `code`."),"See the pool and code.")
})

test("Search puts a title before an address that holds the word",() => {
  const found = hits(index(rows),"freez")
  assert.equal(found[0].kind,"Property")
  assert.ok(found.some(x => x.address === "controls/freeze/remove"))
  assert.deepEqual(hits(index(rows),"  "),[])
})
