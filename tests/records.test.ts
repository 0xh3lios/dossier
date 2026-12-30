import test from "node:test"
import assert from "node:assert/strict"
import { globSync } from "node:fs"
import { basename } from "node:path"
import * as r from "../src/records.ts"
import { canonical, json, read } from "../src/files.ts"

test("Every example file uses its own definition", () => {
  for (const folder of ["examples/pool", "tests/fixtures/*"]) {
    for (const file of globSync(folder + "/dossiers/**/*.json")) {
      const kind = ({ behaviors:"section", properties:"property", assumptions:"assumption", components:"component",
        readings:"reading", requirements:"requirement", receipts:"receipt" } as Record<string,string>)[file.split("/").at(-2)!] ?? basename(file, ".json")
      r[kind as keyof typeof r](json(read(".",file),file,true),file)
    }
  }
})
test("Duplicate names cannot hide behind escapes or nested objects", () => {
  assert.throws(() => json('{"a":{}, "\\u0061":1}', "a.json"), /one valid key/)
  assert.equal(canonical({"2":1,"10":2}), '{"10":2,"2":1}')
  assert.throws(() => r.workspace({ version:"0.6.2", collections:[], groups:[], properties:[], assumptions:[], extra:1 }, "workspace.json"), /extra/)
})
test("A claim needs a gap or distinct uses", () => {
  const section = JSON.parse(read("examples/pool","dossiers/pool/behaviors/claims.json"))
  const c = section.behaviors[0].claims[0]
  c.evidence.push(c.evidence[0])
  assert.throws(() => r.section(section,"claims.json"), /duplicate/)
  c.evidence = []
  assert.throws(() => r.section(section,"claims.json"))
  c.gap = "The source needs a test."
  r.section(section,"claims.json")
})

test("Recorded starts need files and cannot also name a reading",() => {
  const searches = JSON.parse(read("tests/fixtures/allocator","dossiers/allocator/searches.json"))
  const start = searches.searches[0].start
  r.searches(searches,"searches.json")
  start.reading = "readings/today"
  assert.throws(() => r.searches(searches,"searches.json"))
  delete start.reading
  delete start.files
  assert.throws(() => r.searches(searches,"searches.json"))
  start.kind = "made-up"
  searches.searches[0].attacked = []
  assert.throws(() => r.searches(searches,"searches.json"),/attacked/)
})
test("Review maps reject names, confirmation codes, unsigned reasons and unsorted subjects",() => {
  const evidence = "pool/run/exercise", claim = "pool/claims/payment/claims/calls"
  const row = {judgment:"accept",as:"reader",words:"a".repeat(64),time:"2026-12-25T00:00:00Z",below:{}}
  const check = (read:object) => r.reviews({read},"reviews.json")
  check({[claim]:row})
  for (const extra of [{judgment:"object"},{seen:"a".repeat(64)},{as:"other"},{by:"My name"},{judgment:"open"}])
    assert.throws(() => check({[claim]:{...row,...extra}}))
  assert.throws(() => check({[evidence]:row}))
  assert.throws(() => check({[evidence]:{...row,because:"The test passes."},[claim]:row}),/Sort/)
  assert.throws(() => check({"properties/withdrawal-capacity":row}))
})

test("Integer and Unicode checks include escaped keys and values",() => {
  assert.throws(() => json('{"a":[1.0]}',"x",true),/safe integer/)
  assert.throws(() => json('{"a":9007199254740992}',"x",true),/safe integer/)
  assert.throws(() => json('{"a":1e0}',"x","a"),/safe integer/)
  assert.throws(() => json('{"a":"\\ud800"}',"x",true),/Unicode/)
  assert.throws(() => json('{"\\udfff":1}',"x",true),/valid key/)
  assert.deepEqual(json('{"a":"\\ud83d\\ude00","b":1.2}',"x","a"),{a:"😀",b:1.2})
})

test("Shared tools are distinct source files and cannot replace evidence or its output",() => {
  const e = JSON.parse(read("examples/pool","dossiers/pool/evidence.json")).evidence[1]
  const check = (tools:unknown) => r.evidence({evidence:[{...e,tools}]},"evidence.json")
  assert.deepEqual(check(["tools/run.mjs"]).evidence[0].tools,["tools/run.mjs"])
  for (const bad of [[],["../run"],[e.files[0]],[e.output],["x","x"],"x",[1]]) assert.throws(() => check(bad))
})

test("Modules and guards belong only to Safes and module lists are distinct",() => {
  const data = JSON.parse(read("examples/pool","dossiers/readings/today.json"))
  const safe = data.accounts["pool:freezer"]
  safe.guard = "pool:watch"
  safe.modules = ["pool:router"]
  assert.equal(r.reading(data,"today.json").accounts["pool:freezer"].guard,"pool:watch")
  safe.modules.push("pool:router")
  assert.throws(() => r.reading(data,"today.json"),/duplicate/)
  delete safe.modules
  assert.doesNotThrow(() => r.reading(data,"today.json"))
  for (const bad of [{modules:[]},{guard:"pool:watch"}]) {
    data.accounts["pool:alex"] = {kind:"key",...bad}
    assert.throws(() => r.reading(data,"today.json"))
  }
})
