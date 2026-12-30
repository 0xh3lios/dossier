// Who can change what. The records say what the code asks for and a reading
// says who holds it. An answer follows each call back to those who decide.
import { authority as parse } from "./records/authority.ts"
import type { Act, Authority, Change, Contract, Right, Setter, Setting } from "./records/authority.ts"
import { check, requireThat } from "./schema.ts"
import { chain, checkBase, checkIndex, contract, key, same, unique } from "./readings.ts"
import type { Holding, Reading, Value } from "./records/reading.ts"
import type { Unit } from "./records/workspace.ts"
import { alias, amount, and, atLeast, largest, blocks, brief, can, capital, count, duration, firstSentence, lower, once, or, part, plural, range,
  seconds, sentences, some, the, verbs, zero } from "./sentences.ts"

export type { Authority }
const groups = ["contracts","rights","settings","acts"] as const
type Group = typeof groups[number]
type Definition = Right | Setting | Act
export type Index = {
  authority:Record<string,Authority>, contracts:Map<string,Contract>, rights:Map<string,Right>,
  settings:Map<string,Setting>, acts:Map<string,Act>, units?:Map<string,Unit>
}

export const address = (id:string) => id.replace("/","/authority/")
const open = (caller:string) => caller === "anybody" || caller === "self"
// A reference may pick one index, as in Roles.member[0x07da68f5].
const pick = (ref:string) => /^(.+?)(?:\[([^[\]\s]+)\])?$/.exec(ref)!.slice(1) as [string,string?]
const condition = /^(not )?(\S+)(?: >= (\S+))?$/
// A condition compares with another setting, with a level or with the largest number.
const level = (b?:string) => b === "top" || /^\d+$/.test(b ?? "")
const reaches = (to:number | "top",b = "1") => to === "top" || b !== "top" && to >= Number(b)
const calls = (d:Definition):(Change | Setter | Act)[] =>
  "asked" in d ? [...d.given ?? [],...d.taken ?? []] : "set" in d ? d.set : [d]

export function catalog(documents:Record<string,unknown>,reject?:(id:string,error:unknown) => void,checked = false):Index {
  const index:Index = {authority:Object.create(null),contracts:new Map(),rights:new Map(),settings:new Map(),acts:new Map()}
  const guard = (id:string,work:() => void) => {
    try { work() }
    catch (err) {
      if (!reject) throw err
      reject(id,err)
    }
  }
  for (const [name,raw] of Object.entries(documents)) guard(name,() => {
    const doc = checked ? raw as Authority : parse(raw,check<string>("owner",name,"Dossier name")+"/authority.json")
    index.authority[name] = doc
    for (const group of groups) for (const d of structuredClone(doc[group]))
      (index[group] as Map<string,{id:string}>).set(name+"/"+d.id,{...d,id:name+"/"+d.id})
  })
  // Every reference gets its full id once. The engine never guesses an owner.
  function connect(d:Definition) {
    const ref = (id:string,...among:Group[]) => {
      const full = id.includes("/") ? id : d.id.split("/")[0]+"/"+id
      requireThat(among.some(group => index[group].has(pick(full)[0])),address(d.id)+" needs "+pick(full)[0]+" in "+among.join(" or "))
      return full
    }
    const text = (s:string) => s.replace(/\{([^{}\s]+)/g,(_,id) => "{"+ref(id,"settings"))
    if ("asked" in d && d.same_as?.right) d.same_as.right = ref(d.same_as.right,"rights")
    for (const c of calls(d)) {
      c.by = c.by.map(k => open(k) ? k : ref(k,"rights"))
      requireThat(unique(c.by).length === c.by.length,address(d.id)+" repeats a caller")
      if (c.effect) c.effect = text(c.effect)
      if (c.waits) c.waits.setting = ref(c.waits.setting,"settings")
      if ("after" in c && c.after) c.after = ref(c.after,"acts")
      c.while = c.while?.map(s => {
        const [,not = "",a,b] = condition.exec(s)!
        return not+ref(a,"settings","rights")+(b ? " >= "+(level(b) ? b : ref(b,"settings")) : "")
      })
    }
    if ("by" in d) {
      if (d.carries) d.carries = ref(d.carries,"contracts")
      for (const w of d.sets ?? []) {
        w.setting = ref(w.setting,"settings")
        w.effect = text(w.effect)
      }
    }
  }
  for (const d of [...index.rights.values(),...index.settings.values(),...index.acts.values()]) guard(address(d.id),() => connect(d))
  return index
}

function smallest(groups:string[][]) {
  const kept:string[][] = []
  for (const g of groups.sort((a,b) => a.length-b.length)) if (!kept.some(k => k.every(x => g.includes(x)))) kept.push(g)
  return kept
}

// The smallest groups of keys that can act for an account. Modules act alone.
export function signers(r:Reading,who:string,seen:string[] = []):{groups:string[][],missing:string[]} {
  const d = r.accounts[who]
  if (d?.kind === "key") return {groups:[[who]],missing:[]}
  if (d?.kind !== "safe" || seen.includes(who)) return {groups:[],missing:[who]}
  const inner = (ids:string[]) => ids.map(id => signers(r,id,[...seen,who]))
  const owners = inner(d.owners!), modules = inner(d.modules ?? [])
  const choices:string[][][] = [[[]],...Array.from({length:d.needs!},() => [])]
  for (const {groups} of owners) for (let i = d.needs!; i > 0; i--)
    choices[i] = smallest([...choices[i],...choices[i-1].flatMap(a => groups.map(b => unique([...a,...b]).sort()))])
  return {groups:smallest([...choices[d.needs!],...modules.flatMap(m => m.groups)]),
    missing:unique([...owners,...modules].flatMap(m => m.missing).concat(d.modules ? [] : [who]))}
}

type Spot = {on:string, per?:string}
type Selection = Partial<Spot>
type Call = (Change | Setter | Act) & {id:string, title?:string, with?:string, after?:string}
type Gap = {kind:"contract" | "account" | "list" | "modules" | "place" | "outside", id:string, on?:string, per?:string}
type Node = {
  kind:"account" | "right" | "call" | "open", id:string, on:string, per?:string, item?:string, call?:Call,
  next?:Edge[], gaps:Gap[], shut?:{why:string,setup?:boolean,by?:string}, found?:Map<Node,Way>
}
type Edge = {to:Node, seconds?:number, blocks?:number, first?:boolean, holding?:Holding}
type Way = {node:Node, back?:Way, first:number, seconds:number, blocks:number, hops:number}
type Cause = {text:string, node:Node, free:boolean, brief?:string, to?:number | "top"}
type Switch = {d:Setting, spot:Spot, not:boolean, from?:string, key:string}
type Seat = {d:Right, spot:Spot, start:Node}
export type Step = {text:string, id?:string, on?:string, name?:string, per?:string, who?:string, at?:string, call?:string, notes:string[]}
export type Row = {
  who:string, account?:string, what:string[], where:string, people:string, when:string, through:string, first?:boolean,
  open?:string[], was?:string, steps:Step[]
}
type Fold = {title:string, items:string[]}
export type Answer = {
  question:string, subject:string, title:string, reading:string, kind:Reading["kind"], omissions:string[], now?:string,
  short:string, columns:[keyof Row,string][], rows:Row[], lines:string[], folds:Fold[], unknown?:string[], places?:Place[], tables?:Table[]
}
export type Table = {title:string, columns:string[], rows:string[][]}
export type Decider = {name:string, right?:string, accounts:string[], people:string, quick:number, slow:number, alone:boolean}
// One deployment or one index of many, with the value of a setting there.
type Place = {name:string, on:string, per?:string, now?:string}

const easier = (a:Way,b:Way) => a.first-b.first || a.seconds-b.seconds || a.blocks-b.blocks || a.hops-b.hops
const path = (way:Way | undefined):Way[] => way ? [...path(way.back),way] : []
const unread = 1e15

export function authority(index:Index,r:Reading,names = new Map<string,string>()) {
  const {contracts,rights,settings,acts} = index
  const row = (...x:(string | undefined)[]) => JSON.stringify(x)
  const push = <K,V>(map:Map<K,V[]>,k:K,v:V) => { map.has(k) ? map.get(k)!.push(v) : map.set(k,[v]) }
  const instances = new Map<string,string[]>(), carriers = new Map<string,Act[]>(), writers = new Map<string,[Act,NonNullable<Act["sets"]>[number]][]>()
  for (const [on,c] of Object.entries(r.contracts)) push(instances,c,on)
  for (const a of acts.values()) {
    if (a.carries) push(carriers,a.carries,a)
    for (const w of a.sets ?? []) push(writers,pick(w.setting)[0],[a,w])
  }
  const holders = Map.groupBy(r.holders,h => row(h.right,h.on,h.per)), held = Map.groupBy(r.holders,h => h.who)
  const lists = new Set(r.complete.map(x => row(x.right,x.on,x.per)))
  const values = new Map(r.values.map(x => [row(x.setting,x.on,x.per),x.value]))
  const pointers = Map.groupBy(r.values.filter(x => settings.get(x.setting)?.kind === "address"),x => x.on)
  const items = new Map<string,Set<string>>()
  for (const x of [...r.holders,...r.no,...r.complete,...r.values]) if (x.per) {
    const k = row("right" in x ? x.right : x.setting,x.on)
    items.has(k) ? items.get(k)!.add(x.per) : items.set(k,new Set([x.per]))
  }

  // Which deployed contract a definition means, seen from this one. Never
  // choose between several. An address in a setting can lead to another network.
  const seen = new Map<string,string | undefined>()
  function near(id:string,on:string) {
    const c = contract(id), k = row(c,on)
    if (r.contracts[on] === c) return on
    if (!seen.has(k)) {
      const all = instances.get(c) ?? [], local = all.filter(a => chain(a) === chain(on))
      const linked = all.filter(a => pointers.get(on)?.some(x => x.value === a))
      seen.set(k,linked.length === 1 ? linked[0] : local.length === 1 ? local[0] : undefined)
    }
    return seen.get(k)
  }
  // Who makes a call that uses the rights of a contract. A record can say that
  // another contract does. The reading has to show that it holds a right there.
  const commanders = (a:Act,of:string) => contract(a.id) === r.contracts[of] ? [of] :
    (instances.get(contract(a.id)) ?? []).filter(on => held.get(on)?.some(h => h.on === of))
  // The index comes from the reference, from the item asked about or from the
  // contract that is written to. Without one, every recorded index counts.
  function spots(ref:string,on:string,about:(string | undefined)[] = []):Spot[] {
    const [id,fixed] = pick(ref), d = (rights.get(id) ?? settings.get(id))!, at = near(id,on)
    if (!at) return []
    const known = items.get(row(id,at)) ?? new Set<string>()
    if (!("per" in d) || !d.per || "same_as" in d && !known.size) return [{on:at}]
    const hit = (fixed ? [fixed,chain(at)+":"+fixed] : about).find(x => x && known.has(x))
    return hit ? [{on:at,per:hit}] : fixed ? [{on:at,per:fixed}] : [...known].map(per => ({on:at,per}))
  }
  // Every value that the reference can mean here. A zero can defer to a shared one.
  function found(ref:string,on:string,about:(string | undefined)[] = []) {
    const [id] = pick(ref), shared = settings.get(id)!.default
    return spots(ref,on,about).flatMap(s => {
      const v = values.get(row(id,s.on,s.per)), common = shared && zero(v) ?
        [shared,chain(s.on)+":"+shared].map(per => values.get(row(id,s.on,per))).find(x => x !== undefined) : undefined
      return common ?? v ?? []
    })
  }
  const value = (ref:string,on:string,about:(string | undefined)[]) => {
    const all = found(ref,on,about)
    return all.length === 1 ? all[0] : undefined
  }
  const pointer = (on:string,getter:string,per?:string) => pointers.get(on)?.find(x =>
    settings.get(x.setting)!.read === getter && (!x.per || x.per === per))?.value as string | undefined

  const kind = (id:string) => r.accounts[id]?.kind ?? (r.contracts[id] ? "contract" : undefined)
  const label = (id:string) => names.get(id) ?? alias(id) ?? contracts.get(r.contracts[id])?.title
  const name = (id:string) => label(id) ?? {key:"Key ",safe:"Group ",contract:"Contract ",outside:"Account "}[kind(id) ?? "outside"]+brief(id)
  // An index such as ETH-B keeps its spelling. Only an account may get its name from its id.
  const item = (per:string) => names.get(per) ?? (/^[a-z][\w-]*:/.test(per) ? name(per) : brief(per))
  // A setting without a unit takes that of its index, such as the token or the purpose of a limit.
  const measured = (d:Setting,per?:string) => {
    const own = per && (!d.unit || d.unit === "per second") ? index.units?.get(per) ?? index.units?.get(per.slice(per.indexOf(":")+1)) : undefined
    return own ? {...d,...own,unit:[own.unit,d.unit].filter(Boolean).join(" ")} : d
  }
  const full = (id:string) => label(id) && !alias(id) ? label(id)+" ("+brief(id)+")" : name(id)
  // Several places can have several amounts. Those at zero are out of use.
  function show(ref:string,at:[string,(string | undefined)[]][],field?:string) {
    const d = settings.get(pick(ref)[0])!, all = at.flatMap(([on,about]) => found(ref,on,about)), used = all.length > 1 ? all.filter(v => !zero(v)) : all
    const told = unique(used.sort((a,b) => atLeast(part(d,a,field),part(d,b,field)) ? 1 : -1).map(v => amount(d,v,name,field)))
    return told.length ? range(told) : "an amount that nobody has read"
  }
  const fill = (text:string,at:Node[]) => once(text.replace(/\{(\S+?)(?: ([^{}]+))?\}/g,(_,ref,field) => show(ref,at.map(n => [n.on,[n.per,n.item]]),field)))
  const known = verbs([...rights.values()].flatMap(d => [d.allows,...calls(d).flatMap(c => c.effect ?? [])])
    .concat([...settings.values()].flatMap(d => d.set.map(s => s.effect)),
      [...acts.values()].flatMap(a => [a.effect ?? "",...a.sets?.map(w => w.effect) ?? []])))

  const nodes = new Map<string,Node>()
  function node(kind:Node["kind"],id:string,on:string,per?:string,item?:string,call?:Call) {
    // One function can have several entries, each with its own callers and wait.
    const k = row(kind,id,on,per,item,call && JSON.stringify([call.with,call.at,call.by,call.after,call.waits,call.while]))
    if (!nodes.has(k)) nodes.set(k,{kind,id,on,per,item,call,gaps:[]})
    return nodes.get(k)!
  }
  const run = (c:Call,on:string,per?:string,item?:string) => node("call",c.id,on,per,item,c)
  // Only a contract that forwards calls by an indexed right cares whom it calls.
  const actor = (id:string,on:string) => node("account",id,carriers.get(r.contracts[id])?.some(a =>
    a.by.some(k => !open(k) && rights.get(pick(k)[0])!.per)) ? on : "")

  // Who holds a right here. A delegated right follows its measured pointer.
  function members(ref:string,on:string,about:(string | undefined)[]):string[] {
    const d = rights.get(pick(ref)[0])!
    return spots(ref,on,about).flatMap(s => {
      const to = d.same_as && pointer(s.on,d.same_as.at,s.per)
      if (d.same_as?.right) return to ? members(d.same_as.right,to,[s.per]) : []
      return holders.get(row(d.id,s.on,s.per))?.map(h => h.who) ?? []
    })
  }
  // A condition that the reading decides. An unread one stays open.
  function closed(c:Call,on:string,about:(string | undefined)[]) {
    for (const s of c.while ?? []) {
      const [,not,a,b] = condition.exec(s)!, [id] = pick(a), d = settings.get(id)
      if (!d) {
        // A right of this contract has to be taken. One of another contract has to be its own.
        const own = contract(id) === r.contracts[on]
        if ((own ? members(a,on,about).length > 0 : !!held.get(on)?.some(h => h.right === id)) === !!not)
          return {why:own ? "Somebody already is "+lower(rights.get(id)!.title) : name(on)+" is no longer "+lower(rights.get(id)!.title),setup:own && !!not}
        continue
      }
      const goal = !b ? undefined : b === "top" ? String(largest) : level(b) ? b : value(b,on,about)
      const all = found(a,on,about), enough = all.map(v => b ? atLeast(v,goal) : !zero(v))
      // Several entries close the call only together.
      if (all.length && enough.every(x => x === !!not)) return {by:id,setup:!!not && id === c.id,why:d.title+": "+(d.fields ? "not set" : all.length === 1 ? show(a,[[on,about]]) : not ? "on" : "zero")+
        (b && !level(b) ? ". It would have to "+(not ? "stay below " : "reach ")+show(b,[[on,about]]) : "")}
    }
  }
  function time(c:Call,on:string,about:(string | undefined)[]) {
    if (!c.waits) return
    const d = settings.get(pick(c.waits.setting)[0])!, all = found(c.waits.setting,on,about), past = Date.parse(r.networks[chain(on)].time)/1000
    // Several items can have several waits. Those at zero are out of use.
    const long = unique((all.length > 1 ? all.filter(v => !zero(v)) : all).map(v =>
      d.unit === "time" ? Math.max(0,Number(v)-past) : /^blocks?$/.test(d.unit ?? "") ? Number(v) : seconds(v,d.unit) ?? NaN)).sort((a,b) => a-b)
    const tell = /^blocks?$/.test(d.unit ?? "") ? blocks : duration
    return {d,all,for:c.waits.for,again:!c.after && d.unit !== "time",least:long[0],known:long.length > 0 && !long.some(Number.isNaN),
      blocks:/^blocks?$/.test(d.unit ?? ""),told:!long.length ? "a wait that nobody has read" : long.some(Number.isNaN) ? "a wait of "+range(unique(all.map(v => amount(d,v,name))))+" in a unit that nobody has recorded" :
        range(long.map(tell))}
  }

  function expand(n:Node):Edge[] {
    const missing = (kind:Gap["kind"],id:string,on?:string,per?:string) => { n.gaps.push({kind,id,on,per}); return [] }
    const about = [n.per,n.item]
    if (n.kind === "account") {
      const d = r.accounts[n.id], c = r.contracts[n.id]
      if (d?.kind === "safe") {
        for (const id of signers(r,n.id).missing) if (!d.modules?.includes(id)) missing(kind(id) === "safe" ? "modules" : kind(id) ? "contract" : "account",id)
        return (d.modules ?? []).map(m => ({to:actor(m,n.on)}))
      }
      if (d && d.kind !== "contract") return []
      if (!c) return missing(d ? "contract" : "account",n.id)
      return (carriers.get(c) ?? []).flatMap(a => {
        const from = commanders(a,n.id)
        if (from.length) return from.map(on => ({to:run(a,on,undefined,n.on || undefined)}))
        const unread = [...rights.values()].find(d => contract(d.id) === c && !d.same_as && !d.outside && !d.decider && spots(d.id,n.id).some(s => !lists.has(row(d.id,s.on,s.per))))
        return unread ? missing("list",unread.id,n.id) : []
      })
    }
    if (n.kind === "call") {
      const c = n.call!, wait = time(c,n.on,about)
      n.shut = closed(c,n.on,about)
      if (n.shut) return []
      const cost = !wait || wait.again ? {} : !wait.known ? {seconds:unread} : wait.blocks ? {blocks:wait.least} : {seconds:wait.least}
      if (!c.after) return c.by.flatMap(k => open(k) ? [{to:node("open",k,""),...cost}] : asks(n,k,about).map(to => ({to,...cost})))
      // Whoever prepares the call decides. Somebody still has to be able to run it.
      const on = near(c.after,n.on)
      if (!c.by.some(k => open(k) || members(k,n.on,about).length || spots(k,n.on,about).some(s => !lists.has(row(pick(k)[0],s.on,s.per)))))
        n.shut = {why:"Nobody holds the right to run it"}
      return n.shut ? [] : on ? [{to:run(acts.get(c.after)!,on,n.per,n.item),...cost}] : missing("place",c.after,n.on)
    }
    if (n.kind === "open") return []
    const d = rights.get(n.id)!, to = d.same_as && pointer(n.on,d.same_as.at,n.per), edges:Edge[] = []
    if (d.decider) edges.push({to:node("open",d.id,n.on)})
    if (d.outside) missing("outside",d.id,n.on,n.per)
    if (d.same_as) {
      if (!to) missing("place",d.id,n.on,n.per)
      else if (d.same_as.right) edges.push(...asks(n,d.same_as.right,[n.per],to).map(to => ({to})))
      else edges.push({to:actor(to,n.on)})
    } else if (/^\{(who|this)\}==?\{(who|this)\}$/.test(d.read?.replace(/\s/g,"") ?? "")) edges.push({to:actor(n.on,n.on)})
    else {
      // The contract that an outside party has chosen only carries out its choice.
      for (const h of holders.get(row(d.id,n.on,n.per)) ?? [])
        if (!d.decider || kind(h.who) !== "contract")
          // Some contracts give a right to everybody, often by naming the zero address.
          edges.push({to:h.who.endsWith(":anybody") ? node("open","anybody","") : actor(h.who,n.on),holding:h})
      if (!d.outside && !lists.has(row(d.id,n.on,n.per))) missing("list",d.id,n.on,n.per)
    }
    if (!d.decider) for (const g of d.given ?? []) if (!g.by.every(k => pick(k)[0] === d.id))
      edges.push({to:run({...g,id:d.id},n.on,n.per,n.item),first:true})
    return edges
  }
  function asks(n:Node,ref:string,about:(string | undefined)[],on = n.on) {
    const [id] = pick(ref), found = spots(ref,on,about)
    if (!found.length) n.gaps.push({kind:near(id,on) ? "list" : "place",id,on})
    return found.map(s => node("right",id,s.on,s.per))
  }

  // The easiest way back from a call to everybody on it.
  function reach(start:Node) {
    if (start.found) return start.found
    const found = new Map<Node,Way>([[start,{node:start,first:0,seconds:0,blocks:0,hops:0}]]), queue = [start]
    for (const n of queue) for (const e of n.next ??= expand(n)) {
      const from = found.get(n)!, old = found.get(e.to)
      const way = {node:e.to,back:from,first:from.first+(e.first ? 1 : 0),seconds:from.seconds+(e.seconds ?? 0),
        blocks:from.blocks+(e.blocks ?? 0),hops:from.hops+1}
      if (old && easier(way,old) >= 0) continue
      found.set(e.to,way)
      queue.push(e.to)
    }
    return start.found = found
  }
  // A decision ends at a key, a group of signers, anybody or an outside party.
  const decides = (n:Node) => n.kind === "open" || n.kind === "account" && ["key","safe","outside"].includes(r.accounts[n.id]?.kind)
  const ends = (start:Node,first = false) => [...reach(start).values()].filter(w => decides(w.node) && (first || !w.first))

  const phrases = new Map<string,string | undefined>()
  const phrase = (text:string) => { if (!phrases.has(text)) phrases.set(text,can(firstSentence(text),known)); return phrases.get(text) }
  const say = (text:string) => phrase(text) ?? firstSentence(text).replace(/\.$/,"")
  const role = (w:Way) => { const right = path(w).findLast(x => x.node.kind === "right"); return right ? rights.get(right.node.id)!.title : name(w.node.id) }
  const who = ({node:n,...w}:Way) => n.kind === "open" ? {anybody:"Anybody",self:"Each holder"}[n.id] ?? rights.get(n.id)!.decider!.who :
    label(n.id) ?? role({node:n,...w})
  function quorum(n:Node) {
    if (n.kind === "open") return open(n.id) ? "one" : rights.get(n.id)!.decider!.people
    const d = r.accounts[n.id]
    return d.kind === "safe" ? d.needs+" of "+d.owners!.length : d.kind === "key" ? "one" : d.kind === "outside" ? "a contract on another network" : "a contract"
  }
  // Two of five signers, but both of two.
  const some_ = (needs:number,all:number) => (all === 1 ? "the signer" : needs === all ? (all === 2 ? "both" : "all "+count(all))+" signers" : count(needs)+" of "+count(all)+" signers")+" of "
  function speaker(w:Way) {
    const d = w.node.kind === "account" ? r.accounts[w.node.id] : undefined, called = label(w.node.id)
    const about = called ? the(called) : "the "+lower(who(w))+" ("+brief(w.node.id)+")"
    return !d ? who(w) : d.kind === "safe" ? some_(d.needs!,d.owners!.length)+about : about
  }
  const singular = ({node:n}:Way) => n.kind === "account" ? kind(n.id) === "key" : n.id === "self"
  // The contracts between, from the decision to the place asked about.
  const between = (w:Way,besides?:string) => unique(path(w).flatMap(({node:n}) => n.kind !== "account" ? n.on || [] :
    n !== w.node && kind(n.id) !== "key" ? n.id : []).filter(id => id !== besides)).reverse()

  function via(ways:[Way,string?][]) {
    const routes = ways.map(([w,besides]) => between(w,besides).filter(id => id !== w.node.id)), all = unique(routes.flat())
    const shared = all.filter(id => routes.every(l => l.includes(id))), rest = all.filter(id => !shared.includes(id))
    return [...shared.map(name),...!rest.length ? [] : rest.length <= 3 ? [or(rest.map(name))] : ["others for each place"]].join(", ")
  }

  // How long a way takes, and how often a rule lets it be used again.
  function pace(w:Way) {
    const total = [w.seconds >= unread ? path(w).flatMap(({node:n}) => n.kind === "call" && time(n.call!,n.on,[n.per,n.item]) || []).find(t => !t.known && !t.again)!.told : w.seconds ? duration(w.seconds) : "",w.blocks ? blocks(w.blocks) : ""].filter(Boolean)
    const again = unique(path(w).flatMap(({node:n}) => n.kind === "call" && time(n.call!,n.on,[n.per,n.item]) || []).filter(t => t.again && (t.least || !t.known)).map(t => {
      const what = /^an? \w+(?: \w+){0,2}$/.exec(t.for.split(",")[0])?.[0]
      return (what ? what+" " : "")+(t.known ? "once every "+t.told.replace(/^1 (?=\D)/,"") : "after "+t.told)
    }))
    return {after:total.length ? "after "+and(total) : "",again:again.join(", ")}
  }
  const when = (w:Way) => { const {after,again} = pace(w); return after || again ? [after || (/^(?:once|after)/.test(again) ? "" : "at once"),again].filter(Boolean).join(", ") : "at once" }
  const ending = (w:Way,deed = "") => { const {after,again} = pace(w); return (deed.includes(",") && !again ? "," : "")+(after ? " "+after+(again ? ", "+again : "") : again ? ", "+again : " at once") }

  const steps = (w:Way):Step[] => path(w).reverse().flatMap(({node:n}):Step[] => {
    if (n.kind === "account" || n.kind === "open") return n === w.node ? [{text:who(w),...n.kind === "account" && {who:n.id},notes:[]}] : []
    const place = {on:n.on,name:name(n.on),...n.per && {per:n.per}}
    if (n.kind === "right") return [{text:rights.get(n.id)!.title,id:address(n.id),...place,at:rights.get(n.id)!.asked,notes:[]}]
    const c = n.call!, t = time(c,n.on,[n.per,n.item])
    return [{text:c.title ?? c.effect ?? c.with!,id:address(c.id),...place,at:c.at,...c.with && {call:c.with},
      notes:[c.needs,"only" in c ? c.only : undefined,t && t.d.title+" is "+t.told+". It holds for "+t.for+"."].filter(x => x !== undefined)}]
  })

  // Everybody who can cause one of these calls, each by the easiest way.
  type Part = {way:Way, ways:Way[], causes:Cause[]}
  const speed = (a:Way,b:Way) => a.seconds-b.seconds || a.blocks-b.blocks
  function decide(causes:Cause[]):Part[] {
    const by = new Map<string,{way:Way,cause:Cause}[]>()
    // Whoever acts only for itself elsewhere still moves this value.
    for (const cause of causes) for (const way of ends(cause.node,true)) push(by,!cause.free && way.node.id === "self" ? "anybody" : way.node.id,{way,cause})
    const parts = [...by.values()].flatMap(all => {
      // Whoever can act already needs no second row for letting itself in.
      const own = all.filter(x => !x.way.first), use = own.length ? own : all, free = use.filter(x => x.cause.free)
      const kept = use.filter(x => x.cause.free || !free.some(f => speed(f.way,x.way) <= 0)).sort((a,b) => speed(a.way,b.way))
      // Two calls that do the same are one row with two ways.
      const told = new Map<string,Part>()
      return [...Map.groupBy(kept,x => row(String(x.way.seconds),String(x.way.blocks),x.cause.free ? "" : x.cause.node.on)).values()].flatMap(same => {
        const fresh = same.filter(x => !told.has(x.cause.text) || same.some(y => y !== x && told.get(x.cause.text)?.ways.includes(y.way)))
        if (!fresh.length) { told.get(same[0].cause.text)!.ways.push(same[0].way); return [] }
        const part:Part = {way:fresh[0].way,ways:[fresh[0].way],causes:[]}
        for (const {cause} of fresh[0].cause.free ? fresh : fresh.slice(0,1)) if (!told.has(cause.text)) { told.set(cause.text,part); part.causes.push(cause) }
        return [part]
      })
    })
    const rank = ({way,causes}:Part) => way.first ? 3 : !open(way.node.id) ? 1 : causes[0].free && way.node.id === "anybody" ? 0 : 2
    return parts.sort((a,b) => rank(a)-rank(b) || speed(a.way,b.way) || a.way.hops-b.way.hops)
  }

  function source(d:Right,s:Spot):{d:Right,s:Spot} {
    const to = d.same_as?.right && !d.given ? pointer(s.on,d.same_as.at,s.per) : undefined, next = to ? spots(d.same_as!.right!,to,[s.per]) : []
    return next.length === 1 ? source(rights.get(pick(d.same_as!.right!)[0])!,next[0]) : {d,s}
  }
  const lets = "Lets others in.", takes = "Takes it away."
  const use = (d:Right) => phrase(d.allows) ?? "act as "+lower(d.title)
  const fits = (a:string,b:string) => a === b || (!a.includes("(") || !b.includes("(")) && a.split("(")[0] === b.split("(")[0]
  // A setter allows any value. An act of another contract that holds the
  // right writes only what its own code lets it write.
  function causes(d:Definition,s:Spot):Cause[] {
    if ("by" in d) return [{text:d.effect ?? d.title,brief:lower(d.title),free:true,node:run(d,s.on,s.per)}]
    if ("asked" in d) {
      const {d:home,s:at} = source(d,s), change = (c:Change,text:string) => ({text,free:true,node:run({...c,id:home.id},at.on,at.per)})
      return [{text:d.allows,brief:use(d),free:true,node:node("right",d.id,s.on,s.per)},
        ...home.decider ? [] : [...(home.given ?? []).map(g => change(g,lets)),...(home.taken ?? []).filter(t => t.by.some(k => k !== "self")).map(t => change(t,takes))]]
    }
    const bound = (writers.get(d.id) ?? []).flatMap(([a,w]) => contract(a.id) === contract(d.id) || s.per && (pick(w.setting)[1] ?? s.per) !== s.per ? [] :
      (instances.get(contract(a.id)) ?? []).filter(on => chain(on) === chain(s.on) && d.set.some(f => fits(w.with,f.with) &&
        f.by.some(k => !open(k) && members(k,s.on,[s.per]).includes(on)))).map(on => ({text:w.effect,brief:phrase(w.effect) ? undefined : lower(a.title),free:false,node:run(a,on,s.per,s.on),to:w.to})))
    return [...d.set.map(f => ({text:f.effect,free:true,node:run({...f,id:d.id},s.on,s.per),to:f.to})),...bound]
  }

  // -- The questions ---------------------------------------------------
  const context = {reading:"readings/"+r.id,kind:r.kind,omissions:r.omissions ?? []}
  const columns = (labels:Partial<Record<keyof Row,string>>,rows:Row[]) =>
    (Object.entries(labels) as [keyof Row,string][]).filter(([k]) => k !== "where" && k !== "through" || rows.some(x => x[k]))
  function definition(subject:string) {
    requireThat(subject.includes("/authority/"),"Use the full authority address for "+subject)
    const id = subject.replace("/authority/","/"), d = settings.get(id) ?? rights.get(id) ?? acts.get(id)
    requireThat(d,"Choose a setting, a right or an act for "+subject)
    return d
  }
  function places(d:Definition,opts:Selection):Spot[] {
    const dim = "per" in d ? d.per : undefined, all = (instances.get(contract(d.id)) ?? []).filter(on => !opts.on || on === opts.on)
    if (opts.per !== undefined) checkIndex(dim,opts.per,address(d.id),r.networks)
    requireThat(!opts.on || all.length,"Choose a matching deployment for "+address(d.id))
    return all.flatMap(on => opts.per ? [{on,per:opts.per}] : dim && items.has(row(d.id,on)) ? [...items.get(row(d.id,on))!].map(per => ({on,per})) : [{on}])
  }
  // Name a part of the places only when it is not all of them.
  const placed = (s:Spot,wide:boolean) =>
    [wide ? name(s.on) : "",s.per === undefined ? "" : item(s.per)].filter(Boolean).join(" for ")
  const spread = (all:Spot[]) => unique(all.map(s => s.on)).length > 1
  function covers(part:Spot[],all:Spot[]) {
    if (part.length === all.length) return ""
    // One name is enough for a contract with all its entries.
    const wide = spread(all), taken = new Set(part.map(s => row(s.on,s.per))), whole = (on:string) => wide && all.every(s => s.on !== on || taken.has(row(s.on,s.per)))
    return part.length+" of "+all.length+": "+some(unique(part.map(s => whole(s.on) ? name(s.on) : placed(s,wide))))
  }
  function kinds(d:Definition,all:Spot[]):[string,string] {
    const wide = unique(all.map(s => s.on)).length > 1, dim = "per" in d ? d.per : undefined
    return dim && !wide && /^[a-z ]+$/.test(dim) ? ["for",dim+"s"] : dim ? ["in","cases"] : ["at","contracts"]
  }
  const list = (ids:string[]) => unique(ids).map(full).sort()

  const shutter = (n:Node) => (n.call!.title ?? n.call!.effect ?? n.call!.with)!.replace(/\.$/,"")+" at "+name(n.on)+". "+n.shut!.why+"."
  // What is not known, once and with its number.
  function limits(starts:Node[],besides?:string) {
    const visited = new Set(starts.flatMap(n => [...reach(n).values()].filter(w => !w.first).map(w => w.node))), gaps = [...visited].flatMap(n => n.gaps)
    const of = (kind:Gap["kind"]) => unique(gaps.filter(g => g.kind === kind).map(g => g.id)), lines:string[] = [], folds:Fold[] = []
    const personal = (id:string) => !!rights.get(id)!.given?.some(g => g.by.includes("self"))
    const strangers = of("contract"), unlisted = of("list").filter(id => !personal(id)), untyped = of("account"), groups = of("modules"), lost = of("place")
    if (strangers.length) {
      lines.push("What "+plural(strangers.length,"contract")+" could do here is unknown, because nobody has described "+(strangers.length === 1 ? "it." : "them."))
      folds.push({title:capital(plural(strangers.length,"contract"))+" that nobody has described",items:list(strangers)})
    }
    if (unlisted.length) lines.push("Nobody has read the full list for "+some(unlisted.map(id => "“"+rights.get(id)!.title+"”"))+".")
    if (untyped.length) lines.push("Nobody has read what "+some(untyped.map(name))+(untyped.length === 1 ? " is." : " are."))
    if (groups.length) lines.push("Nobody asked which modules can act for "+some(groups.map(id => the(name(id))))+".")
    for (const id of of("outside").slice(0,3)) lines.push("“"+rights.get(id)!.title+"” is decided outside. "+rights.get(id)!.outside)
    // Somebody unknown who could first let itself in, or somebody else.
    if (!lines.length && starts.some(n => [...reach(n).values()].some(w => w.first && w.node.gaps.length))) lines.push("Who could let others in is not fully known.")
    if (lost.length) lines.push("The reading does not show which contract belongs to "+some(lost.map(id => "“"+(rights.get(id) ?? acts.get(id))!.title+"”"))+".")
    const shut = [...visited].filter(n => n.shut && !n.shut.setup && n.shut.by !== besides)
    if (shut.length) folds.push({title:"Closed at this block",items:unique(shut.map(shutter))})
    return {lines,folds,shut}
  }
  const keys = (id:string,seen:string[] = []):string[] => kind(id) === "key" ? [id] : seen.includes(id) ? [] :
    unique((r.accounts[id]?.owners ?? []).flatMap(o => keys(o,[...seen,id])))
  const guards = (ids:string[]) => unique(ids).filter(id => r.accounts[id]?.guard).map(id =>
    name(r.accounts[id].guard!)+" is the guard of "+the(name(id))+" and can refuse its calls. Nobody has recorded what it lets through.")
  // The same person can stand behind several rows.
  function shared(accounts:string[]) {
    const ids = unique(accounts), behind = new Map<string,string[]>(), inner = ids.flatMap(id => ids.filter(o => r.accounts[id]?.owners?.includes(o) && kind(o) === "safe").map(o => [o,id]))
    const through = new Set(inner.flatMap(([o]) => keys(o)))
    for (const id of ids) for (const k of keys(id)) if (!inner.some(([o,by]) => by === id && keys(o).includes(k) && !r.accounts[id].owners!.includes(k))) push(behind,k,id)
    const same = Map.groupBy([...behind].filter(([k,by]) => by.length > 1 && (!through.has(k) || by.length > 1)),([k,by]) => row(String(by.includes(k)),...by.filter(id => id !== k)))
    return [...inner.map(([o,id]) => capital(the(name(o)))+" is itself one of the signers of "+the(name(id))+"."),
      ...[...same.values()].map(all => {
        const [k,by] = all[0], groups = and(by.filter(id => id !== k).map(id => the(name(id)))), alone = by.includes(k)
        return (all.length > 2 ? capital(count(all.length))+" keys" : capital(and(all.map(([k]) => the(full(k))))))+
          (alone ? all.length > 1 ? " act alone and also sign for " : " acts alone and also signs for " : all.length > 1 ? " sign for " : " signs for ")+groups+"."
      })]
  }
  const accounts = (ways:Way[]) => ways.flatMap(w => w.node.kind === "account" ? w.node.id : [])
  const answer = (question:string,subject:string,title:string,rest:Omit<Answer,"question"|"subject"|"title"|"reading"|"kind"|"omissions">):Answer =>
    ({question,subject,title,...context,...rest})

  type Told = {part:Part, at:{spot:Spot,part:Part}[]}
  function whoCan(subject:string,opts:Selection = {}):Answer {
    const d = definition(subject), all = places(d,opts), merged = new Map<string,Told>(), starts:Node[] = [], right = "asked" in d
    for (const spot of all) {
      const why = causes(d,spot)
      starts.push(...why.map(c => c.node))
      for (const part of decide(why)) if (!right || !part.way.first) {
        const w = part.way, k = row(who(w),label(w.node.id) ? "" : brief(w.node.id),quorum(w.node),when(w),String(!!w.first),...(right || !part.causes[0].free ? part.causes : part.causes.slice(0,1)).map(c => c.text))
        const same = merged.get(k)
        if (same) same.at.push({spot,part})
        else merged.set(k,{part,at:[{spot,part}]})
      }
    }
    const order = ({part}:Told) => part.way.first ? 3 : right ? [lets,takes].indexOf(part.causes[0].text)+1 : 0
    const told = [...merged.values()].sort((a,b) => order(a)-order(b)), main_ = told.filter(x => !x.part.way.first)
    // What holds at every place. Several places can have several amounts.
    const deeds = ({part,at}:Told) => part.causes.flatMap(c => {
      const all = at.flatMap(x => x.part.causes.find(y => y.text === c.text)?.node ?? [])
      return all.length === at.length ? [{...c,text:fill(c.text,all)}] : []
    })
    // Everybody may try a call that is open to anybody. Its condition decides, so it cannot stay folded.
    const grant = (w:Way) => path(w).find((x,i,all) => i && x.first > all[i-1].first)?.node.call
    const terms = (x:Told) => x.part.way.node.id !== "anybody" ? [] : unique([grant(x.part.way)?.needs ?? [],...x.part.causes.map(c => c.free && c.node.call?.needs || [])].flat())
    const rows = told.map((x):Row => {
      const {part:{way},at} = x
      return {who:who(way),...way.node.kind === "account" && {account:way.node.id},
        what:way.first ? ["the same, once it has let itself in",grant(way)?.effect ?? [],terms(x).map(t => "only if this holds. "+t)].flat() : [...unique(deeds(x).map(c => say(c.text))),...terms(x).map(t => "only if this holds. "+t)],
        where:covers(at.map(x => x.spot),all),people:quorum(way.node),when:when(way),
        through:via(at.flatMap(x => x.part.ways.map((w):[Way,string] => [w,x.spot.on]))),...way.first && {first:true},steps:steps(way)}
    })
    const {lines,folds,shut} = limits(starts,"set" in d && d.kind === "stop" ? d.id : undefined), holders = right ? unique(all.flatMap(s => members(d.id,s.on,[s.per]))) : []
    const bound = holders.filter(id => r.contracts[id] && !carriers.has(r.contracts[id]) && main_.length), [link,noun] = kinds(d,all)
    const only = !lines.length && !shut.length && !bound.length && told.length > 0 && told.every(x => x.part.way.node.id === told[0].part.way.node.id) && !open(told[0].part.way.node.id)
    // Who, what, how far, how fast. A free hand needs no list of what it leaves alone.
    function deed(x:Told) {
      const {part:{way},at} = x, one = singular(way), where = at.length < all.length ? ", "+link+" "+at.length+" of "+all.length+" "+noun : ""
      const all_ = deeds(x).map(c => c.brief ?? phrase(c.free ? c.text.split(",")[0] : c.text) ?? "change it")
      // Whoever uses a right can often also hand it on.
      const [first,also] = right && all_[0] !== phrase(lets) ? [all_.slice(0,1),all_.slice(1)] : [all_,[]], main = or(unique(first))+(terms(x).length ? ", if a condition holds" : "")
      if (way.first) return (main_.length ? "do the same"+(terms(x).length ? ", if a condition holds" : "") : main)+", but first "+(one ? "has to let itself in" : "have to let themselves in")+where
      return main+ending(way,main)+where+(also.length ? ". "+(one ? "It" : "They")+" can also "+or(unique(also)) : "")
    }
    const same = [...Map.groupBy(told.filter((x,i) => !x.part.way.first || told.slice(0,i).filter(y => y.part.way.first).length < 3),deed)]
    const tell = same.slice(0,5).map(([text,by],i) => {
      const alone = (x:[string,Told[]] | undefined) => x?.[1].length === 1 ? x[1][0].part.way.node.id : undefined
      return i && alone(same[i]) && alone(same[i]) === alone(same[i-1]) ? (singular(by[0].part.way) ? "It" : "They")+" can also "+text :
        (only && !i ? "Only " : "")+or(by.map(({part:{way}},k) => k && way.node.kind === "open" ? lower(speaker(way)) : speaker(way)))+" can "+text
    })
    // A switch leaves half of its setters idle. They act once somebody has thrown it.
    const idle_ = "set" in d && d.kind === "stop" && all.length === 1 && main_.length ? causes(d,all[0]).flatMap(({node:n,...c}) => n.shut?.by !== d.id ? [] :
      [{...c,node:run({...n.call!,while:n.call!.while!.filter(s => pick(condition.exec(s)![2])[0] !== d.id)},n.on,n.per,n.item)}]) : []
    const later = [...Map.groupBy(decide(idle_).filter(x => !x.way.first),({way,causes:[c]}) => {
      const text = phrase(fill(c.free ? c.text.split(",")[0] : c.text,[c.node])) ?? "change it"
      return text+ending(way,text)
    })].slice(0,2).map(([text,by]) => "Once this has changed, "+or(by.map(x => speaker(x.way)))+" can "+text)
    const v = "set" in d && all.length === 1 ? found(d.id,all[0].on,[all[0].per])[0] : undefined
    // Somebody can hold a right that opens nothing at the moment.
    const rests = right ? all.map(spot => idle({d,spot})) : [], resting = rests.length && rests.every(Boolean) ? unique(rests as string[]) : []
    const none = (text:string) => right && holders.length > 0 && !told.some(x => x.part.causes.some(c => c.text === text)) && (text === d.allows || all.every(s => source(d,s).d.given))
    // A gap on the way leaves the question open. Only a full list allows a no.
    const vague = (text:string) => all.some(s => causes(d,s).some(c => c.text === text && [...reach(c.node).values()].some(w => !w.first && w.node.gaps.length)))
    const [unable,unsure] = [false,true].map(x => [lets,takes].filter(t => none(t) && vague(t) === x).map(t => phrase(t)!))
    return answer("who",subject,d.title+(all.length > 1 ? ", "+all.length+" "+noun : ""),{...v !== undefined && {now:amount(measured(d as Setting,all[0].per),v,name)},
      short:!all.length ? "The reading holds no deployment of this." : (d as Right).decider ? "The decision lies with "+(d as Right).decider!.who+", by "+(d as Right).decider!.people+"." : sentences(none((d as Right).allows) ? "Only "+some(holders.map(name))+" can use it, "+(holders.length > 1 ? "each " : "")+"by the rules of its own code" : "",
        ...tell,same.length > 5 ? "The table has more" : "",...later,unable.length ? "Nobody can "+or(unable) : "",unsure.length ? "Nobody is known who can "+or(unsure) : "",
        told.length || holders.length ? "" : "set" in d && !d.set.length ? "The code lists no way to change it" : lines.length ? "Nobody who can do it is known" : right ? "Nobody holds it, and nobody can let others in" : "Nobody can do it now"),
      columns:columns({who:"Who decides",what:"What they can do",where:"Where",people:"How many people",when:"How fast",through:"Through"},rows),rows,
      ...lines.length && {unknown:lines},...all.length > 1 && {places:all.map((s):Place => {
        const [v] = "set" in d ? found(d.id,s.on,[s.per]) : []
        return {name:placed(s,spread(all)),...s,...v !== undefined && {now:amount(measured(d as Setting,s.per),v,name)}}
      }).sort((a,b) => a.name.localeCompare(b.name))},lines:[...lines,...bound.length ? [capital(some(bound.length > 3 ? [plural(bound.length,"more contract")] : bound.map(name)))+(bound.length > 1 ? " also hold it and use" : " also holds it and uses")+" it only by "+(bound.length > 1 ? "their" : "its")+" own code."] : [],
        ...resting.length ? ["It opens nothing at this block. "+resting.map(why => why+".").join(" ")] : [],
        ...all.length === 1 ? shut.slice(0,2).map(n => "Closed now: "+shutter(n)) : [],...guards(accounts(told.map(x => x.part.way))),...shared(accounts(told.map(x => x.part.way)))],
      folds:[...(d as Right).decider && (d as Right).given?.length ? [{title:"How it is decided",items:(d as Right).given!.map(g => sentences(g.effect ?? g.with,g.needs ?? ""))}] : [],...holders.length ? [{title:"Held by "+plural(holders.length,"account"),items:list(holders)}] : [],...holding(d,all),...folds]})
  }
  // Which contracts hold the right, and whether their code can use it for this.
  function holding(d:Definition,all:Spot[]):Fold[] {
    if (!("set" in d)) return []
    const able = new Map<string,string>(), rest = new Set<string>()
    for (const s of all) {
      const bound = causes(d,s).filter(c => !c.free).map(c => c.node)
      for (const f of d.set) for (const k of f.by) if (!open(k)) for (const id of members(k,s.on,[s.per])) if (r.contracts[id]) {
        const by = bound.find(n => n.on === id)?.call?.title ?? carriers.get(r.contracts[id])?.find(a => commanders(a,id).length)?.title
        if (by) able.set(id,by)
        else rest.add(id)
      }
    }
    return [...able.size ? [{title:capital(plural(able.size,"contract"))+" with a function that does it",items:[...able].map(([id,by]) => name(id)+" ("+brief(id)+"). "+by+".").sort()}] : [],
      ...rest.size ? [{title:capital(plural(rest.size,"contract"))+" with the right and no function for it",items:list([...rest])}] : []]
  }

  // Every right at every place, with everybody who can use it.
    let all:Seat[] | undefined
  const seats = () => all ??= [...rights.values()].flatMap(d => places(d,{}).map(spot => ({d,spot,start:node("right",d.id,spot.on,spot.per)})))
  // The functions that ask for one index of a right say more than the right.
  const indexed = new Map<string,string[]>()
  for (const d of [...rights.values(),...settings.values(),...acts.values()]) for (const c of calls(d)) for (const k of c.by) {
    const [id,fixed] = pick(k)
    if (fixed) push(indexed,row(id,fixed),"asked" in d ? (d.given?.includes(c as Change) ? "Lets in " : "Removes ")+"the "+lower(d.title)+"." : c.effect ?? ("title" in c ? c.title : c.with))
  }
  const purposes = ({d,spot}:Seat):string[] => indexed.get(row(d.id,spot.per))?.map(say) ??
    (d.per && !spot.per ? uses.get(d.id)?.map(x => lower(x.a.title)) : undefined) ?? [use(d)]

  type Power = Seat & {way:Way}
  let powers:Map<string,Power[]> | undefined
  function can_(id:string) {
    if (!powers) {
      powers = new Map()
      for (const seat of seats()) for (const way of reach(seat.start).values()) if (!way.first && (way.node.kind === "account" || way.node.kind === "open")) push(powers,way.node.id,{...seat,way})
    }
    const mine = powers.get(id) ?? []
    // A delegated right repeats the right it points to. Tell it where it is asked.
    const source = new Set(mine.flatMap(({d,spot}) => d.same_as?.right ? spots(d.same_as.right,pointer(spot.on,d.same_as.at,spot.per) ?? spot.on,[spot.per]).map(s => row(pick(d.same_as!.right!)[0],s.on,s.per)) : []))
    return mine.filter(({d,spot}) => !source.has(row(d.id,spot.on,spot.per)))
  }
  // Everybody who decides something, or something in one dossier. Those who act alone and at once come first.
  function deciders(dossier?:string):Decider[] {
    can_("anybody")
    const merged = new Map<string,Decider>()
    for (const id of powers!.keys()) {
      const all = can_(id).filter(p => !idle(p) && (!dossier || p.d.id.startsWith(dossier+"/")))
      if (!all.length || kind(id) === "contract") continue
      const {way} = all[0], quick = all.filter(p => !p.way.seconds && !p.way.blocks).length, people = quorum(way.node), called = who(way)
      // The same people can hold the same address on several networks.
      const same = merged.get(row(called,people)) ?? {name:called,people,quick:0,slow:0,alone:/^(one|1 of \d+)$/.test(people),accounts:[]}
      same.quick += quick
      same.slow += all.length-quick
      if (way.node.kind === "account") same.accounts.push(id)
      else if (rights.has(id)) same.right = address(id)
      merged.set(row(called,people),same)
    }
    return [...merged.values()].sort((a,b) => +(b.alone && b.quick > 0)-+(a.alone && a.quick > 0) || b.quick-a.quick || b.slow-a.slow || a.name.localeCompare(b.name))
  }
  const uses = Map.groupBy([...acts.values()].flatMap(a => a.by.map(k => ({id:pick(k)[0],a}))),x => x.id)
  // Every function that a right opens. It can act, or change a setting or another right. A record only follows from an act.
  const opened = Map.groupBy([...rights.values(),...settings.values(),...acts.values()].flatMap(d => "kind" in d && d.kind === "record" ? [] :
    calls(d).flatMap(c => c.by.map(k => ({id:pick(k)[0],home:contract(d.id),c:{...c,id:d.id} as Call})))),x => x.id)
  const forwards = (d:Right) => !!uses.get(d.id)?.some(x => x.a.carries)
  // A right without any call that still works, such as the orders of a controller that its wallet has left.
  const idle = ({d,spot}:Omit<Seat,"start">) => {
    const all = (opened.get(d.id) ?? []).map(({c,home}) => home === contract(d.id) ? closed(c,spot.on,[spot.per])?.why : undefined)
    return all.length && all.every(why => why) ? all[0] : undefined
  }
  // The functions that a right opens where it stands. One elsewhere is out of sight, so no switch here ends the right.
  const behind = ({d}:Seat) => { const all = opened.get(d.id) ?? []; return all.every(x => x.home === contract(d.id)) ? all : [] }

  // The switches that close a call. A level or the largest number throws one too.
  const halting = (c:Call,on:string,about:(string | undefined)[]) => (c.while ?? []).flatMap((s):Switch[] => {
    const [,not,a,from] = condition.exec(s)!, d = settings.get(pick(a)[0])
    return d && (from ? level(from) : d.kind === "stop") ? spots(a,on,about).map(spot => ({d,spot,not:!!not,from,key:row(d.id,spot.on,spot.per,from)})) : []
  })
  // Rights with the same first sentence serve the same purpose.
  function grouped(list:Power[],people?:string) {
    const groups = Map.groupBy(list.flatMap(p => purposes(p).map(text => ({p,text}))),x => row(x.text,when(x.p.way)))
    const commands = (list:{p:Power}[]) => list.filter(({p}) => held.has(p.spot.on)).length
    return [...groups.values()].sort((a,b) => speed(a[0].p.way,b[0].p.way) || +a.every(x => forwards(x.p.d))-+b.every(x => forwards(x.p.d)) || commands(b)-commands(a) || b.length-a.length).map((same):Row & {list:Power[]} =>
      ({who:who(same[0].p.way),what:[same[0].text],where:some(unique(same.map(({p}) => name(p.spot.on))),4),people:people ?? quorum(same[0].p.way.node),
        when:when(same[0].p.way),through:via(same.map(({p}) => [p.way,p.spot.on])),steps:steps(same[0].p.way),list:same.map(x => x.p)}))
  }
  function subject(id:string) {
    if (id.includes("/authority/")) {
      const d = rights.get(id.replace("/authority/","/"))
      requireThat(d?.decider,"Choose an account, or a right that names its decider, for "+id)
      return {id:d.id,called:d.decider.who,signs:d.decider.who,d:undefined}
    }
    check("account",id,"Account")
    const d = r.accounts[id], called = label(id) ?? name(id)
    return {id,called,signs:d?.kind === "safe" ? some_(d.needs!,d.owners!.length)+the(called) : the(called),d}
  }
  function what(asked:string,opts:Selection = {}):Answer {
    const {id,called,signs,d} = subject(asked), fits = ({spot}:Power) => (!opts.on || spot.on === opts.on) && (!opts.per || spot.per === opts.per)
    const own = can_(id).filter(fits), rows = grouped(own.filter(p => !idle(p))), dead = own.filter(idle)
    // A key acts through every group that it signs for.
    const groups = d?.kind === "key" ? Object.keys(r.accounts).filter(g => r.accounts[g].owners?.includes(id) && can_(g).some(fits)) : []
    const joint = groups.map((g):Row => {
      const {needs,owners} = r.accounts[g], list = grouped(can_(g).filter(fits))
      return {who:name(g),account:g,what:[(needs === 1 ? "act alone for " : "sign for ")+the(name(g))+", which can "+list[0].what[0]+(list.length > 1 ? " and "+plural(list.length-1,"more thing") : "")],
        where:"",people:needs+" of "+owners!.length,when:list[0].when,through:"",steps:[]}
    })
    const lead = rows[0] ?? joint[0], others = Object.keys(r.networks).filter(n => n !== chain(id) && can_(n+":"+id.split(":")[1]).length)
    const shown = [...rows.map(({list,...x}) => x),...joint], extra = shown.splice(24)
    const alone = joint.find(x => x.people.startsWith("1 ")), they = !d || d.kind === "safe" ? "they" : "it"
    const told = rows.slice(0,rows.length === 2 && rows[0].when === rows[1].when && !/,/.test(rows[0].what[0]+rows[1].what[0]) ? 2 : 1).map(x => x.what[0]), main = and(told)
    const rest = [...Map.groupBy(rows,x => x.when)].map(([when,same],i) => [i ? same.length : same.length-told.length,when] as const).filter(([n]) => n)
      .map(([n,when],i) => (i ? count(n) : plural(n,"more thing"))+" "+when)
    // A contract acts only as its code says. The right alone promises more than it does.
    const bound = !!r.contracts[id] && !carriers.has(r.contracts[id]) && rows.length > 0, strange = kind(id) === "contract" && !r.contracts[id] && rows.length > 0
    return answer("what",asked,called,{
      short:bound ? sentences(capital(the(called))+" holds the right to "+main,rows.length > told.length ? "It holds "+plural(rows.length-told.length,"more right") : "",
        "It can use "+(rows.length > 1 ? "them" : "it")+" only as its own code allows") : !lead ? dead.length ? sentences(capital(the(called))+" can do nothing at this block",...unique(dead.map(p => idle(p)!)).slice(0,2),
        "Once this has changed, "+signs+" can "+or(unique(grouped(dead).slice(0,2).map(x => x.what[0])))+ending(dead[0].way)) :
        "The reading shows nothing that "+the(called)+" can do." : sentences(...rows.length ? [signs+" can "+main+ending(rows[0].list[0].way,told.length < 2 ? main : ""),rest.length ? capital(they)+" can do "+and(rest) : ""] : [signs+" can "+(alone ?? joint[0]).what[0]]),
      columns:columns({what:bound ? "What the right allows" : "What it can do",where:"Where",people:"How many people",when:"How fast",through:"Through"},shown),rows:shown,
      lines:[...others.length ? ["The same address also holds rights on "+and(others.map(n => n.split("-").map(capital).join(" ")))+"."] : [],...r.accounts[id] || r.contracts[id] || d === undefined && asked.includes("/authority/") ? [] : ["Nobody has read what this account is."],
        ...strange ? ["Nobody has described this contract. What its code does with the right is unknown."] : []],
      folds:[...extra.length ? [{title:capital(plural(extra.length,"more purpose")),items:extra.map(x => x.what[0]+" at "+x.where+", "+x.when)}] : [],
        ...dead.length ? [{title:"Rights that do not work at this block",items:unique(dead.map(p => p.d.title+" at "+name(p.spot.on)+". "+idle(p)+"."))}] : []]})
  }

  // Who can end this, how fast, and what stays open after that.
  // Everybody who can take something away from an account, and what stays open then.
  function removers(id:string,opts:Selection = {}) {
    const before = can_(id).filter(p => (!opts.on || p.spot.on === opts.on) && !idle(p))
    const mine = new Set([id,...[...nodes.values()].filter(n => n.kind === "account" && kind(n.id) === "contract" && ends(n).some(w => w.node.id === id)).map(n => n.id)])
    const found = new Map<string,{way:Way,cut:Set<Holding>,off:Set<string>}>()
    const entry = (way:Way) => {
      const k = row(way.node.id,String(way.seconds),String(way.blocks))
      if (!found.has(k)) found.set(k,{way,cut:new Set(),off:new Set()})
      return found.get(k)!
    }
    for (const h of [...mine].flatMap(x => held.get(x) ?? [])) for (const t of rights.get(h.right)!.taken ?? []) for (const way of ends(run({...t,id:h.right},h.on,h.per)))
      if (way.node.id !== id && way.node.id !== "self") entry(way).cut.add(h)
    // A halt stops as well as a removal, unless this account can lift it.
    const switches = new Map(before.flatMap(p => [...behind(p).flatMap(({c}) => halting(c,p.spot.on,[p.spot.per])),
      ...path(p.way).flatMap(({node:n}) => n.kind === "call" ? halting(n.call!,n.on,[n.per,n.item]) : [])]).map(s => [s.key,s]))
    for (const s of switches.values()) {
      const all = causes(s.d,s.spot), who = (closes:boolean) => decide(all.filter(c => c.to === undefined || reaches(c.to,s.from) === (s.not === closes))).map(x => x.way).filter(w => !w.first)
      // Whoever would lift it through a call that stands still as well cannot.
      const lifts = (w:Way) => ["anybody",id].includes(w.node.id) && !path(w).some(({node:n}) => n.kind === "call" && halting(n.call!,n.on,[n.per,n.item]).some(x => x.key === s.key))
      if (!who(false).some(lifts)) for (const way of who(true)) if (way.node.id !== id && way.node.id !== "self") entry(way).off.add(s.key)
    }
    // Ask again as if these holdings were gone and these switches thrown.
    const left = (cut:Set<Holding>,off = new Set<string>()) => before.filter(p => {
      const rests = (c:Call,on:string,about:(string | undefined)[]) => halting(c,on,about).some(s => off.has(s.key)), all = behind(p)
      if (all.length && all.every(({c}) => closed(c,p.spot.on,[p.spot.per]) || rests(c,p.spot.on,[p.spot.per]))) return false
      const queue = [p.start], seen = new Set(queue)
      for (const n of queue) for (const e of n.next ??= expand(n)) if (!e.first && !seen.has(e.to) && !(e.holding && cut.has(e.holding)) &&
        !(e.to.kind === "call" && rests(e.to.call!,e.to.on,[e.to.per,e.to.item]))) { seen.add(e.to); queue.push(e.to) }
      return queue.some(n => n.id === id)
    })
    return {before,mine,left,switches,found:[...found.values()].map(x => ({...x,open:left(x.cut,x.off)})).filter(x => x.open.length < before.length)
      .sort((a,b) => speed(a.way,b.way) || a.open.length-b.open.length || who(a.way).localeCompare(who(b.way)))}
  }
  // Whoever can only take something away needs nobody to watch them.
  const calls_ = (list?:Change[] | Setter[]) => (list ?? []).flatMap(c => c.by.map(k => pick(k)[0]))
  const does = new Set([...[...rights.values()].flatMap(d => calls_(d.given)),...[...settings.values()].flatMap(d => calls_(d.set)),...uses.keys()])
  const watches = new Set([...rights.values()].flatMap(d => calls_(d.taken)).filter(id => !does.has(id)))
  // For each power of an account, everybody who can end it alone and at once.
  function stops(id:string) {
    const {before,found} = removers(id), by = new Map(before.map((p):[string,{at:string,watch:boolean,by:Map<string,Way>}] =>
      [row(p.d.id,p.spot.on,p.spot.per),{at:p.spot.on,watch:watches.has(p.d.id),by:new Map()}]))
    for (const {way,open} of found) if (!way.seconds && !way.blocks) for (const p of before) if (!open.includes(p))
      by.get(row(p.d.id,p.spot.on,p.spot.per))!.by.set(way.node.id,way)
    return by
  }
  // Whether a way of this account leads through one of these contracts or accounts.
  const crosses = (id:string,marks:Set<string>) => can_(id).some(p => path(p.way).some(w => marks.has(w.node.on) || marks.has(w.node.id)))

  function stop(asked:string,opts:Selection = {}):Answer {
    const {id,called,d} = subject(asked), {before,mine,left,found,switches} = removers(id,opts)
    const tell = (list:Power[]) => grouped(list).map(x => x.what[0]+" ("+x.where+")")
    // The fewest who together close all that can be closed at once.
    const quick = found.filter(x => !x.way.seconds && !x.way.blocks), team:typeof quick = []
    let rest = before
    for (;;) {
      const next = quick.filter(x => !team.includes(x)).map(x => ({x,open:left(new Set([...team,x].flatMap(t => [...t.cut])),new Set([...team,x].flatMap(t => [...t.off])))})).sort((a,b) => a.open.length-b.open.length)[0]
      if (!next || next.open.length >= rest.length) break
      team.push(next.x)
      rest = next.open
    }
    const slow = !rest.length ? undefined : found.filter(x => x.way.seconds || x.way.blocks).find(x => x.open.every(p => !rest.includes(p)))
    // Only those who are needed. The others can take a part away and change nothing.
    const kept = slow ? [...team,slow] : team, others = found.filter(x => !kept.includes(x))
    // A few deeds are told in words. Of many, the places are enough.
    const lost = (open:Power[]) => before.filter(p => !open.includes(p)), long = kept.some(x => x.open.length && grouped(lost(x.open)).length > 3)
    const taken = (list:Power[]) => long ? [some(unique(list.map(p => name(p.spot.on))),6)] : tell(list)
    const rows = kept.map(({way,open}):Row => ({who:who(way),...way.node.kind === "account" && {account:way.node.id},what:open.length ? taken(lost(open)) : ["everything"],
      where:"",people:quorum(way.node),when:when(way),through:via([[way]]),open:open.length ? tell(open) : [],steps:steps(way)}))
    const halts = unique(kept.flatMap(x => x.cut.size && left(x.cut).length <= x.open.length ? [] : [...x.off]).map(k => switches.get(k)!.d.title))
    const loose = d?.kind === "safe" ? d.owners!.filter(o => held.has(o)) : []
    // A right that nobody can take away differs from one whose removal nobody recorded.
    const silent = unique([...mine].flatMap(x => held.get(x) ?? []).map(h => rights.get(h.right)!).filter(x => !x.taken && !x.outside && !x.decider && !x.same_as).map(x => "“"+x.title+"”"))
    return answer("stop",asked,called,{
      short:!before.length ? "The reading shows nothing that "+the(called)+" can do." : sentences(...!team.length ? [!slow ? silent.length ? "Nobody who can stop "+the(called)+" is known" : "Nobody can stop "+the(called) : "Nobody can stop "+the(called)+" at once"] :
        [rest.length ? "After a stop "+the(called)+" can still "+tell(rest)[0].replace(/ \([^()]*\)$/,"")+(grouped(rest).length > 1 ? " and "+plural(grouped(rest).length-1,"more thing") : "") : "A stop leaves nothing open",
          "It takes "+and(team.map(x => speaker(x.way)))+(team.length > 1 ? ", each at once" : ", at once")],
        !rest.length ? "" : slow ? "Only "+who(slow.way)+" can end "+(team.length ? "the rest" : "it")+ending(slow.way) : team.length ? "Nobody can end the rest" : ""),
      columns:columns({who:"Who",what:"What they stop",people:"How many people",when:"How fast"},rows),rows,
      lines:[...halts.length ? [and(halts.map(t => "“"+t+"”"))+" only "+(halts.length > 1 ? "pause" : "pauses")+" this. The right itself stays."] : [],
        ...silent.length ? ["Nobody has recorded how "+some(silent)+" can be taken away."] : [],...loose.map(o => capital(the(full(o)))+" is one of its signers and holds "+plural(held.get(o)!.length,"right")+" of its own. "+(held.get(o)!.length === 1 ? "It stays" : "They stay")+" when only the group is removed."),
        ...shared([id,...kept.flatMap(x => x.way.node.kind === "account" ? x.way.node.id : [])]).filter(s => !d || s.includes(the(called)))],folds:others.length ? [{title:capital(plural(others.length,"more","more"))+" can take away a part",items:others.map(x => who(x.way)+", "+quorum(x.way.node)+", "+when(x.way)+". "+sentences(some(unique(lost(x.open).map(p => name(p.spot.on))),6)))}] : []})
  }

  function people(asked:string,opts:Selection = {}):Answer {
    const place = asked.includes("/authority/") ? definition(asked) : undefined, spots_ = place ? places(place,opts) : []
    const starts = place ? spots_.flatMap(s => causes(place,s).slice(0,"asked" in place ? 1 : undefined).map(c => c.node)) : [node("account",subject(asked).id,"")]
    const ways = unique(starts.flatMap(n => ends(n))), sinks = [...new Map(ways.map(w => [w.node.id,w])).values()].sort(easier), {lines,folds} = limits(starts)
    const groups = sinks.flatMap(w => w.node.kind === "account" ? signers(r,w.node.id).groups : w.node.id === "anybody" ? [[]] : []), least = smallest(groups)
    const size = least[0]?.length, best = least.filter(g => g.length === size), direct = (id:string) => r.accounts[id]?.owners ?? [id]
    const rows = sinks.map((w):Row => ({who:who(w),...w.node.kind === "account" && {account:w.node.id},what:w.node.kind === "account" ? direct(w.node.id).map(o => full(o)+(kind(o) === "safe" ? ", which needs "+quorum(node("account",o,"")) : "")) : [],
      where:"",people:quorum(w.node),when:when(w),through:via([[w,spots_.length === 1 ? spots_[0].on : undefined]]),steps:steps(w)}))
    const named = (g:string[]) => and(g.map(k => the(name(k)))), rest = sinks.filter(w => !(w.node.kind === "account" && signers(r,w.node.id).groups.some(g => g.length === size)))
    const teams = accounts(sinks).filter(id => r.accounts[id].needs === size && !r.accounts[id].modules?.length && r.accounts[id].owners?.every(o => kind(o) === "key"))
    const elsewhere = size !== undefined && best.length <= 4 ? unique(best.flat()).flatMap(k => {
      const other = Object.keys(r.accounts).filter(g => r.accounts[g].owners?.includes(k) && !sinks.some(w => w.node.id === g))
      return other.length ? [capital(the(name(k)))+" also signs for "+some(other.map(g => the(name(g))),4)+"."] : []
    }) : []
    return answer("people",asked,place?.title ?? subject(asked).called,{
      short:sentences(size === undefined ? sinks.length ? "" : lines.length ? "Nobody who can do it is known" : "Nobody can do it now" : size === 0 ? "Anybody can do it" :
        size === 1 ? best.length === 1 ? "One key can do it alone, "+named(best[0]) : (best.length === 2 ? "Either of two" : "Any of "+count(best.length))+" keys can do it alone, "+or(best.map(named)) :
          capital(count(size))+" keys are enough, "+(teams.length ? or(teams.map(id => (r.accounts[id].owners!.length > size ? "any "+count(size)+" of the "+count(r.accounts[id].owners!.length)+" signers of " : some_(size,size))+the(name(id)))) : or(best.slice(0,4).map(named))),
        ...rest.filter(w => w.node.id !== "anybody").map(w => (size === undefined ? "" : "Or ")+speaker(w)+ending(w).replace(/ at once$/,""))),
      columns:columns({who:"Who",people:"How many of them",what:"Who they are",when:"How fast",through:"Through"},rows),rows,
      lines:[...lines,...guards(accounts(sinks)),...shared(accounts(sinks)),...elsewhere],folds})
  }

  // What stands in one setting everywhere, or in several of the same contract side by side.
  function now(asked:string[],opts:Selection = {}):Answer {
    const list = asked.map(definition) as Setting[], [first] = list
    requireThat(list.length && list.every(d => "set" in d && contract(d.id) === contract(first.id) && d.per === first.per),"Choose settings of one contract with the same index")
    const all = places(first,opts), raw = (d:Setting,s:Spot) => found(d.id,s.on,[s.per])[0], some = all.filter(s => list.some(d => raw(d,s) !== undefined))
    const used = some.filter(s => list.some(d => raw(d,s) !== undefined && !zero(raw(d,s)))), wide = spread(all) || first.per === undefined
    const rows = used.map(s => [placed(s,wide),...list.map(d => raw(d,s) === undefined ? "not read" : amount(measured(d,s.per),raw(d,s)!,name))]).sort((a,b) => a[0].localeCompare(b[0]))
    const titles = list.map(d => d.title)
    return answer("now",asked.join(" "),and(titles),{short:!some.length ? "The reading holds no value of this." : !used.length ? "Everything stands at zero." : capital(plural(used.length,"entry","entries"))+" "+(used.length === 1 ? "is" : "are")+" in use.",
      columns:[],rows:[],folds:[],...rows.length && {tables:[{title:"Values",columns:["Where",...titles],rows}]},
      lines:[...some.length > used.length && used.length ? [capital(plural(some.length-used.length,"more entry","more entries"))+" "+(some.length-used.length === 1 ? "stands" : "stand")+" at zero."] : [],
        ...all.length > some.length ? [capital(plural(all.length-some.length,"entry","entries"))+" "+(all.length-some.length === 1 ? "was" : "were")+" not read."] : []]})
  }

  // One line for a list of settings.
  function line(id:string) {
    const d = settings.get(id)!, on = instances.get(contract(id)) ?? [], parts = on.flatMap(at => decide(causes(d,{on:at}))).filter(p => !p.way.first)
    const [free,bound] = [true,false].map(x => parts.filter(p => p.causes[0].free === x).sort((a,b) => speed(a.way,b.way))), v = on.length === 1 ? found(id,on[0]) : []
    const any = unique(free.map(p => who(p.way)+(p.way.node.id === "anybody" && p.causes[0].node.call?.needs ? " on a condition" : ""))), within = unique(bound.map(p => who(p.way))).filter(x => !any.includes(x))
    return {now:v.length === 1 ? amount(d,v[0],name) : undefined,places:on.length && places(d,{}).length,
      who:some([...any,...within.map(x => x+" within limits")]),
      when:[free.length ? when(free[0].way) : "",bound.length && (!free.length || speed(bound[0].way,free[0].way) < 0) ? "within limits "+when(bound[0].way) : ""].filter(Boolean).join(", ")}
  }

  // The calls that a right opens where it is asked.
  const opens = Map.groupBy([...rights.values(),...settings.values(),...acts.values()].flatMap(d => calls(d).flatMap(c =>
    c.by.map(k => ({id:pick(k)[0],c:{...c,id:d.id} as Call})))),x => x.id)
  const uses_ = ({d,spot}:Seat) => (opens.get(d.id) ?? []).filter(x => contract(x.c.id) === contract(d.id)).map(x => run(x.c,spot.on,spot.per))
  return {who:whoCan,what,stop,people,now,deciders,line,seats,ends,when,quorum,speaker,ending,purposes,uses:uses_,name,item,measured,the,who_:who,via,steps,context,stops,crosses,
    gaps:(start:Node) => [...reach(start).keys()].flatMap(n => n.gaps)}
}

type Difference = Answer & {changes:Record<string,unknown>[], missing:string[]}
export function diff(index:Index,before:Reading,after:Reading,names?:Map<string,string>):Difference {
  checkBase(before,after)
  const a = authority(index,before,names), b = authority(index,after,names)
  const changes:Record<string,unknown>[] = [], missing:string[] = []
  for (const [l,r,kind] of [[before,after,"taken"],[after,before,"given"]] as const) {
    const held = new Set(r.holders.map(key)), refused = new Set(r.no.map(key))
    for (const h of l.holders) if (!held.has(key(h))) {
      if (refused.has(key(h)) || r.complete.some(x => same(x,h))) changes.push({kind,...h})
      else missing.push("Membership not read in "+r.id+" for "+key(h))
    }
    for (const h of l.complete) if (!r.complete.some(x => same(x,h))) missing.push("List incomplete in "+r.id+" for "+key(h))
    const read = new Set(r.values.map(key))
    for (const x of l.values) if (!read.has(key(x))) missing.push("Value not read in "+r.id+" for "+key(x))
    for (const on of Object.keys(l.contracts)) if (!r.contracts[on]) missing.push("Binding not read in "+r.id+" for "+on)
  }
  for (const [on,to] of Object.entries(after.contracts)) if (before.contracts[on] && before.contracts[on] !== to)
    changes.push({kind:"version",on,from:before.contracts[on],to})
  for (const who of unique([...Object.keys(before.accounts),...Object.keys(after.accounts)])) {
    const x = before.accounts[who], y = after.accounts[who]
    if (!x || !y) { missing.push("Account not read in "+(x ? after.id : before.id)+" for "+who); continue }
    if (x.kind !== y.kind) changes.push({kind:"account",who,from:x.kind,to:y.kind})
    if (x.kind !== "safe" || y.kind !== "safe") continue
    const moved = (was:string[],is:string[]) => ({added:is.filter(o => !was.includes(o)),removed:was.filter(o => !is.includes(o))})
    const owners = moved(x.owners!,y.owners!), modules = moved(x.modules ?? [],y.modules ?? [])
    if (owners.added.length || owners.removed.length) changes.push({kind:"signers",who,...owners})
    if (x.needs !== y.needs) changes.push({kind:"threshold",who,from:x.needs,to:y.needs})
    if (x.guard !== y.guard) changes.push({kind:"guard",who,from:x.guard,to:y.guard})
    if (!x.modules || !y.modules) missing.push("Modules not read for "+who)
    else if (modules.added.length || modules.removed.length) changes.push({kind:"modules",who,...modules})
  }
  const old = new Map(before.values.map((x):[string,Value] => [key(x),x]))
  for (const y of after.values) if (old.has(key(y)) && old.get(key(y))!.value !== y.value)
    changes.push({kind:"setting",setting:y.setting,on:y.on,per:y.per,from:old.get(key(y))!.value,to:y.value})

  // Compare who can use each right at each place, whatever made the difference.
  const place = ({d,spot}:Seat) => JSON.stringify([d.id,spot.on,spot.per]), seats = new Map(a.seats().map(s => [place(s),s]))
  type Move = {seat:Seat, way:Way, was?:Way, groups?:string[][], lost?:boolean}
  const moves:Move[] = []
  for (const seat of b.seats()) {
    const prior = seats.get(place(seat)), ways = new Map(prior ? a.ends(prior.start).map(w => [w.node.id,w]) : [])
    const reached = b.ends(seat.start)
    for (const way of reached) {
      const id = way.node.id, was = ways.get(id), group = way.node.kind === "account"
      const known = was && group ? signers(before,id) : undefined
      const groups = known && !known.missing.length ? signers(after,id).groups.filter(g => !known.groups.some(o => o.every(k => g.includes(k))) &&
        !(g.length === 1 && reached.some(w => w.node.id === g[0]))) : []
      // A second right to do the same is nothing new.
      if (!was && prior && b.uses(seat).length && b.uses(seat).every(n => a.ends(a.uses(prior).find(o => o.id === n.id && o.call!.with === n.call!.with && o.call!.at === n.call!.at)!).some(w => w.node.id === id))) continue
      if (!was || groups.length || way.seconds < was.seconds || way.blocks < was.blocks) moves.push({seat,way,was,...groups.length && {groups}})
    }
    const now = new Set(b.ends(seat.start).map(w => w.node.id)), unsure = b.gaps(seat.start).length > (prior ? a.gaps(prior.start).length : 0)
    if (!unsure) for (const [id,way] of ways) if (!now.has(id)) moves.push({seat,way,lost:true})
  }
  // The right that a delegated one points to would only repeat it.
  const told = Map.groupBy(moves.filter(m => !moves.some(o => o !== m && o.way.node.id === m.way.node.id && o.seat.d.same_as?.right === m.seat.d.id && !!o.lost === !!m.lost)),
    m => JSON.stringify([m.way.node.id,!!m.lost,m.lost ? "" : b.when(m.way),m.was && a.when(m.was),m.groups]))
  const rows = [...told.values()].map((all):Row => {
    const {way,was,lost} = all[0], view = lost ? a : b
    return {who:view.who_(way),...way.node.kind === "account" && {account:way.node.id},what:unique(all.flatMap(m => view.purposes(m.seat))),
      where:some(unique(all.map(m => view.name(m.seat.spot.on))),4),people:lost ? "" : b.quorum(way.node),when:lost ? "no longer" : b.when(way),
      through:view.via(all.map(m => [m.way,m.seat.spot.on])),was:lost ? a.quorum(way.node)+", "+a.when(way) : was ? a.quorum(was.node)+", "+a.when(was) : "not at all",steps:view.steps(way)}
  })
  const news = [...told.values()].map(all => {
    const {way,was,groups,lost} = all[0], deeds = unique(all.flatMap(m => (lost ? a : b).purposes(m.seat))), deed = deeds.length > 2 ? deeds.slice(0,2).join(", ")+" and "+plural(deeds.length-2,"more thing") : and(deeds)
    if (lost) return a.speaker(way)+" can no longer "+deed
    if (groups) return or(groups.slice(0,4).map(g => and(g.map(b.name).sort())).sort())+(groups.every(g => g.length === 1) ? " alone" : " together")+" can now "+deed
    return b.speaker(way)+" can now "+deed+b.ending(way,deed)+(was ? " instead of "+a.when(was) : "")
  })
  const value = (x:Record<string,unknown>,v:unknown) => amount(b.measured(index.settings.get(String(x.setting))!,x.per as string | undefined),v as Value["value"],b.name)
  const spot = (x:Record<string,unknown>) => { const per = String(x.per ?? ""); return b.name(String(x.on))+(per ? " for "+b.item(per) : "") }
  const facts = changes.map(x => {
    const who = b.name(String(x.who ?? x.on)), list = (v:unknown) => and((v as string[]).map(b.name))
    const added = x.added as string[], removed = x.removed as string[]
    switch (x.kind) {
      case "threshold": return who+" now needs "+plural(Number(x.to),"signature")+" instead of "+count(Number(x.from))
      case "given": case "taken": return who+(x.kind === "given" ? " gains " : " loses ")+"the right “"+index.rights.get(String(x.right))!.title+"” at "+b.name(String(x.on))
      case "setting": return index.settings.get(String(x.setting))!.title+" at "+spot(x)+" changes from "+value(x,x.from)+" to "+value(x,x.to)
      case "modules": return sentences(added.length ? list(added)+" can act for "+who+" as a module" : "",removed.length ? list(removed)+" can no longer act for "+who+" as a module" : "")
      case "signers": return sentences(added.length ? list(added)+" can now sign for "+who : "",removed.length ? list(removed)+" can no longer sign for "+who : "")
      case "guard": return x.to ? "The guard of "+who+" is now "+b.name(String(x.to)) : "No guard is named for "+who
      case "version": return who+" changes from “"+index.contracts.get(String(x.from))!.title+"” to “"+index.contracts.get(String(x.to))!.title+"”"
      default: return who+" changes from a "+x.from+" to a "+x.to
    }
  })
  // Somebody who keeps a power can lose the one who could end it at once.
  const marks = new Set(changes.flatMap(x => [x.on,x.who]).filter(x => x !== undefined).map(String)), halts = new Map<string,{text:string,at:string[]}>()
  const halt = (text:string,at:string) => { halts.set(text,{text,at:[...halts.get(text)?.at ?? [],b.name(at)]}) }
  for (const id of Object.keys(after.accounts)) if (["key","safe"].includes(after.accounts[id].kind) && (a.crosses(id,marks) || b.crosses(id,marks))) {
    const was = a.stops(id), now = b.stops(id), called = b.the(b.name(id))
    for (const [k,{at,watch,by}] of now) {
      const old = was.get(k)
      if (old) for (const [who,way] of old.by) if (!by.has(who)) halt(a.speaker(way)+" can no longer stop "+called,at)
      for (const [who,way] of by) if (old && !old.by.has(who)) halt(b.speaker(way)+" can now stop "+called,at)
      if (!watch && !by.size && (!old || old.by.size)) halt("Nobody can stop "+called+" at once",at)
    }
  }
  const stopping = [...halts.values()].map(({text,at}) => text+" at "+some(unique(at),3))
  // Records of the past change by themselves. A term or a signer is a decision.
  const past = (x:Record<string,unknown>) => index.settings.get(String(x.setting))?.kind === "record"
  // A change that disappears in the rounding would show the same amount twice.
  const slight = (x:Record<string,unknown>) => x.kind === "setting" && value(x,x.from) === value(x,x.to)
  const terms = changes.filter(x => x.kind === "setting" && !past(x) && !slight(x))
  const lead = facts.filter((_,i) => changes[i].kind === "setting" ? terms.length < 3 && terms.includes(changes[i]) : ["threshold","signers","modules"].includes(String(changes[i].kind)) || !news.length)
  const records = facts.filter((_,i) => past(changes[i]) && !slight(changes[i])), others = facts.filter((_,i) => changes[i].kind !== "setting")
  const head:[keyof Row,string][] = [["who","Who"],["what","What they can do now"],["where","Where"],["people","How many people"],["when","How fast"],["was","Before"],["through","Through"]]
  return {question:"diff",subject:"readings/"+after.id,title:"Changes since readings/"+before.id,...b.context,
    short:sentences(...stopping.slice(0,4),...news.slice(0,4),news.length > 4 ? "The table has "+plural(news.length-4,"more change") : "",
      !facts.length ? "No changes were confirmed" : !news.length && !stopping.length && !others.length ? "Nobody gained or lost a power" : "",...lead.slice(0,4),
      terms.length > 2 ? plural(terms.length,"setting")+" changed" : "",missing.length ? "Some changes could not be checked" : ""),
    columns:head.filter(([k]) => k !== "through" && k !== "where" || rows.some(x => x[k])),rows,lines:[],
    folds:[...stopping.length > 4 ? [{title:"Who can stop whom",items:stopping.map(s => sentences(s))}] : [],...others.length ? [{title:"Accounts and rights that changed",items:others.map(s => sentences(s))}] : [],
      ...records.length ? [{title:"Records that changed",items:records.map(s => sentences(s))}] : [],
      ...changes.some(slight) ? [{title:"Changes smaller than the rounding",items:changes.filter(slight).map(x => sentences(index.settings.get(String(x.setting))!.title+" at "+spot(x)+" from "+x.from+" to "+x.to))}] : [],...missing.length ? [{title:"Not read in both",items:missing}] : []],
    ...terms.length && {tables:[{title:"Settings",columns:["Setting","Where","Before","After"],rows:terms.map(x => [index.settings.get(String(x.setting))!.title,spot(x),value(x,x.from),value(x,x.to)])}]},changes,missing}
}
