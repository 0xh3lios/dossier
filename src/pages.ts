import { isUtf8 } from "node:buffer"
import type { Artifact } from "./records/receipt.ts"
import type { Source } from "./model.ts"
// Read-only joins for one screen. All judgments come from Answers.
import { bytes, raw, read as readText } from "./files.ts"
import { authority } from "./authority.ts"
import { names } from "./ask.ts"
import { Answers } from "./answers.ts"
import type { Workspace, Entry } from "./workspace.ts"
import { isHandbook, workflowOf } from "./handbook.ts"
import type { Group } from "./records/workspace.ts"
import type { Behavior, Link, Section } from "./records/section.ts"
import type { Reading } from "./records/reading.ts"
import type { Argument } from "./records/arguments.ts"
import type { Chain, Directory, Found, Item, Outline, Page, Standing } from "./model.ts"
import { sentence } from "./sentences.ts"

const evidence = new Set(["project","rule","search","run","proof","calculation"])
function brief(s:Standing):Standing {
  if (!s.review) return s
  const {as,time,judgment,because,current} = s.review
  return {...s,review:{as,time,judgment,because,current}}
}

// Never turn an ambiguous file suffix or test name into a line number.
function citation(w:Workspace, e:Entry, at:string) {
  const range = at.match(/^(\S+?)(?: lines? |#L)(\d+)(?:(?: to |-L)(\d+))?$/)
  const test = at.match(/^(\S+) · (\w+)(?:\(\))?$/)
  const leaf = range?.[1] ?? test?.[1]
  if (!leaf) return
  const files = [...e.files].filter(p => p === leaf || p.endsWith("/" + leaf))
  if (files.length !== 1) return
  const file = files[0]
  if (range) return file + "#L" + range[2] + (range[3] ? "-L" + range[3] : "")
  if (!test || !file.endsWith(".sol") || file.startsWith("@") || file.split("/").some(s => s.startsWith("."))) return
  try {
    const lines = readText(w.root,file).split("\n")
    const found = lines.flatMap((s,i) => /^\s*function\s+(\w+)\s*\(/.exec(s)?.[1] === test[2] ? [i+1] : [])
    if (found.length === 1) return file + "#L" + found[0]
  } catch { /* The citation text remains visible without a checkout. */ }
}

export function reader(w:Workspace,answers = new Answers(w)) {
  const read = (id:string) => {
    const answer = answers.read(id)
    return {...answer,standing:brief(answer.standing)}
  }
  const entries = [...w.entries.values()]
  const chain = [...w.readings.keys()].map((address):Chain => {
    const {kind,networks,base}:Reading = w.get(address).record
    const time = Object.values(networks).map(n => n.time).sort((a,b) => Date.parse(b)-Date.parse(a))[0]
    return {address,kind,networks,base,time}
  }).sort((a,b) => Date.parse(b.time)-Date.parse(a.time))
  const latest = chain.find(r => r.kind === "observed")
  const views = new Map<string,ReturnType<typeof authority>>()
  function view(id:string) {
    const reading = w.readings.get(id)!
    if (!views.has(id)) views.set(id,authority(w.index,reading,names(w,reading)))
    return views.get(id)!
  }

  function item(address:string):Item {
    const {kind,record:r} = w.get(address)
    return {address,kind,title:r.title ?? r.scenario?.title ?? r.statement ?? r.says ?? r.name ?? r.note ?? address}
  }
  function judged(address:string):Item {
    return {...item(address),standing:brief(answers.judgments.get(address))}
  }
  function project(id:string) {
    const [owner,,name] = id.split("/")
    return w.get(owner + "/project/" + name).record
  }

  function start(page:Page) {
    function outline(groups:Group[], path:string[] = []):Outline[] {
      return groups.flatMap(g => {
        const names = [...path,g.title]
        const rows = (g.dossiers ?? []).filter(id => w.entries.has(id)).map(id => ({...item(id),summary:sentence(w.get(id).record.summary)}))
        return [...(rows.length ? [{title:names.join(" / "),rows}] : []),...outline(g.groups ?? [],names)]
      })
    }
    page.groups = outline(page.record.groups)
    page.properties = page.record.properties.map((t:{title:string,children:string[]}) => ({
      title:t.title,rows:t.children.filter(key => w.entries.has("properties/"+key)).map(key => {
        const id = "properties/" + key
        return {...judged(id),summary:w.get(id).record.statement}
      })
    }))
    page.latest = latest
    page.restsOn = []
  }

  function contents(address:string) {
    const {title,scope,open,behaviors}:Section = w.get(address).record
    const pages = behaviors.map(b => {
      const id = address + "/" + b.id
      const states = b.claims.map(c => answers.judgments.get(id + "/claims/" + c.id).is)
      const counts = {
        total:states.length, stands:states.filter(s => s === "stands" || s === "read").length,
        read:states.filter(s => s === "read").length
      }
      return {...item(id),counts}
    })
    return {address,title,scope,open,pages}
  }

  function page(address:string,tab?:string):Page {
    const e = w.get(address), r = e.record, answer = read(address)
    const refs:Record<string,Item> = Object.create(null)
    const p:Page = {...item(address),...answer,refs,
      file:e.file,record:r,files:[...e.files],usedBy:[...e.usedBy],restsOn:[...e.rests]}
    const {title,file,written} = answers.handbook().find(h => h.id === workflowOf(e.kind)) ?? {}
    if (e.kind === "workspace") { start(p); p.handbook = answers.handbook(); return p }
    if (written) p.workflow = {title:title!,file:file!}
    if (latest && ["setting","right"].includes(e.kind)) p.answer = view(latest.address).who(address)
    if (e.owner && e.owner !== address && w.entries.has(e.owner)) p.owner = item(e.owner)
    const ref = (id:string) => refs[id] ??= item(id)
    const args = (subject:Entry) => [...subject.rests].flatMap(id => {
      const a = w.get(id)
      if (a.kind !== "argument" || a.record.conclusion !== subject.address) return []
      const record:Argument = a.record
      for (const key of record.evidence) if (w.entries.has(key)) refs[key] = judged(key)
      for (const s of record.assumptions) {
        if (s.shared && w.entries.has(s.shared)) ref(s.shared).summary = w.get(s.shared).record.statement
        if (s.source && w.entries.has(s.source)) ref(s.source)
      }
      return [{...judged(id),record}]
    })
    if (e.kind === "dossier") {
      const found = p.restsOn.map(id => w.get(id).kind).filter(k => evidence.has(k) && k !== "rule")
      p.kinds = found.reduce((n:Record<string,number>,k) => ({...n,[k]:(n[k] ?? 0)+1}),{})
      if (tab === "evidence") p.evidence = p.restsOn.filter(id => evidence.has(w.get(id).kind)).map(judged)
      else if (tab !== "authority") p.sections = r.sections.filter((k:string) => w.entries.has(address+"/"+k)).map((k:string) => contents(address+"/"+k))
      p.restsOn = []
    } else if (e.kind === "section") {
      p.sections = [contents(address)]
      p.record = {title:r.title}
    } else if (e.kind === "property") p.arguments = args(e)
    else if (e.kind === "argument") p.arguments = w.entries.has(r.conclusion) ?
      args(w.get(r.conclusion)).filter(a => a.address === address) : [{...judged(address),record:r}]
    else if (e.kind === "behavior") {
      const b:Behavior = r
      p.arguments = []
      for (const c of b.claims) {
        const id = address + "/claims/" + c.id
        refs[id] = judged(id)
        p.arguments.push(...args(w.get(id)))
        for (const use of c.evidence) {
          const key = e.owner + "/" + use.from, source = w.entries.get(key)
          if (!source) continue
          const row = refs[key] ??= judged(key)
          if (source.kind === "rule") row.code = project(key).spec + "#" + source.record.lines
          if (source.kind === "search") row.code = source.record.spec
          if (source.kind === "proof") row.code = [...source.files].find(name => name.endsWith("/"+source.record.module+".lean"))
          if (use.at) {
            const code = citation(w,source,use.at)
            if (code) refs[key + "@" + use.at] = {...row,code}
          }
        }
      }
      const links = b.links ?? []
      const neighbors = (from:"from"|"to",to:"from"|"to") => (p.related ?? []).filter(id =>
        (w.get(id).record.links ?? []).some((other:Link) => links.some(l => l[from] === other[to]))).map(item)
      p.before = neighbors("from","to")
      p.after = neighbors("to","from")
    }
    if (e.kind === "rule") {
      const {rules,...details} = project(address)
      p.project = details
    }
    if (e.kind === "argument" && w.entries.has(r.conclusion)) ref(r.conclusion)
    if (e.kind === "project") for (const rule of r.rules) ref(e.owner + "/rule/" + r.id + "/" + rule.name)
    const receipt = p.standing?.receipt
    if (receipt) {
      p.last = w.get(receipt).record
      if (e.kind === "rule" && p.last?.rules) p.last = {...p.last,rules:p.last.rules.filter(row => row.name === r.name)}
    }
    if (e.kind === "receipt") p.last = r
    if (p.search) for (const path of p.search.paths) {
      const {path:name,hash} = path.trace
      if (!p.last?.outputs.some(o => o.path === name && o.hash === hash) || name.split("/").some(s => s.startsWith("."))) continue
      try {
        const text = readText(w.root,name)
        if (bytes(text) === hash) path.actions = JSON.parse(text).slice(1).map((frame:{action:string}) => frame.action)
      } catch { /* Keep the saved result visible when its trace is absent. */ }
    }
    for (const id of [...p.usedBy,...p.restsOn]) ref(id)
    return p
  }

  function directory(reading?:string, owner?:string):Directory {
    if (owner && w.get(owner).kind !== "dossier") throw Error("Choose a dossier.")
    const selected = reading || latest?.address || chain[0]?.address
    const r:Reading | undefined = selected ? w.get(selected).record : undefined
    if (selected && !w.readings.has(selected)) throw Error("Choose a chain reading.")
    const called = selected ? names(w,w.readings.get(selected)!) : undefined
    function setting(id:string) {
      const d = w.index.settings.get(id.replace("/authority/","/"))!
      if (selected) return {meaning:d.meaning,...view(selected).line(d.id)}
      const caller = (id:string) => id === "anybody" ? "Anyone" : id === "self" ? "The holder" : w.index.rights.get(id)!.title
      const by = new Map<string,{waits:Set<string>,conditional:boolean}>()
      for (const setter of d.set) {
        const prior = setter.after && w.index.acts.get(setter.after)
        const waits = [prior && prior.waits,setter.waits].flatMap(v => v ? [w.index.settings.get(v.setting)!.title] : [])
        for (const id of prior ? prior.by : setter.by) {
          const row = by.get(id) ?? {waits:new Set<string>(),conditional:false}
          row.waits.add(waits.join(" then "))
          row.conditional ||= !!(setter.needs || setter.after)
          by.set(id,row)
        }
      }
      const changes = [...by].map(([id,{waits,conditional}]) => ({who:caller(id),conditional,
        wait:waits.size > 1 && waits.has("") ? "Depends on the function" : [...waits].join(" or ")}))
      return {meaning:d.meaning,changes}
    }
    const list = (kind:"setting"|"act"|"right") => entries.filter(e => e.kind === kind && (!owner || e.owner === owner)
      && w.index[`${kind}s`].has(e.address.replace("/authority/","/")))
      .map(e => ({...item(e.address),category:e.record.kind,owner:w.entries.get(e.owner)?.record.title ?? e.owner,
        ...kind === "setting" && setting(e.address)}))
    const accounts = r ? [...new Set([...Object.keys(r.accounts),...Object.keys(r.contracts),...r.holders.map(h => h.who),
      ...Object.values(r.accounts).flatMap(a => a.modules ?? [])])].filter(id => !id.endsWith(":anybody"))
      .map(id => ({id,name:called?.get(id),kind:r.accounts[id]?.kind ?? (r.contracts[id] ? "contract" : "Not read")})) : []
    return {readings:chain,selected,accounts,people:selected ? view(selected).deciders(owner) : [],settings:list("setting"),rights:list("right"),acts:list("act"),
      requirements:entries.filter(e => e.kind === "requirement").map(e => item(e.address))}
  }

  function find(words:string[]):Found {
    return answers.matches(words,item)
  }
  return {page,directory,find,chain}
}

export function source(w:Workspace, ref:string, full = false):Source {
  const [name,range,...rest] = ref.split("#")
  const match = range?.match(/^L(\d+)(?:-L(\d+))?$/)
  const entries = [...w.entries.values()]
  const output:Artifact | undefined = entries.filter(e => e.kind === "receipt")
    .flatMap(e => e.record.outputs).find(o => o.path === name)
  if (rest.length || range !== undefined && !match || !name ||
      !output && !isHandbook(name) && !w.reviewFiles.has(name) && !entries.some(e => e.files.has(name) || e.file === name))
    throw Error("This file is not a cited input.")
  const lines = sourceLines(w,name,output)
  const start = Number(match?.[1] ?? 1), end = Number(match?.[2] ?? start)
  if (start < 1 || end < start || end > lines.length) throw Error("The cited lines are outside the file.")
  const first = full ? 1 : Math.max(1,start - 12)
  return {start,end:match ? end : 0,first,total:lines.length,lines:lines.slice(first-1,full ? undefined : Math.max(100,end+12))}
}

// Callers first restrict the name to files listed by the selected records.
export function sourceLines(w:Workspace,name:string,output?:Artifact) {
  const path = w.path(name)
  const cached = name.startsWith("@") && /^dossiers\/\.scratch\/sources\/[a-f0-9]{64}$/.test(path)
  if (!cached && path.split("/").some(p => p.startsWith("."))) throw Error("Hidden files are unavailable.")
  const left = w.inputs.leftOut[path]
  if (left) throw Error("This copy leaves the file out. It has "+(left.size/1e6).toLocaleString("en-US",{maximumFractionDigits:1})+" MB. Read it in the repository.")
  const data = raw(w.root,path)
  if (output && bytes(data) !== output.hash) throw Error("The output has changed since the run.")
  if (name.startsWith("@") && bytes(data) !== w.pins[name.slice(1).split("/")[0]].files[name.slice(name.indexOf("/")+1)])
    throw Error("The file differs from its pinned source.")
  if (!isUtf8(data)) throw Error("This file is not text.")
  return data.toString().replace(/\r?\n$/,"").split(/\r?\n/)
}
