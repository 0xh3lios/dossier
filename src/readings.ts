import type { Index } from "./authority.ts"
import { json, local, order } from "./files.ts"
import { reading, type Block, type Holding, type Reading, type Value } from "./records/reading.ts"
import { check, requireThat, text } from "./schema.ts"

export function readRecord(bytes: Uint8Array | string, name = "record"): unknown {
  const raw = typeof bytes === "string" ? bytes : new TextDecoder("utf-8", {fatal:true}).decode(bytes)
  return json(raw,name)
}

const account = (value: unknown, path: string) => check<string>("account",value,path)
export const chain = (a: string) => a.split(":")[0]
export const contract = (id: string) => id.split(".")[0]
export const unique = <T>(xs: T[]) => [...new Set(xs)]

type Scope = Omit<Holding,"who">

export function compare(a: (string|undefined)[], b: (string|undefined)[]) {
  for (const [i,x] of a.entries()) {
    const y = b[i]
    if (x !== y) return x === undefined ? -1 : y === undefined ? 1 : order(x,y)
  }
  return 0
}

export function parts(x: Scope | Value) {
  return ["right" in x ? x.right : x.setting,x.on,x.per,"who" in x ? String(x.who) : undefined]
}
export const key = (x: Scope | Value) => JSON.stringify(parts(x))
export const same = (a: Scope,b: Scope) => a.on === b.on && a.right === b.right && a.per === b.per

export function checkIndex(dim: string | undefined, index: string | undefined, p: string, networks?: Reading["networks"]) {
  requireThat(!!dim === (index !== undefined), p + (dim ? " needs an index" : " cannot have an index"))
  if (index === undefined) return
  text(index,p)
  // A composite key such as TYPE/0x… is one opaque index. Its last label
  // describes one component, not the type of the complete index.
  if (/\band\b|,/i.test(dim!) && index.includes("/")) {
    for (const part of index.split("/")) {
      requireThat(part.trim(),p + " needs each part of the index")
      if (accountLike(part)) checkIndex("account",part,p,networks)
    }
    return
  }
  if (/^0x[\da-f]{40}$/i.test(index) || /^(?:account|address|holder|owner|user|borrower|limiter|controller|token|wallet|spender|signer|.* (?:account|address|holder|owner|wallet))$/i.test(dim!) || accountLike(index)) {
    account(index,p)
    if (networks) requireThat(Object.hasOwn(networks,chain(index)),p + " uses an unread network")
  }
}
const accountLike = (x: string) => /^[a-z][a-z0-9-]*:[^/]+$/.test(x)

export function checkBase(before: Reading, after: Reading) {
  if (after.kind !== "simulated") return
  requireThat(before.kind === "observed" && after.base === "readings/" + before.id && before.id !== after.id,
    after.id + " needs its observed base")
  for (const [n,b] of Object.entries(after.networks)) {
    const original = before.networks[n]
    requireThat(original && original.block === b.block && original.hash === b.hash && original.time === b.time,
      after.id + " needs the base checkpoint on " + n)
  }
}

export function loadReading(index: Index, data: unknown, stem?: string, base?: Reading): Reading {
  const record = reading(data)
  requireThat(stem === undefined || stem === record.id,"Reading id must match " + stem)
  return connectReading(index,record,base)
}

// Workspace records have already passed the file checks. Only links and ordering remain.
export function connectReading(index: Index, record: Reading, base?: Reading): Reading {
  const r = structuredClone(record)
  // The part after a pin must itself be a local path.
  for (const file of [...r.files,...r.receipts ?? [],...r.plan ? [r.plan] : []])
    local(text(file,r.id).replace(/^@[^/]+\//,""))
  const known = (a: string) => requireThat(Object.hasOwn(r.networks,chain(a)),r.id + " lacks the network for " + a)
  if (r.kind === "simulated") {
    for (const c of r.calls!) {
      known(c.from)
      known(c.to)
      requireThat(chain(c.to) === chain(c.from),r.id + " has a call across networks")
    }
    requireThat(base,r.id + " needs its observed base")
    checkBase(base,r)
  }
  for (const [on,c] of Object.entries(r.contracts)) {
    known(on)
    requireThat(index.contracts.has(c),on + " needs a defined contract version for " + c)
    requireThat(r.accounts[on]?.kind !== "key",on + " cannot be both a key and a contract")
  }
  for (const [a,d] of Object.entries(r.accounts)) {
    known(a)
    if (d.kind === "safe") {
      d.owners!.forEach(known)
      for (const id of [...d.modules ?? [],...d.guard ? [d.guard] : []]) {
        known(id)
        requireThat(chain(id) === chain(a),a + " needs a module or guard on its own network")
      }
    }
  }
  for (const table of ["holders","no","complete","values"] as const) {
    let previous: (string|undefined)[] | undefined
    for (const x of r[table]) {
      const id = "right" in x ? x.right : x.setting
      const def = "right" in x ? index.rights.get(id) : index.settings.get(id)
      const p = r.id + " " + table + " " + key(x)
      known(x.on)
      requireThat(def && r.contracts[x.on] === contract(id),p + " needs its own contract version")
      checkIndex(def.per,x.per,p,r.networks)
      if ("who" in x) {
        known(x.who)
        requireThat(chain(x.who) === chain(x.on),p + " needs a holder on the same network")
      }
      if ("setting" in x && index.settings.get(id)!.kind === "address") known(account(x.value,p))
      const current = parts(x)
      if (previous) requireThat(compare(previous,current) < 0,p + " is out of order")
      previous = current
    }
  }
  return r
}

type Candidates = string[] | Record<string,string[]>
type Selection = {who?:Candidates,per?:Candidates}
type Call = {id:string,on:string,block:Block,method:string,arguments:string[],from?:string}
type Probe = {
  item:string,on:string,per?:string,who?:string,read:string,
  calls:{id:string,field?:string}[],test?:string, pointer?:boolean
}
type Reply = {id:string,value:unknown}
const bare = (x: string) => accountLike(x) ? x.slice(x.indexOf(":")+1) : x

// Only split the small expression language. The project chooses the ABI and resolves constants.
export function questions(index: Index,seed: Reading,select: Selection = {}) {
  const calls = new Map<string,Call>(), probes: Probe[] = [], unread: string[] = []
  function ask(on: string,method: string,args: string[],from?: string) {
    const block = seed.networks[chain(on)]
    const id = JSON.stringify([seed.id,chain(on),block.block,block.hash,on,method,args,from])
    calls.set(id,{id,on,block,method,arguments:args,from})
    return id
  }
  function plan(probe: Probe) {
    const {on,per,who,read} = probe
    const direct = /^\{who\}\s*=\s*\{this\}$/.test(read)
    if (direct) {
      probes.push({...probe,who:on,test:"itself"})
      return
    }
    const expr = read.trim().split(/\s*&\s*/)
    if (expr.length > 2) return unread.push(probe.item + " needs a decoder for " + read)
    const pieces = []
    for (const part of expr) {
      const m = /^(?:(\{per\})\.)?([A-Za-z_]\w*)\(([^()]*)\)(?:\.(\w+))?(?: from (\{who\}))?(?:\s*(==?|>|!=)\s*(\{who\}|\{this\}|true|false|\d+|0x[0-9a-fA-F]+))?$/.exec(part)
      if (!m) return unread.push(probe.item + " needs a decoder for " + read)
      const [,remote,method,args,field,from,op,expected] = m
      const tokens = args.trim() ? args.split(",").map(x => x.trim()) : []
      if (tokens.some(x => !/^(?:\{(?:who|this|per)\}|[A-Z][A-Z0-9_]*|0x[0-9a-fA-F]+|\d+)$/.test(x)) ||
          remote && (!per || !accountLike(per) || chain(per) !== chain(on)) ||
          (from || tokens.includes("{who}")) && !who || (tokens.includes("{per}") && !per) ||
          op === ">" && !/^(?:\d+|0x[0-9a-fA-F]+)$/.test(expected) || expr.length > 1 && op) return unread.push(probe.item + " needs inputs for " + read)
      const values = tokens.map(x => x === "{this}" ? bare(on) : x === "{per}" ? bare(per!) : x === "{who}" ? bare(who!) : x)
      pieces.push({id:ask(remote ? per! : on,method,values,from ? bare(who!) : undefined),field})
      if (op) probe.test = op + expected
    }
    if (expr.length === 2) probe.test = "mask"
    probe.calls = pieces
    probes.push(probe)
  }
  for (const [on,c] of Object.entries(seed.contracts)) {
    const rows = [...seed.holders,...seed.no,...seed.complete,...seed.values].filter(x => x.on === on)
    for (const d of [...index.rights.values(),...index.settings.values()]) {
      if (contract(d.id) !== c) continue
      const own = rows.filter(x => ("right" in x ? x.right : x.setting) === d.id)
      const choose = (xs: Candidates | undefined,found: string[]) =>
        unique((Array.isArray(xs) ? xs : xs?.[d.id] ?? (d.per ? xs?.[d.per] : undefined)) ?? found)
      const items = d.per ? choose(select.per,own.flatMap(x => x.per ? [x.per] : [])) : [undefined]
      if (!items.length) unread.push(d.id + " on " + on + " needs an index")
      for (const per of items) {
        checkIndex(d.per,per,d.id,seed.networks)
        const base = {item:d.id,on,per}
        if ("same_as" in d && d.same_as) plan({...base,pointer:true,read:d.same_as.at,calls:[]})
        if (!d.read) continue
        const candidates = choose(select.who,own.flatMap(x => "who" in x && x.per === per ? [x.who] : []))
          .filter(a => chain(account(a,d.id)) === chain(on))
        const needsWho = d.read.replace(/={1,2}\s*\{who\}$/,"").includes("{who}") && !/^\{who\}\s*=/.test(d.read)
        const accounts = needsWho ? candidates : [undefined]
        if (!accounts.length) unread.push(d.id + " on " + on + " needs a candidate")
        for (const who of accounts) plan({...base,who,read:d.read,calls:[]})
      }
    }
  }
  return {calls:[...calls.values()],probes,unread:unique(unread)}
}

function number(v: unknown) {
  if (typeof v === "number" && Number.isSafeInteger(v)) return BigInt(v)
  if (typeof v === "string" && /^(?:-?\d+|0x[0-9a-fA-F]+)$/.test(v)) return BigInt(v)
}

function qualifies(test: string | undefined,values: unknown[],on: string) {
  const [v,w] = values
  const a = number(v), b = number(w)
  if (test === "mask") return a !== undefined && b !== undefined && a >= 0n && b >= 0n ? (a & b) !== 0n : undefined
  const m = /^(==?|!=|>)(.+)$/.exec(test ?? "=true")
  if (!m) return
  const [,op,want] = m
  let equal: boolean
  if (want === "{this}") {
    if (typeof v !== "string") return
    equal = qualify(v,on) === on
  } else if (want === "true" || want === "false") {
    if (typeof v !== "boolean" && a !== 0n && a !== 1n) return
    equal = (v === true || a === 1n) === (want === "true")
  } else {
    const n = number(want)
    if (a === undefined || n === undefined) return
    if (op === ">") return a > n
    equal = a === n
  }
  return op === "!=" ? !equal : equal
}

function qualify(v: unknown,on: string) {
  requireThat(typeof v === "string","Expected an account")
  const a = account(v.includes(":") ? v : chain(on) + ":" + v,"Returned account")
  requireThat(chain(a) === chain(on),"Returned account uses another network")
  return a
}

// Only input metadata survives. Reusing a domain never reuses its answers or completeness.
export function fromAnswers(index: Index,seed: Reading,select: Selection,replies: Reply[],base?: Reading) {
  const {calls,probes,unread} = questions(index,seed,select)
  const ids = new Set(calls.map(c => c.id)), results = new Map<string,unknown>()
  for (const x of replies) {
    requireThat(ids.has(x.id) && !results.has(x.id),"Unexpected or repeated answer " + x.id)
    results.set(x.id,x.value)
  }
  const r: Reading = {...structuredClone(seed),holders:[],no:[],complete:[],values:[]}
  const pointers: {probe:Probe,to:string}[] = []
  for (const p of probes) {
    const {item,on,per,test} = p
    const values = p.calls.map(({id,field}) => {
      const v = results.get(id)
      if (!field) return v
      if (v && typeof v === "object" && Object.hasOwn(v,field)) return (v as Record<string,unknown>)[field]
    })
    const gap = item + " on " + on + (per ? " for " + per : "") + (p.who ? " with " + p.who : "") + " was not read"
    if (values.some(v => v === undefined || v === null)) {
      unread.push(gap)
      continue
    }
    try {
      if (p.pointer) {
        pointers.push({probe:p,to:qualify(values[0],on)})
        continue
      }
      const setting = index.settings.get(item)
      if (setting) {
        const value = test ? qualifies(test,values,on) :
          setting.kind === "address" ? qualify(values[0],on) : check<Value["value"]>("scalar",values[0],item)
        if (value === undefined) unread.push(gap)
        else r.values.push({setting:item,on,...per && {per},value})
        continue
      }
      const ownerTest = test === "={who}" || test === "=={who}"
      const who = ownerTest && !p.who ? qualify(values[0],on) : p.who
      const yes = test === "itself" ? true : ownerTest ? qualify(values[0],on) === who : qualifies(test,values,on)
      if (!who || yes === undefined) unread.push(gap)
      else (yes ? r.holders : r.no).push({right:item,on,...per && {per},who})
    } catch {
      unread.push(gap)
    }
  }
  for (const rows of [r.holders,r.no]) {
    const seen = new Set(rows.map(key))
    for (const x of rows) for (const {probe:p,to} of pointers) {
      const via = index.rights.get(p.item)!.same_as!
      if (via.right !== x.right || x.on !== to || p.per !== x.per) continue
      const h = {...x,right:p.item,on:p.on}
      if (!seen.has(key(h))) {
        rows.push(h)
        seen.add(key(h))
      }
    }
  }
  for (const rows of [r.holders,r.no,r.values]) rows.sort((x,y) => compare(parts(x),parts(y)))
  return {reading:loadReading(index,r,r.id,base),unread:unique(unread)}
}
