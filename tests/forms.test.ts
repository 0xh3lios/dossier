import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { forms } from "../src/forms.ts"
import { check } from "../src/schema.ts"

const defs = JSON.parse(readFileSync(new URL("../schema-0.6.json",import.meta.url),"utf8")).$defs as Record<string,{type?:string,pattern?:string}>

test("each form of text has a description, and its example fits",() => {
  const shaped = Object.entries(defs).filter(([,d]) => d.type === "string" && d.pattern).map(([name]) => name)
  assert.deepEqual(shaped.filter(name => !forms[name]),[])
  assert.deepEqual(Object.keys(forms).filter(name => !shaped.includes(name)),[])
  for (const [name,[says,example]] of Object.entries(forms)) {
    assert.match(example,new RegExp(defs[name].pattern!,"u"),name)
    assert.ok(says && !/[.;—]/.test(says),name)
  }
})

test("a text of the wrong form is quoted back with an example",() => {
  const topic = {id:"Rates",title:"Rates",summary:"All rates.",children:[]}
  const workspace = {version:"0.6.2",collections:["modules/*/dossiers"],groups:[],properties:[topic],assumptions:[]}
  assert.throws(() => check("workspace",workspace,"workspace.json"),/“Rates” does not fit\. Write a short name of lowercase letters, digits, - or _, such as loan-fees/)
})
