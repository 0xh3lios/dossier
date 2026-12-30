// The written part of a built site. Every part has a default, so an empty folder gives a working site.
// A part that somebody wrote is used as far as it fits. What does not fit is named in the list, never thrown.
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { behaviorsOf, mapOf } from "./catalog.ts"
import { digest } from "./files.ts"
import type { Catalog, Connection, Fact, Party, System, Topic } from "./model.ts"
import type { Search } from "./records/searches.ts"
import type { Behavior, Use } from "./records/section.ts"
import type { Workspace } from "./workspace.ts"

export type Part = {
  id:string, kind:keyof typeof guidance, title:string, file:string, state:"empty" | "filled" | "check" | "broken", reasons:string[],
  basis:string, dossiers:string[], behaviors:string[]
}

// What an agent has to know to write a part well. The pool shows a finished one of each kind.
export const guidance = {
  site:{
    purpose:"The first thing a visitor reads.",
    shown:"At the top of the first page.",
    without:"The name of the project folder and one general sentence.",
    fields:{
      title:"The name of the project, as its users say it.",
      intro:"Two to four sentences. Say what the project does for whom, as far as the records tell, and where a newcomer should start. Link one or two topics or records."
    },
    example:"site.json"
  },
  outline:{
    purpose:"The order of the site. It groups behaviors by what a reader wants to know, not by file or contract.",
    shown:"In the navigation and as the cards of the first page.",
    without:"Each group of dossiers/workspace.json is a system and each dossier a topic.",
    fields:{
      systems:"A list. Each system has an `id`, a `title` and its `topics`. A `group` puts several systems under one heading.",
      "systems[].topics":"A list. Each topic has an `id`, a `title` that names a task or a question, and its `behaviors` as addresses. With more than about seven behaviors use `groups`, each with a `title` and `behaviors`."
    },
    example:"outline.json"
  },
  system:{
    purpose:"The start page of one system.",
    shown:"In full on the card of the first page and at the top of the system.",
    without:"The topics alone, with a map if the behaviors have links.",
    fields:{
      summary:"Two to four sentences. Say who uses this system, what it holds or decides and what can go wrong. Link the claims behind it.",
      title:"Optional. A better title than the outline gives.",
      map:"Optional. `nodes` have an `id`, a short `label` and perhaps a `role`. `connections` go `from` the one who acts `to` the one it acts on. The page prints “Label → Label” and then the `title`, so write a title that goes on from there, such as “pays the saver.” `when` adds a condition and `behavior` the address that shows it.",
      facts:"Optional. Values read from a chain. Each has a `label`, a `value` with its unit, the `network`, the `block` as a whole number and its `time` such as 2026-09-23T04:57:59Z. A `note` can add a sentence. Name the network as the readings do, such as `ethereum`. Scale a raw number as its record or code says. If nothing gives the scale, leave the value out. Never write one from memory."
    },
    example:"systems/control.json"
  },
  topic:{
    purpose:"The introduction above the behaviors of one topic.",
    shown:"At the top of the topic, and on the page of its system without the links.",
    without:"The summary of the dossier, if the topic is one dossier.",
    fields:{
      summary:"One to three sentences. Answer the question in the title for an ordinary case, then name the condition that changes the answer. Link the claims behind it.",
      title:"Optional. A better title than the outline gives.",
      related:"Optional. Other topics to read next, as `system/topic`."
    },
    example:"topics/paying/refusal.json"
  }
}

type Json = Record<string,unknown>
const isObject = (v:unknown):v is Json => !!v && typeof v === "object" && !Array.isArray(v)
const isText = (v:unknown):v is string => typeof v === "string" && !!v.trim()
const isId = (v:unknown):v is string => typeof v === "string" && /^[a-z0-9][a-z0-9-]*$/.test(v)
const some = (list:string[]) => list.slice(0,5).join(", ")+(list.length > 5 ? " and "+(list.length-5)+" more" : "")

const fields = {node:["id","label","role"],connection:["from","to","title","when","behavior"],fact:["label","value","network","block","time","note"]}
function known(p:Part,value:Json,kind:keyof typeof fields,name:string) {
  for (const key of Object.keys(value)) if (!fields[kind].includes(key)) p.reasons.push("Remove the unknown field "+key+" from "+name+".")
}

// Everything about the records that an introduction can repeat. The words stand apart from the states, so the list can say which of them moved.
export function facts(w:Workspace,judge:Judge) {
  const resting = new Map<string,Set<string>>()
  for (const {kind,record:r} of w.entries.values()) if (kind === "argument" && r.conclusion.startsWith("properties/")) for (const claim of r.evidence as string[]) {
    const behavior = claim.slice(0,claim.lastIndexOf("/claims/"))
    resting.set(behavior,(resting.get(behavior) ?? new Set()).add(r.conclusion))
  }
  const properties = (behaviors:string[]) => [...new Set(behaviors.flatMap(id => [...resting.get(id) ?? []]))].filter(id => w.entries.has(id))
  const claims = (id:string) => (w.get(id).record as Behavior).claims
  return {
    properties,
    words:(ids:string[]) => ids.map(id => {
      const {title,description,refusal,limits,links,claims:list} = w.get(id).record as Behavior
      return [id,title,description,refusal ?? null,limits ?? [],links ?? [],list.map(c => [c.id,c.statement,c.when ?? null,c.exception ?? null,c.consequence ?? null,c.gap ?? null])]
    }),
    // A second reader changes nothing about what is true. Only an open claim is written about in another way.
    states:(ids:string[]) => [ids.flatMap(id => claims(id).map(c => [id,c.id,judge(id+"/claims/"+c.id).is === "open",c.evidence.map(u => u.from+" "+u.role)])),properties(ids).map(id => [id,judge(id).is])]
  }
}
type Judge = (id:string) => {is:string,reasons:string[]}
// The first page speaks about a whole dossier. It matters there whether nothing, something or everything is settled.
const settled = (base:Catalog,id:string) => {
  const own = base.claims.filter(c => c.dossier === id), open = own.filter(c => c.is === "open").length
  return {claims:own.length,open,level:!open ? "none open" : open === own.length ? "all open" : "some open"}
}
const linked = (text?:string) => !!text && /\]\((?!https:)[^)\s]+\)/.test(text)
const mark = (words:unknown,states:unknown) => digest(words).slice(0,10)+"-"+digest(states).slice(0,10)

export function assemble(base:Catalog,w:Workspace,judge:Judge,folder:string,written = true) {
  const parts:Part[] = [], about = facts(w,judge)
  const isRecord = (id:string) => w.entries.has(id)

  // Give the record of one file and note whether its records have changed since.
  function part(kind:Part["kind"],id:string,title:string,file:string,words:unknown,states:unknown,behaviors:string[]) {
    const p:Part = {id,kind,title,file:"content/"+file,state:"empty",reasons:[],basis:mark(words,states),behaviors,dossiers:[...new Set(behaviors.map(b => b.split("/")[0]))]}
    parts.push(p)
    let value:Json | undefined, old = false
    const path = join(folder,"content",file)
    if (written && existsSync(path)) try {
      const found:unknown = JSON.parse(readFileSync(path,"utf8"))
      if (!isObject(found)) throw Error("Write one JSON object.")
      value = found
      p.state = "filled"
      for (const key of Object.keys(found)) if (key !== "basis" && !Object.keys(guidance[kind].fields).includes(key)) p.reasons.push("Remove the unknown field "+key+".")
      const [before,after] = [String(found.basis ?? ""),p.basis].map(s => s.split("-"))
      if (!found.basis) p.reasons.push("Copy the basis from the list into the file.")
      else if (!/^[0-9a-f]{10}-[0-9a-f]{10}$/.test(String(found.basis))) p.reasons.push("This basis does not come from the list. Copy it again.")
      else {
        if (before[0] !== after[0]) p.reasons.push("The words of its records have changed. Read them again, then copy the new basis.")
        if (before[1] !== after[1]) p.reasons.push("A claim or a property behind it was opened or settled, or has other evidence. Check what the text says about it, then copy the new basis.")
      }
      old = found.basis !== p.basis
    } catch (error) {
      p.state = "broken"
      p.reasons.push("The default is shown. "+(error instanceof Error ? error.message : String(error)))
    }
    return {p,value,old}
  }
  // A file without anything to show is not a written part, whatever its basis says.
  const settle = (p:Part,value:Json | undefined,...shown:unknown[]) => {
    if (p.state !== "filled") return
    if (!shown.some(Boolean)) { p.state = "empty"; p.reasons.unshift("The file holds nothing to show yet.") }
    else if (p.reasons.length) p.state = "check"
  }
  const reject = (p:Part,reason:string) => { p.state = "broken"; p.reasons.unshift("The default is shown. "+reason) }

  const all = base.behaviors.map(b => b.address)
  const order = part("outline","outline","The order of the site","outline.json",base.behaviors.map(b => [b.address,b.title]),[],all)
  let systems = base.systems, own = false
  if (order.value) {
    const made = outline(order.p,order.value,isRecord)
    if (typeof made === "string") reject(order.p,made)
    else { systems = made; own = true }
  }
  settle(order.p,order.value,own)
  const placed = new Set(systems.flatMap(behaviorsOf)), rest = all.filter(id => !placed.has(id))
  if (rest.length) {
    // Nothing disappears because an outline forgot it.
    const homes = base.dossiers.map(d => ({id:d.id,title:d.title,summary:d.summary,groups:d.sections.map(s => ({title:s.title,behaviors:s.behaviors.filter(b => rest.includes(b))})).filter(g => g.behaviors.length)}))
    systems = [...systems,{id:"everything-else",title:"Everything else",topics:homes.filter(t => t.groups.length)}]
  }

  // A link leads to a record, to a place in the guide or to a page on the web. Any other link is shown as plain words.
  const places = new Set(systems.flatMap(s => [s.id,...s.topics.map(t => s.id+"/"+t.id)]))
  function prose(p:Part,value:unknown,name:string) {
    if (value === undefined) return
    if (!isText(value)) { p.reasons.push("Write "+name+" as text."); return }
    return value.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(all,words,target) => {
      if (/^https:\/\//.test(target) || isRecord(target)) return all
      if (places.has(target)) return "["+words+"](#/behaviors/"+target+")"
      p.reasons.push("Nothing has the address "+target+". The site shows the words without a link.")
      return words
    })
  }
  // The list cannot judge a sentence. It can ask for the claim behind it.
  const supported = (p:Part,text?:string) => {
    if (text && !linked(text)) p.reasons.push("Link at least one claim or property that says this.")
    return text
  }
  const named = (p:Part,value:Json | undefined,standard:string) => {
    if (value?.title === undefined) return standard
    if (isText(value.title)) return p.title = value.title
    p.reasons.push("Write title as text.")
    return standard
  }

  const answers = base.properties.map(x => [x.address,x.title,x.statement])
  const site = part("site","site",base.title,"site.json",[base.dossiers.map(d => [d.id,d.title,d.summary]),answers],[base.properties.map(x => [x.address,x.is]),base.dossiers.map(d => [d.id,settled(base,d.id).level])],[])
  site.p.dossiers = base.dossiers.map(d => d.id)
  const title = named(site.p,site.value,base.title), intro = prose(site.p,site.value?.intro,"intro")
  settle(site.p,site.value,intro,title !== base.title)

  systems = systems.map((s):System => {
    const ids = behaviorsOf(s)
    const {p,value,old} = part("system","systems/"+s.id,s.title,"systems/"+s.id+".json",[s.topics.map(t => t.title),about.words(ids)],about.states(ids),ids)
    const title = named(p,value,s.title), summary = supported(p,prose(p,value?.summary,"summary")), own = value?.map === undefined ? undefined : drawn(p,value.map,isRecord), map = own ?? mapOf(w,ids)
    const values = value?.facts === undefined ? undefined : dated(p,value.facts)
    settle(p,value,summary,own,values?.length,title !== s.title)
    return {id:s.id,title,...s.group && {group:s.group},...summary && {summary},...old && {old},...map && {map},...values?.length && {facts:values},
      topics:s.topics.map((t):Topic => {
        const behaviors = t.groups.flatMap(g => g.behaviors), key = s.id+"/"+t.id
        const {p,value,old} = part("topic","topics/"+key,t.title,"topics/"+key+".json",about.words(behaviors),about.states(behaviors),behaviors)
        const title = named(p,value,t.title), text = supported(p,prose(p,value?.summary,"summary")), related:string[] = []
        if (Array.isArray(value?.related)) for (const id of value.related) places.has(id) && String(id).includes("/") && id !== key ? related.push(id) : p.reasons.push("No other topic is called "+id+".")
        else if (value?.related !== undefined) p.reasons.push("Write related as a list of topics.")
        settle(p,value,text,related.length,title !== t.title)
        return {...t,title,...text ? {summary:text} : {},...text && old && {old},...related.length && {related}}
      })}
  })
  // The first page comes first in the list, although its text can link what the outline names.
  parts.sort((a,b) => Number(b.kind === "site")-Number(a.kind === "site"))
  return {catalog:{...base,title,...intro && {intro},...site.old && {old:true},systems},parts,own,unplaced:own ? rest : []}
}

// What somebody needs to write one part, in one place and without a build.
export function brief(p:Part,base:Catalog,w:Workspace,judge:Judge,folder:string) {
  const {fields,example:_,...about} = guidance[p.kind], path = join(folder,p.file), behaviors = p.kind === "outline" ? [] : p.behaviors
  const template:Json = {basis:p.basis,...p.kind === "outline" ? {systems:base.systems.map(s => ({id:s.id,title:s.title,...s.group && {group:s.group},topics:s.topics.map(t => ({id:t.id,title:t.title,
    ...t.groups.length > 1 ? {groups:t.groups} : {behaviors:t.groups.flatMap(g => g.behaviors)}}))}))} : p.kind === "site" ? {title:base.title,intro:""} : {summary:""}}
  const properties = p.kind === "site" ? base.properties.map(x => x.address) : p.kind === "outline" ? [] : facts(w,judge).properties(behaviors)
  return {part:p.id,title:p.title,file:path,state:p.state,reasons:p.reasons,...about,fields,template,written:existsSync(path) ? readFileSync(path,"utf8") : null,
    ...p.kind === "site" && {dossiers:base.dossiers.map(({id,title,summary}) => { const {claims,open} = settled(base,id); return {address:id,title,summary,claims,open} })},
    records:behaviors.map(id => {
      const {title,description,refusal,limits,claims} = w.get(id).record as Behavior
      return {address:id,title,description,...refusal && {refusal},...limits?.length && {limits},claims:claims.map(c => {
        const address = id+"/claims/"+c.id, {is,reasons} = judge(address)
        return {address,state:is === "open" ? "open" : "stands",statement:c.statement,...c.when && {when:c.when},...c.exception && {except:c.exception},...c.consequence && {so:c.consequence},...c.gap && {gap:c.gap},...is === "open" && {why:reasons,evidence:c.evidence.map(u => cited(base,w,id.split("/")[0]+"/"+u.from,u))}}
      })}
    }),
    properties:properties.map(id => ({address:id,answer:judge(id).is,statement:w.get(id).record.statement as string}))}
}
export type Brief = ReturnType<typeof brief>

// An open claim needs more than its sentence: what was tried, what came out and, for a search, what was expected.
function cited(base:Catalog,w:Workspace,address:string,{role,shows}:Use) {
  const row = base.evidence.find(e => e.address === address), record = w.entries.get(address)?.record
  return {address,role,shows,result:row?.result ?? "No result",...row?.kind === "search" && {asks:(record as Search).looks_for.map(t => t.event+(t.expect === "never" ? " Expected never." : " Expected to be possible."))}}
}

function outline(p:Part,value:Json,isRecord:(id:string) => boolean):System[] | string {
  if (!Array.isArray(value.systems) || !value.systems.length) return "List at least one system."
  const lost:string[] = [], seen = new Set<string>(), systems:System[] = []
  for (const s of value.systems) {
    if (!isObject(s) || !isId(s.id) || !isText(s.title) || !Array.isArray(s.topics)) return "Give each system an id, a title and topics."
    if (seen.has(s.id)) return "Two systems have the id "+s.id+"."
    seen.add(s.id)
    const topics:Topic[] = []
    for (const t of s.topics) {
      if (!isObject(t) || !isId(t.id) || !isText(t.title)) return "Give each topic of "+s.id+" an id and a title."
      if (topics.some(x => x.id === t.id)) return "Two topics of "+s.id+" have the id "+t.id+"."
      const groups:unknown = t.groups ?? [{behaviors:t.behaviors}]
      if (!Array.isArray(groups) || !groups.every(g => isObject(g) && Array.isArray(g.behaviors) && g.behaviors.every(isText))) return "List the behaviors of "+s.id+"/"+t.id+" as addresses."
      topics.push({id:t.id,title:t.title,groups:(groups as {title?:unknown,behaviors:string[]}[]).map(g => ({
        ...isText(g.title) && {title:g.title},
        behaviors:g.behaviors.filter(id => isRecord(id) || void lost.push(id))
      })).filter(g => g.behaviors.length)})
    }
    systems.push({id:s.id,title:s.title,...isText(s.group) && {group:s.group},topics})
  }
  if (lost.length) p.reasons.push("No record has the address "+some(lost)+".")
  return systems
}

function drawn(p:Part,value:unknown,isRecord:(id:string) => boolean):System["map"] {
  if (!isObject(value) || !Array.isArray(value.nodes) || !Array.isArray(value.connections)) { p.reasons.push("Give the map nodes and connections."); return }
  const nodes:Party[] = [], connections:Connection[] = []
  for (const n of value.nodes) if (isObject(n) && isText(n.id) && isText(n.label)) nodes.push({id:n.id,label:n.label,...isText(n.role) && {role:n.role}}), known(p,n,"node","a node of the map")
    else p.reasons.push("Give each node of the map an id and a label.")
  for (const c of value.connections) {
    if (!isObject(c) || !isText(c.from) || !isText(c.to) || !isText(c.title)) { p.reasons.push("Give each connection from, to and a title."); continue }
    if (![c.from,c.to].every(id => nodes.some(n => n.id === id))) { p.reasons.push("The map has no node for "+c.from+" or "+c.to+"."); continue }
    known(p,c,"connection","a connection of the map")
    const {from,to,title,when,behavior} = c
    if (behavior !== undefined && !(isText(behavior) && isRecord(behavior))) p.reasons.push("No record has the address "+behavior+".")
    connections.push({from,to,title,...isText(when) && {when},...isText(behavior) && isRecord(behavior) && {behavior}})
  }
  return nodes.length > 1 ? {nodes,connections} : undefined
}

function dated(p:Part,value:unknown):Fact[] {
  if (!Array.isArray(value)) { p.reasons.push("Write facts as a list."); return [] }
  return value.flatMap(f => {
    if (isObject(f) && [f.label,f.value,f.network,f.time].every(isText) && Number.isSafeInteger(f.block) && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?Z$/.test(f.time as string) && Number.isFinite(Date.parse(f.time as string))) {
      known(p,f,"fact","a fact")
      const {label,value,network,block,time,note} = f as Fact
      return [{label,value,network,block,time,...isText(note) && {note}}]
    }
    p.reasons.push("Give each fact a label, a value, a network, a block as a whole number and a time such as 2026-09-23T04:57:59Z.")
    return []
  })
}
