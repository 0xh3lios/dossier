import test from "node:test"
import assert from "node:assert/strict"
import { command, index, layers, matches, pageOf, paint, press, reasonLine, select, sorted, type Facet } from "./logic.ts"
import { changed, parse, record, url } from "./route.ts"
import type { Catalog } from "../src/model.ts"

type Row = {name:string,kind:string,n:number}
const rows:Row[] = [{name:"Pay the saver",kind:"run",n:2},{name:"Refuse the saver",kind:"proof",n:9},{name:"Pay twice",kind:"run",n:10},{name:"Pay later",kind:"rule",n:2}]
const facets:Facet<Row>[] = [{id:"kind",title:"Type",all:"Any",of:r => [r.kind],order:["run","rule","proof"]}]
const choose = (picked:Record<string,string>) => select(rows,facets,id => picked[id] ?? "",r => [r.name])

test("A filter counts what each choice would leave and never drops the choice that is on",() => {
  assert.deepEqual(choose({q:"saver pay"}).rows.map(r => r.n),[2])
  const all = choose({kind:"run"})
  assert.deepEqual(all.rows.map(r => r.name),["Pay the saver","Pay twice"])
  assert.deepEqual(all.choices[0].items.map(i => [i.value,i.count]),[["run",2],["rule",1],["proof",1]])
  assert.deepEqual(choose({kind:"proof",q:"twice"}).choices[0].items.map(i => [i.value,i.count]),[["run",1],["proof",0]])
  assert.ok(matches("LIMIT pool","The pool limits"))
})

test("Sorting compares numbers as numbers and keeps the reading order among equals",() => {
  const by = {n:(r:Row) => r.n,name:(r:Row) => r.name}
  assert.deepEqual(sorted(rows,by,"n").map(r => r.name),["Pay the saver","Pay later","Refuse the saver","Pay twice"])
  assert.deepEqual(sorted(rows,by,"-n").map(r => r.name),["Pay twice","Refuse the saver","Pay the saver","Pay later"])
  assert.equal(sorted(rows,by,"unknown"),rows)
  assert.deepEqual(["","-n","n"].map(o => press(o,"n","down")),["-n","n",""])
  assert.deepEqual(["","n","-n","name"].map(o => press(o,"n","up")),["n","-n","","n"])
})

test("An address keeps the section, the claim and the filters",() => {
  const id = "pool/claims/payment/claims/full"
  assert.deepEqual([parse(record(id)).view,parse(record(id)).rest],["read",id])
  assert.equal(pageOf(id),"pool/claims/payment")
  assert.equal(pageOf("pool/claims/payment"),"pool/claims/payment")
  const table = parse(url("claims","",{q:"a+b & ?",row:id}))
  assert.equal(table.params.get("q"),"a+b & ?")
  assert.equal(parse(changed(table,{q:"",sort:"-uses"})).params.toString(),"row="+encodeURIComponent(id)+"&sort=-uses")
  assert.equal(parse("#/read/%XX").view,"invalid")
})

test("A record that is gone leaves the index usable",() => {
  const empty:Catalog = {title:"x",systems:[{id:"a",title:"A",topics:[{id:"t",title:"T",groups:[{behaviors:["gone/x/y"]}]}]}],dossiers:[],behaviors:[],claims:[],evidence:[],
    propertyTopics:[],properties:[],assumptionTopics:[],assumptions:[],named:[],readings:[],pins:{}}
  const site = index(empty)
  assert.equal(site.titleOf("gone/x/y"),undefined)
  assert.equal(site.place.get("gone/x/y")?.topic.id,"t")
})

test("The map puts a caller left of what it calls and survives a circle",() => {
  const edge = (from:string,to:string) => ({from,to})
  assert.deepEqual(layers(["pool","clock","council"],[edge("council","clock"),edge("clock","pool")]),[["council"],["clock"],["pool"]])
  const round = layers(["a","b","c"],[edge("a","b"),edge("b","a"),edge("b","c"),edge("c","c")])
  assert.deepEqual(round.flat().sort(),["a","b","c"])
  assert.deepEqual(layers(["a","b"],[]),[["a","b"]])
})

test("Reasons name the work without raw addresses",() => {
  const missing = ["one","two"].map(x => "Run owner/run/"+x+" and save its receipt.")
  assert.equal(reasonLine(missing),"2 results are missing.")
  assert.equal(reasonLine([...missing,"Answer the objection. 0x12345"]),"An objection waits for an answer.")
  assert.equal(command(["node","a file.mjs","it's"]),"node 'a file.mjs' 'it'\\''s'")
})

test("Painted code keeps every character, and two dashes are a comment in Lean only",() => {
  const code = "function pay(uint256 n) { // two\n  x-- ; y = \"a // b\";\n}"
  assert.equal(paint(code,"a.sol").map(t => t.text).join(""),code)
  assert.deepEqual(paint(code,"a.sol").filter(t => t.kind === "comment").map(t => t.text),["// two"])
  assert.deepEqual(paint("-- a note\ntheorem x","P.lean").map(t => t.kind),["comment",undefined,"word",undefined])
})
