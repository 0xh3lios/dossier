import { readFileSync } from "node:fs"
import { createHash } from "node:crypto"
import { deepStrictEqual, equal } from "node:assert/strict"
import { authority, catalog, diff } from "../../src/authority.ts"
import { loadReading, readRecord } from "../../src/readings.ts"
import { loadRequirements, setup } from "../../src/requirements.ts"
import { simulate } from "./controls.mjs"
import * as questions from "./dossiers/requirements.mjs"

const read = path => readRecord(readFileSync(new URL(path,import.meta.url)),path)
const index = catalog({controls:read("dossiers/controls/authority.json")})
const deployments = {controls:read("dossiers/controls/dossier.json").deployments}
const today = loadReading(index,read("dossiers/readings/today.json"),"today")
const plan = loadReading(index,read("dossiers/readings/one-key.json"),"one-key",today)
const rules = loadRequirements({"two-keys":read("dossiers/requirements/two-keys.json")},{"requirements.mjs":questions},new Set(["properties/freeze"]))
const planBytes = readFileSync(new URL(plan.plan,import.meta.url))
export const planHash = createHash("sha256").update(planBytes).digest("hex")
const initial = read("initial.json"), calls = readRecord(planBytes,plan.plan)
const {state,receipts} = simulate(initial,calls)
deepStrictEqual(plan.calls,calls.map(x => x.call))
deepStrictEqual(plan.receipts.map(read),receipts)
for (const [reading,s] of [[today,initial],[plan,state]]) {
  deepStrictEqual(reading.accounts["pool:freezer"],s.freezer)
  deepStrictEqual(reading.accounts["pool:operator"],s.operatorSafe)
  equal(reading.values.find(x => x.setting === "controls/Clock.delay").value,s.delay)
  equal(reading.values.find(x => x.setting === "controls/Pool.limit").value,s.limit)
  deepStrictEqual(reading.holders.map(x => x.who),[s.council,"pool:clock","pool:freezer",s.operator])
}

const names = new Map([...deployments.controls.map(d => [d.network+":"+d.address,d.name]),...Object.entries(read("dossiers/names.json"))])
const ask = authority(index,today,names)
const at = reading => ({index,deployments,reading})
export const answers = {
  who:ask.who("controls/authority/Pool.limit"),
  what:ask.what("pool:alex"),
  stop:ask.stop("pool:operator"),
  people:ask.people("pool:freezer"),
  diff:diff(index,today,plan,names),
  setup:setup(rules,at(today),at(plan))
}

if (import.meta.main) {
  const selected = process.argv[2]
  if (selected && Object.hasOwn(answers,selected)) console.log(JSON.stringify(answers[selected],null,2))
  else for (const [name,a] of Object.entries(answers)) console.log(name,a.short)
}
