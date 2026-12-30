import { and, brief, count, plural, sentences } from "./sentences.ts"
import { address, authority, type Authority, type Index, type Table } from "./authority.ts"
import { check, record, requireThat, text } from "./schema.ts"
import { chain, checkBase, checkIndex, compare, contract, same, unique } from "./readings.ts"
import { order as sortText } from "./files.ts"
import type { Requirement } from "./records/requirement.ts"
import type { Reading } from "./records/reading.ts"
import type { Deployment } from "./records/dossier.ts"
import type { CaseKey, CaseResult } from "./records/receipt.ts"

type Answer = Omit<CaseResult,"key">
type Cases = {expected:CaseKey[], complete:boolean, missing:string[]}

// Only the two callback replies have no file of their own.
function fields(value:unknown, names:string, path:string) {
  record(value,names,path)
  for (const name of names.split(" ")) requireThat(Object.hasOwn(value,name),path + " needs " + name)
}

function enumeration(value:Cases) {
  fields(value,"expected complete missing","cases")
  requireThat(typeof value.complete === "boolean","cases.complete must be true or false")
  requireThat(Array.isArray(value.expected) && Array.isArray(value.missing),"List expected and missing cases")
  value.expected.forEach((key,i) => check("caseKey",key,"cases.expected[" + i + "]"))
  value.missing.forEach((why,i) => text(why,"cases.missing[" + i + "]"))
  return value
}

function answer(value:Answer, path:string) {
  fields(value,"result note",path)
  requireThat(["holds","fails","not read"].includes(value.result),path + " needs holds, fails or not read")
  text(value.note,path + " note")
  return value
}

type Inventory = {authority:Record<string,Authority>,deployments:Record<string,Deployment[]>}
export type Question = {
  cases: (inventory: Inventory) => Cases
  test: (key: CaseKey, reading: Reading, ask: Ask) => Answer | undefined
}
// A test can ask what a person can ask about this reading.
type View = ReturnType<typeof authority>
type Ask = (question: "who" | "what" | "stop" | "people",subject: string,about?: {on?:string,per?:string}) => ReturnType<View["who"]>
export type State = {index:Index,deployments:Inventory["deployments"],reading:Reading,names?:Map<string,string>}
const tuple = (k: CaseKey) => [k.on,k.item,k.per,k.subject]
const id = (k: CaseKey) => JSON.stringify(tuple(k))
const order = (a: CaseKey,b: CaseKey) => compare(tuple(a),tuple(b))

// The caller supplies exports from the trusted project. Loading records never executes code.
export function loadRequirements(files: Record<string,unknown>, modules: Record<string,Record<string,unknown>>, properties: Set<string>) {
  return Object.entries(files).map(([stem,raw]) => {
    const d = check<Requirement>("requirement",raw,"requirements/" + stem)
    requireThat(d.id === stem,"Requirement id must match " + stem)
    requireThat(properties.has(d.property),stem + " needs " + d.property)
    const [file,name] = d.ask.split("#"), exports = modules[file] ?? {}, pair = exports[name] as Question
    requireThat(Object.hasOwn(exports,name) && pair && typeof pair.cases === "function" && typeof pair.test === "function",
      d.ask + " needs cases and test")
    return {requirement:d,question:pair}
  })
}

function inventory(state: State) {
  const deployments: Inventory["deployments"] = Object.create(null)
  const instances = new Map<string,Set<string | undefined>>()
  for (const [name,rows] of Object.entries(state.deployments)) {
    check("owner",name,"Deployment owner")
    const seen = new Set<string>()
    requireThat(Array.isArray(rows),name + " needs a list of deployments")
    deployments[name] = rows
    for (const d of rows) {
      check("deployment",d,name + ".deployments")
      requireThat(!seen.has(d.id),name + " repeats deployment " + d.id)
      seen.add(d.id)
      if (d.contract) requireThat(state.index.contracts.has(d.contract),name + " needs a defined contract for " + d.id)
      const on = d.network + ":" + d.address
      if (!instances.has(on)) instances.set(on,new Set())
      instances.get(on)!.add(d.contract)
    }
  }
  return {input:{authority:state.index.authority,deployments},instances}
}

function unknownOwners(r: Reading,a: string,path: string[] = []): string[] {
  if (path.includes(a)) return ["Owner cycle at " + a]
  const d = r.accounts[a]
  if (!d) return ["Account not read for " + a]
  if (d.kind !== "safe") return []
  const gaps = d.modules ? [] : ["Nobody asked which modules can act for " + a]
  return [...gaps,...[...d.owners!,...d.modules ?? []].flatMap(o => unknownOwners(r,o,[...path,a]))]
}

function coverage(index: Index,r: Reading,k: CaseKey,versions: Set<string | undefined>) {
  const c = contract(k.item), reason: string[] = []
  if (!Object.hasOwn(r.networks,chain(k.on))) reason.push("Network not read")
  if (!versions.has(c) || versions.has(undefined) || versions.size !== 1 || r.contracts[k.on] !== c)
    reason.push("Contract version not established")
  if (reason.length) return {reason,witness:false}
  if (index.settings.has(k.item)) {
    const row = r.values.find(x => x.setting === k.item && x.on === k.on && x.per === k.per)
    if (!row) reason.push("Value not read")
    return {reason,witness:!!row}
  }
  const scope = {right:k.item,on:k.on,per:k.per}
  const holders = r.holders.filter(x => same(x,scope)), full = r.complete.some(x => same(x,scope))
  if (!full) reason.push("Holder list incomplete")
  for (const h of holders) reason.push(...unknownOwners(r,h.who))
  return {reason:unique(reason),witness:full || holders.length > 0}
}

// The project's code reads one locked copy during a question. No case can change
// the facts for the next one, and an index that it builds serves them all.
function lock<T>(x: T): T {
  const freeze = (v: unknown) => {
    if (!v || typeof v !== "object" || Object.isFrozen(v)) return
    Object.freeze(v)
    Object.values(v).forEach(freeze)
  }
  const copy = structuredClone(x)
  freeze(copy)
  return copy
}

const prepare = (state: State) => {
  const {input,instances} = inventory(state)
  let view: View | undefined
  // A case names a member as `controls/Pool.freezer`. An account has a colon.
  const full = (subject: string) => /:|\/authority\//.test(subject) ? subject : address(subject)
  const ask: Ask = (question,subject,about = {}) => (view ??= authority(state.index,state.reading,state.names))[question](full(subject),about)
  return {state,instances,input:lock(input),facts:lock(state.reading),ask}
}

function evaluate(q: Question,{state,input,instances,facts,ask}: ReturnType<typeof prepare>) {
  const cases = enumeration(q.cases(input))
  const {expected} = cases, missing = [...cases.missing]
  for (const [i,k] of expected.entries()) {
    requireThat(!i || order(expected[i-1],k) < 0,"Duplicate or unsorted case " + id(k))
    const d = state.index.rights.get(k.item) ?? state.index.settings.get(k.item)
    requireThat(d,"Expected a right or setting for " + id(k))
    checkIndex(d.per,k.per,id(k))
    const versions = instances.get(k.on)
    requireThat(versions && (versions.has(contract(k.item)) || versions.has(undefined)),"Unexpected deployment for " + id(k))
  }
  const selected = new Set(expected.map(k => k.item.split("/")[0]))
  for (const [name,rows] of Object.entries(input.deployments)) {
    if (selected.has(name)) for (const d of rows) if (!d.contract)
      missing.push(d.network + ":" + d.address + " has no contract version")
  }
  if (!expected.length) missing.push("No expected cases")
  if (!cases.complete && !missing.length) missing.push("Inventory incomplete")
  const r = state.reading
  const rows = expected.map(k => {
    const {reason,witness} = coverage(state.index,r,k,instances.get(k.on)!)
    const raw = q.test(lock(k),facts,ask)
    const result: Answer = raw === undefined ? {result:"not read",note:"No answer returned"} : answer(raw,id(k))
    if (result.result === "not read") reason.push(result.note)
    for (const why of reason) missing.push(tuple(k).filter(Boolean).join(" ") + ". " + why)
    if (reason.length && !(witness && result.result === "fails"))
      return {key:k,result:"not read" as const,note:reason.join(". ")}
    return {key:k,...result}
  })
  const complete = cases.complete && !missing.length && !!rows.length
  const result: Answer["result"] = rows.some(x => x.result === "fails") ? "fails" :
    complete && rows.every(x => x.result === "holds") ? "holds" : "not read"
  return {result,inventoryComplete:cases.complete && !cases.missing.length,
    setup:{reading:"readings/" + r.id,complete,missing:unique(missing).sort(sortText),cases:rows}}
}

type Result = ReturnType<typeof evaluate>
function transition(a: Answer["result"],b: Answer["result"]) {
  if (a === b) return "unchanged"
  if (b === "not read") return "unreadable"
  if (a === "not read") return "newly read"
  return b === "fails" ? "breaks" : "repairs"
}

function compareResults(a: Result,b: Result) {
  const left = new Map(a.setup.cases.map(x => [id(x.key),x]))
  const right = new Map(b.setup.cases.map(x => [id(x.key),x]))
  const cases = unique([...left.keys(),...right.keys()]).map(k => {
    const before = left.get(k), after = right.get(k)
    const change = !after ? b.inventoryComplete ? "removed" : "unreadable" :
      !before ? a.inventoryComplete ? "added" : "newly read" : transition(before.result,after.result)
    return {key:(before ?? after)!.key,change,before,after}
  }).sort((x,y) => order(x.key,y.key))
  return {change:transition(a.result,b.result),cases}
}

type Attempt = {id:string,reading:string} & ({setup:Result["setup"]} | {failure:string})
export function setup(questions: ReturnType<typeof loadRequirements>,before: State,after?: State,
  save?:(attempt:Attempt) => void) {
  if (after) checkBase(before.reading,after.reading)
  const now = prepare(before), then = after && prepare(after)
  const requirements = questions.map(({requirement,question}) => {
    function ask(on: typeof now) {
      const key = {id:requirement.id,reading:"readings/"+on.state.reading.id}
      let result:Result
      try { result = evaluate(question,on) }
      catch (error) {
        save?.({...key,failure:String(error)})
        throw error
      }
      save?.({...key,setup:result.setup})
      return result
    }
    const a = ask(now)
    const b = then && ask(then)
    return {requirement,before:a,after:b,comparison:b && compareResults(a,b)}
  })
  const name = (id?:string) => id && ((after ?? before).names?.get(id) ?? brief(id))
  const last = (x:typeof requirements[number]) => x.after ?? x.before
  const moved = (["breaks","repairs"] as const).map(change => [change,requirements.filter(x => x.comparison?.change === change).map(x => "“"+x.requirement.says.replace(/\.$/,"")+"”")] as const).filter(([,list]) => list.length)
  // What the change does to the requirements, and then how many hold.
  const verdict = moved.map(([change,list]) => (after!.reading.kind === "simulated" ? "The plan " : "The change ")+change+" "+and(list))
  const totals = ([["holds","hold","holds"],["fails","fail","fails"],["not read","stay open","stays open"]] as const).map(([result,many,one]) => [requirements.filter(x => last(x).result === result).length,many,one] as const).filter(([n]) => n)
    .map(([n,many,one],i) => (i ? count(n) : plural(n,"requirement"))+" "+(n === 1 ? one : many))
  const clip = (note:string) => note.length > 160 ? note.slice(0,158).replace(/\s+\S*$/,"")+"…" : note
  const order = ["fails","not read","holds"], same = (x:Result) => x.setup.cases.filter(c => c.result === x.result)
  const tables:Table[] = after ? [{title:"Requirements with another answer",columns:["Requirement","Where","Before","After","Why"],
    rows:requirements.flatMap(x => x.comparison!.cases.filter(c => c.change !== "unchanged").map(c => [x.requirement.says,[name(c.key.on),c.key.per && name(c.key.per),name(c.key.subject)].filter(Boolean).join(", "),
      c.before?.result ?? "no such case",c.after?.result ?? "no such case",(c.after ?? c.before)!.note]))}].filter(t => t.rows.length) :
    [{title:"Requirements",columns:["Requirement","Result","Cases","Why"],rows:[...requirements].sort((x,y) => order.indexOf(last(x).result)-order.indexOf(last(y).result))
      .map(x => [x.requirement.says,last(x).result,same(last(x)).length+" of "+last(x).setup.cases.length,last(x).result === "holds" ? "" : clip(same(last(x))[0]?.note ?? last(x).setup.missing[0] ?? "")])}]
  return {title:"Requirements "+(after ? "after readings/"+after.reading.id : "in readings/"+before.reading.id),verdict:sentences(...verdict),
    short:requirements.length ? sentences(...verdict,and(totals)) : "No requirements are recorded.",tables:requirements.length ? tables : [],
    tree:{requirements,omissions:after?.reading.omissions ?? before.reading.omissions ?? []}}
}
