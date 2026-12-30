import { catalog as authorityIndex, type Index } from "./authority.ts"
import { connectReading } from "./readings.ts"
import type { Reading } from "./records/reading.ts"
import { realpathSync } from "node:fs"
import { basename, dirname, join } from "node:path"
import type { Attack, Review, Reviews } from "./records/review.ts"
import { receiptName } from "./records/receipt.ts"
import * as records from "./records.ts"
import { check, requireThat } from "./schema.ts"
import { digest, order, read } from "./files.ts"
import { Inputs } from "./inputs.ts"
import type { Pin } from "./records/sources.ts"
import type { Authority } from "./records/authority.ts"
import type { Unit } from "./records/workspace.ts"

export type Entry = {
  address: string, kind: string, record: any, file: string, dir: string, owner: string,
  rests: Set<string>, usedBy: Set<string>, files: Set<string>, problems: string[]
}

type Issue = {file:string, address:string, owner:string, reasons:string[]}
const message = (error:unknown) => error instanceof Error ? error.message : String(error)

export class Workspace {
  mistakes:Issue[] = []
  // A broken file can keep many addresses open. Report its repair only once.
  affected = new Map<string,Set<Issue>>()
  skipped = new Map<string,Issue>()
  brokenFiles = new Map<string,Issue>()
  report(file:string, address:string, owner:string, reason:string) {
    const issue = {file,address,owner:owner || "workspace",reasons:[reason]}
    this.mistakes.push(issue)
    return issue
  }
  affect(e:Entry, cause:Issue, reason = cause.file + ". " + cause.reasons[0]) {
    if (!e.problems.includes(reason)) e.problems.push(reason)
    let causes = this.affected.get(e.address)
    if (!causes) this.affected.set(e.address,causes = new Set())
    causes.add(cause)
  }
  problem(e:Entry, reason:string) {
    if (e.problems.includes(reason)) return
    const previous = this.affected.get(e.address)
    const issue = previous && [...previous].find(i => i.file === e.file && i.address === e.address)
    if (issue) issue.reasons.push(reason)
    this.affect(e,issue ?? this.report(e.file,e.address,e.owner,reason),reason)
  }
  missing(id:string) {
    for (let key = id; key; key = key.slice(0,Math.max(0,key.lastIndexOf("/")))) {
      const issue = this.skipped.get(key)
      if (issue) return issue
    }
    // Without the outline the collection paths and reading directory are unknown.
    if (!/^(sources|properties|assumptions|components|guidance|requirements)(\/|$)/.test(id))
      return this.skipped.get("workspace")
  }
  missingSources = new Set<string>()
  root: string
  entries = new Map<string, Entry>()
  authority: Record<string, Authority> = Object.create(null)
  index!:Index
  readings = new Map<string,Reading>()
  names:Record<string,string> = Object.create(null)
  units = new Map<string,Unit>()
  pins: Record<string, Pin> = Object.create(null)
  hashes = new Map<string, string>()
  checked = new Map<string, string>()
  // Large native files are hashed when a receipt or review selects them.
  // Check availability once per load, including missing source checkouts.
  sourceProblem(name:string, lines:boolean) {
    const problem = this.checked.get(name)
    if (problem !== undefined && (problem || !lines || this.lines.has(name) || this.missingSources.has(name))) return problem
    try {
      if (lines || name.startsWith("@")) this.hash(name,lines)
      else requireThat(this.inputs.isFile(name),"Supply the file " + name)
      this.checked.set(name,"")
      return ""
    } catch (err) {
      const reason = message(err)
      this.checked.set(name,reason)
      return reason
    }
  }
  // One fingerprint of all deployments and authority records with the code that
  // they cite. An answer about authority can rest on any of them.
  private setup = ""
  authorityHash() {
    if (!this.setup) {
      const rows = [...this.entries.values()].filter(e => ["deployment","contract","right","setting","act"].includes(e.kind))
        .map(e => [e.address,digest(e.record),...[...e.files].sort(order).map(name => name+" "+this.hash(name))])
      // An answer calls accounts by their agreed names.
      this.setup = digest([...rows.sort((a,b) => order(a[0],b[0])),["names",digest([this.names,[...this.units]])]])
    }
    return this.setup
  }
  // A program with every file of the repository that it imports.
  private imported = new Map<string,string[]>()
  imports(program:string) {
    const known = this.imported.get(program)
    if (known) return known
    const files = new Set<string>()
    const follow = (file:string) => {
      if (files.has(file)) return
      files.add(file)
      if (!/\.[cm]?[jt]s$/.test(file) || !this.inputs.has(file)) return
      for (const [,path] of read(this.root,file).matchAll(/\b(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g))
        follow(join(dirname(file),path))
    }
    follow(program)
    this.imported.set(program,[...files])
    return [...files]
  }
  lines = new Map<string, number>()
  receipts = new Map<string, Entry[]>()
  reviews = new Map<string, Review>()
  attacks = new Map<string, Attack>()
  reviewFiles = new Map<string, Reviews>()
  participants = new Map<string, Set<string>>()
  // Hosts can supply the builder's tool identities without probing the runtime.
  tool(_name:string,probe:() => string) { return probe() }
  inputs:Inputs
  constructor(root: string, previous?:Inputs) {
    this.root = realpathSync(root)
    this.inputs = new Inputs(this.root,previous)
  }
  get(address: string) {
    const entry = this.entries.get(address)
    if (!entry) {
      const issue = this.missing(address)
      throw Error(issue ? issue.file+". "+issue.reasons[0] : "Choose an existing address. Cannot find " + address)
    }
    return entry
  }
  private pinned(ref:string) {
    const slash = ref.indexOf("/")
    const pin = this.pins[ref.slice(1,slash)], file = ref.slice(slash+1)
    requireThat(pin && Object.hasOwn(pin.files,file), "Add the missing source pin for " + ref)
    const hash = pin.files[file], checkout = pin.checkout && pin.checkout + "/" + file
    const cache = "dossiers/.scratch/sources/" + hash
    const path = checkout && this.inputs.has(checkout) ? checkout : this.inputs.has(cache) ? cache : undefined
    return {hash,path}
  }
  path(ref:string) {
    if (!ref.startsWith("@")) return ref
    const {path} = this.pinned(ref)
    requireThat(path,"The code for "+ref+" is not on this computer. Supply the pinned file.")
    return path
  }
  hash(ref: string, countLines = false) {
    const cached = this.hashes.get(ref)
    if (cached && (!countLines || this.lines.has(ref) || this.missingSources.has(ref))) return cached
    const pin = ref.startsWith("@") ? this.pinned(ref) : undefined
    if (pin && !pin.path) {
      this.missingSources.add(ref)
      this.hashes.set(ref,pin.hash)
      return pin.hash
    }
    const {hash,lines} = this.inputs.digest(pin?.path ?? ref,countLines)
    if (pin) requireThat(pin.hash === hash, "Restore the pinned bytes of " + ref)
    if (lines !== undefined) this.lines.set(ref,lines)
    this.hashes.set(ref, hash)
    return hash
  }
}

export function load(root: string, previous?:Inputs) {
  const w = new Workspace(root,previous)
  const wf = "dossiers/workspace.json", sf = "dossiers/sources.json"
  let owner = "", dir = "dossiers"
  function fail(file:string, ids:string[], err:unknown) {
    const detail = message(err)
    const why = detail.startsWith(file) ? detail.slice(file.length).replace(/^\s*\.?\s*/,"") : detail
    const issue = w.report(file,ids.length === 1 ? ids[0] : owner || "workspace",owner,
      why.replace(/^has invalid JSON\. (?:Syntax)?Error: /,"Fix the invalid JSON. "))
    w.brokenFiles.set(file,issue)
    for (const id of ids) w.skipped.set(id,issue)
    const parent = w.entries.get(owner || "workspace")
    if (parent) w.affect(parent,issue)
    return issue
  }
  function data<T>(file:string, parse:(v:unknown,file:string) => T, ids:string[], optional=false) {
    try {
      if (optional && !w.inputs.has(file)) return
      return w.inputs.record(file,parse)
    } catch (err) { fail(file,ids,err) }
  }
  function list(path:string) {
    try { return w.inputs.list(path) }
    catch (err) { fail(path,[],err); return [] }
  }
  const containsRecords = (path:string):boolean => list(path).some(item =>
    item.isDirectory() ? containsRecords(path+"/"+item.name) : /\.(json|ya?ml|jsonl)$/.test(item.name))
  const files = (path:string, receipts=false) => list(path).flatMap(item => {
    if (receipts && item.name === "data" && item.isDirectory()) return []
    if (item.isDirectory() && !containsRecords(path+"/"+item.name)) return []
    if (item.isFile() && /\.(md|mjs|ts|js)$/.test(item.name)) return []
    if (item.isFile() && item.name.endsWith(".json")) return [item.name.slice(0,-5)]
    fail(path+"/"+item.name,[],"Keep only JSON records here.")
    return []
  })
  function add(address:string, kind:string, record:any, file:string, parent?:string) {
    try { check("address",address,file+" "+address) }
    catch (err) { fail(file,[address],err); return }
    const other = w.entries.get(address)
    if (other) {
      const issue = w.report(file,address,owner,"Rename the duplicate "+address+" also in "+other.file)
      w.affect(other,issue)
      return
    }
    const e:Entry = {address,kind,record,file,dir,owner,rests:new Set(),usedBy:new Set(),files:new Set(),problems:[]}
    w.entries.set(address,e)
    if (parent) w.entries.get(parent)?.rests.add(address)
    return e
  }
  function attempts() {
    const path = dir+"/receipts"
    for (const id of files(path,true)) {
      const file = path+"/"+id+".json", address = "receipts/"+(owner ? owner+"/" : "")+id
      const record = data(file,records.receipt,[address])
      if (record) {
        try {
          const reading = record.setup?.reading ?? record.options[1]
          requireThat(id === receiptName(record.subject,reading),"Match the receipt name to "+record.subject+".")
          add(address,"receipt",record,file)
        } catch (err) { fail(file,[address],err) }
      }
      const issue = w.brokenFiles.get(file)
      if (issue) {
        const subject = owner ? owner+"/"+id.replace("-","/") : id.replace(/^requirement-/,"requirements/").split("@")[0]
        const e = w.entries.get(subject)
        if (e) w.affect(e,issue)
      }
    }
    const file = dir+"/reviews.json", book = data(file,records.reviews,[],true)
    if (book) w.reviewFiles.set(file,book)
    const folder = dir+"/reviews"
    try { if (w.inputs.has(folder)) fail(folder,[],"Keep judgments in reviews.json.") }
    catch (err) { fail(folder,[],err) }
  }
  function outlined(ids:string[] | undefined, found:string[], parent:string, prefix:string) {
    if (!ids) return found
    const wanted = new Set<string>(), got = new Set(found)
    const entry = w.get(parent)
    for (const key of ids) {
      if (wanted.has(key)) w.problem(entry,"Remove the duplicate entry "+key)
      wanted.add(key)
      if (!got.has(key)) {
        const id = prefix+key, issue = w.report(entry.file,id,entry.owner,"Add the missing record for "+id)
        w.skipped.set(id,issue)
        w.affect(entry,issue)
      }
    }
    for (const key of found) if (!wanted.has(key)) {
      w.problem(entry,"Add "+prefix+key+" to the reading order")
      wanted.add(key)
    }
    return [...wanted].filter(key => got.has(key))
  }

  if (!w.inputs.has(wf)) fail(wf,["workspace"],"This folder has no such file. Go to the root of your project, name it with --root, or start one with dossier new.")
  const config = data(wf,records.workspace,["workspace"],true)
  if (config) add("workspace","workspace",config,wf)
  for (const [id,called] of Object.entries(config?.names && data(config.names,records.names,["workspace"]) || {})) {
    w.names[id] = typeof called === "string" ? called : called.name
    if (typeof called !== "string") w.units.set(id,{unit:called.unit,decimals:called.decimals})
  }
  const sources = data(sf,records.sources,["sources"])
  if (sources) {
    add("sources","sources",sources,sf,"workspace")
    Object.assign(w.pins,sources.sources)
    for (const [name,pin] of Object.entries(w.pins)) add("sources/"+name,"pin",pin,sf,"sources")
  }
  for (const kind of ["property","assumption","guidance","component","requirement","reading"] as const) {
    const group = kind === "property" ? "properties" : kind === "guidance" ? kind : kind+"s"
    const folder = kind === "reading" && config?.readings || "dossiers/"+group
    let keys = files(folder)
    if (kind === "property" || kind === "assumption")
      keys = outlined(config?.[kind === "property" ? "properties" : "assumptions"].flatMap(t => t.children),keys,"workspace",group+"/")
    for (const key of keys) {
      const file = folder+"/"+key+".json", address = group+"/"+key
      const record = data<ReturnType<typeof records[typeof kind]>>(file,records[kind],[address])
      if (!record || !add(address,kind,record,file,"workspace")) continue
      if ("operations" in record) for (const op of record.operations) add(address+"/operations/"+op.name,"operation",op,file,address)
    }
  }
  attempts()

  const locations = new Map<string,string>()
  for (const pattern of config?.collections ?? []) {
    let dirs = [""]
    for (const part of pattern.split("/")) dirs = dirs.flatMap(dir => {
      const prefix = dir ? dir+"/" : ""
      return part === "*" ? list(dir).filter(d => d.isDirectory()).map(d => prefix+d.name) : [prefix+part]
    })
    for (const folder of dirs) for (const item of list(folder)) {
      if (!item.isDirectory()) continue
      const path = folder+"/"+item.name, file = path+"/dossier.json"
      try {
        if (!w.inputs.has(file)) continue
        check("owner",item.name,path)
        requireThat(!locations.has(item.name),"Choose a unique dossier name or remove the overlap with "+locations.get(item.name))
        locations.set(item.name,path)
      } catch (err) { fail(file,[],err) }
    }
  }
  function names(groups:NonNullable<typeof config>["groups"]):string[] {
    return groups.flatMap(g => g.dossiers ?? names(g.groups!))
  }
  for (owner of outlined(config && names(config.groups),[...locations.keys()],"workspace","")) {
    dir = locations.get(owner)!
    const file = dir+"/dossier.json", d = data(file,records.dossier,[owner])
    if (d) add(owner,"dossier",d,file,"workspace")
    for (const deployment of d?.deployments ?? []) add(owner+"/deployments/"+deployment.id,"deployment",deployment,file,owner)
    for (const id of outlined(d?.sections,files(dir+"/behaviors"),owner,owner+"/")) {
      const f = dir+"/behaviors/"+id+".json", addr = owner+"/"+id, section = data(f,records.section,[addr])
      if (!section || !add(addr,"section",section,f,owner)) continue
      for (const b of section.behaviors) {
        const a = addr+"/"+b.id
        if (add(a,"behavior",b,f,addr)) for (const c of b.claims) add(a+"/claims/"+c.id,"claim",c,f,a)
      }
    }
    const authority = dir+"/authority.json", evidence = dir+"/evidence.json", searches = dir+"/searches.json"
    const projects = dir+"/certora/projects.json", args = dir+"/arguments.json"
    const doc = data(authority,records.authority,[owner+"/authority"],true)
    if (doc) {
      w.authority[owner] = doc
      for (const key of ["contracts","rights","settings","acts"] as const)
        for (const v of doc[key]) add(owner+"/authority/"+v.id,key.slice(0,-1),v,authority,owner)
    }
    const items = data(evidence,records.evidence,["run","calculation","proof"].map(kind => owner+"/"+kind),true)
    for (const e of items?.evidence ?? []) add(owner+"/"+e.kind+"/"+e.id,e.kind,e,evidence,owner)
    for (const s of data(searches,records.searches,[owner+"/search"],true)?.searches ?? [])
      add(owner+"/search/"+s.id,"search",s,searches,owner)
    for (const p of data(projects,records.projects,[owner+"/project",owner+"/rule"],true)?.projects ?? []) {
      const a = owner+"/project/"+p.id
      if (add(a,"project",p,projects,owner))
        for (const r of p.rules) add(owner+"/rule/"+p.id+"/"+r.name,"rule",r,projects,owner)?.rests.add(a)
    }
    for (const a of data(args,records.arguments,[],true)?.arguments ?? []) {
      const addr = a.conclusion+"/arguments/"+a.id
      if (add(addr,"argument",a,args,owner))
        for (const s of a.assumptions) add(addr+"/assumptions/"+s.id,"localAssumption",s,args,addr)
    }
    attempts()
  }
  for (const [file,book] of w.reviewFiles) {
    const dir = dirname(file), owner = dir === "dossiers" ? "" : basename(dir)
    function belongs(id:string) {
      const e = w.entries.get(id)
      if (e?.dir === dir) return true
      if (!e && (w.missing(id) || id.includes("/arguments/") && w.brokenFiles.has(dir+"/arguments.json"))) return false
      const issue = w.report(file,id,owner,e ? "Store the judgment beside "+id : "Correct the judgment address or restore "+id)
      if (e) w.affect(e,issue)
      return false
    }
    for (const [id,row] of Object.entries(book.read ?? {})) if (belongs(id)) w.reviews.set(id,row)
    for (const [id,row] of Object.entries(book.attacked ?? {})) if (belongs(id)) {
      let valid = true
      for (const run of row.runs) if (w.entries.get(run)?.kind !== "run") {
        valid = false
        const cause = w.missing(run) ?? w.report(file,id,owner,"Name the independent test. Check "+run)
        w.affect(w.get(id),cause)
      }
      if (valid) w.attacks.set(id,row)
    }
  }
  connect(w)
  for (const list of w.receipts.values())
    list.sort((a,b) => Date.parse(b.record.time)-Date.parse(a.record.time) || order(b.address,a.address))
  indexReadings(w)
  // These inputs contribute to the answer even without a saved comparison.
  for (const [id,causes] of w.affected) {
    const e = w.get(id)
    if (!["reading","operation","localAssumption"].includes(e.kind)) continue
    for (const user of e.usedBy) {
      const next = w.get(user)
      if (["operation","search","argument","run","calculation","proof","receipt"].includes(next.kind))
        for (const cause of causes) w.affect(next,cause)
    }
  }
  w.inputs.prior = undefined
  return w
}

function connect(w: Workspace) {
  const pinProblems = new Map<string,Issue>()
  for (const e of w.entries.values()) {
    const r = e.record
    const problem = (reason:string) => w.problem(e,reason)
    const link = (id?:string, kind?:string) => {
      if (!id) return
      const target = w.entries.get(id)
      if (!target || kind && kind !== target.kind) {
        const cause = !target && w.missing(id)
        if (cause) w.affect(e,cause)
        else problem("Supply the referenced "+(kind ?? "record")+" "+id)
        return
      }
      e.rests.add(id)
      return target
    }
    function checkLines(name:string, range:string) {
      const lines = w.lines.get(name)
      if (lines === undefined) return
      const [lo,hi=lo] = range.slice(1).split("-L").map(Number)
      if (lo > hi || hi > lines) problem("Correct the line range in "+name+"#"+range)
    }
    function source(ref?:string) {
      if (!ref) return
      const [name,range] = ref.split("#")
      e.files.add(name)
      if (name.startsWith("@")) {
        const pin = link("sources/"+name.slice(1,name.indexOf("/")),"pin")
        if (!pin) return
        if (!Object.hasOwn(pin.record.files,name.slice(name.indexOf("/")+1))) return problem("Pin the file "+name)
        const cause = pinProblems.get(name)
        if (cause) return w.affect(e,cause)
      }
      const why = w.sourceProblem(name,!!range || e.kind === "project" && ref === r.spec)
      if (why) return problem(why)
      if (range) checkLines(name,range)
    }
    const auth = (id: string | undefined, kind: string) => {
      if (id && !["anybody","self"].includes(id)) link((id.includes("/") ? id : e.owner+"/"+id).replace(/\[[^[\]\s]+\]$/,"").replace("/","/authority/"),kind)
    }
    for (const g of r.guidance && ["behavior","dossier"].includes(e.kind) ? r.guidance : []) link(g,"guidance")
    switch (e.kind) {
      case "pin":
        for (const file of Object.keys(r.files)) {
          const ref = "@"+basename(e.address)+"/"+file
          const why = w.sourceProblem(ref,true)
          if (why) {
            const issue = w.report(e.file,e.address,e.owner,why)
            pinProblems.set(ref,issue)
            w.affect(e,issue)
          }
        }
        break
      case "behavior":
        r.sources.forEach(source)
        for (const relation of r.links ?? []) for (const p of [relation.from,relation.to]) {
          if (!w.participants.has(p)) w.participants.set(p,new Set())
          w.participants.get(p)!.add(e.address)
        }
        break
      case "claim":
        for (const use of r.evidence) link(e.owner + "/" + use.from)
        break
      case "argument": {
        const conclusion = link(r.conclusion)
        e.rests.delete(r.conclusion)
        conclusion?.rests.add(e.address)
        for (const id of r.evidence) {
          const target = link(id)
          if (target && target.kind !== "claim" && (target.owner !== e.owner ||
            !["proof","run","calculation","rule","search"].includes(target.kind))) problem("Cite a claim or local evidence for "+id)
        }
        break
      }
      case "localAssumption": link(r.shared,"assumption"); link(r.source); break
      case "property": for (const ref of r.see ?? []) link(ref.address); break
      case "guidance": r.sources.forEach(source); for (const id of r.references) link(id); break
      case "component": source(r.source); break
      case "operation":
        for (const id of r.claims ?? []) link(id,"claim")
        for (const step of r.steps ?? []) link(step.via,"operation")
        source(w.get(e.address.split("/operations/")[0]).record.source)
        break
      case "search":
        source(r.spec); source(r.extension); source(r.start.trace)
        r.start.files?.forEach(source)
        link(r.start.reading,"reading")
        for (const id of r.start.requirements ?? []) link(id,"requirement")
        for (const s of r.steps) {
          const op = link(s.operation,"operation")
          for (const c of s.calls ?? []) {
            link(c.claim,"claim")
            if (op?.record.calls && !op.record.calls.includes(c.function))
              problem("Name " + c.function + " in the calls of " + s.operation)
          }
        }
        for (const p of r.replays) link(p.run,"run")
        for (const id of w.attacks.get(e.address)?.runs ?? []) link(id,"run")
        break
      case "run": case "proof": case "calculation":
        r.files.forEach(source)
        r.tools?.forEach(source)
        for (const id of r.readings ?? []) link(id,"reading")
        break
      case "project":
        source(r.config); source(r.spec); source(r.source); r.dependencies?.forEach(source)
        break
      case "rule":
        checkLines(w.get(e.owner+"/project/"+e.address.split("/")[2]).record.spec,r.lines)
        for (const id of r.requires ?? []) link(dirname(e.address)+"/"+id,"rule")
        break
      case "requirement": link(r.property,"property"); w.imports("dossiers/"+r.ask.split("#")[0]).forEach(source); break
      case "deployment": {
        auth(r.contract,"contract")
        if (r.contract) {
          const owner = r.contract.split("/")[0]
          if (!w.entries.has(owner) && w.missing(owner)) w.affect(e,w.missing(owner)!)
        }
        break
      }
      case "contract": source(r.source); break
      case "act": case "right": case "setting":
        auth(r.id.split(".")[0],"contract")
        source(r.asked)
        auth(r.same_as?.right,"right")
        for (const change of [r,...r.given ?? [],...r.taken ?? [],...r.set ?? []]) {
          source(change.at)
          for (const id of change.by ?? []) auth(id,"right")
          auth(change.after,"act"); auth(change.waits?.setting,"setting"); auth(change.carries,"contract")
        }
        for (const c of r.used_by ?? []) source(c.at)
        for (const s of r.sets ?? []) auth(s.setting,"setting")
        break
      case "reading":
        r.files.forEach(source); source(r.plan); r.receipts?.forEach(source)
        link(r.base,"reading")
        for (const id of Object.values(r.contracts)) auth(String(id),"contract")
        for (const row of [...r.holders,...r.complete,...r.no,...r.values]) {
          auth(row.right ?? row.setting,row.right ? "right" : "setting")
          if (r.contracts[row.on] !== (row.right ?? row.setting).split(".")[0]) problem("Bind "+row.on+" to its contract")
        }
        break
      case "receipt": {
        const subject = link(r.subject)
        for (const out of r.outputs) {
          try { w.inputs.has(out.path) }
          catch (err) { problem(message(err)) }
        }
        if (r.setup) link(r.setup.reading,"reading")
        if (subject) {
          if (subject.owner !== e.owner) {
            const issue = w.report(e.file,e.address,e.owner,"Store this file beside "+r.subject)
            w.affect(e,issue)
            w.affect(subject,issue)
          }
          else {
            const list = w.receipts.get(r.subject) ?? []
            list.push(e)
            w.receipts.set(r.subject,list)
          }
        }
        for (const i of r.inputs) {
          if (i.kind === "record" && w.entries.has(i.name)) e.rests.add(i.name)
          if (i.kind === "file") e.files.add(i.name)
        }
        break
      }
    }
  }
  const done = new Set<string>(), visiting = new Set<string>()
  function visit(e: Entry) {
    if (done.has(e.address)) return
    if (visiting.has(e.address)) {
      const issue = w.report(e.file,e.address,e.owner,"Break circular support at "+e.address)
      let inside = false
      for (const id of visiting) {
        if (id === e.address) inside = true
        if (inside) w.affect(w.get(id),issue)
      }
      return
    }
    visiting.add(e.address)
    for (const id of e.rests) {
      const other = w.get(id)
      if (["claim","argument","localAssumption","operation","reading"].includes(other.kind)) visit(other)
    }
    visiting.delete(e.address)
    done.add(e.address)
  }
  for (const e of w.entries.values()) {
    for (const id of e.rests) w.get(id).usedBy.add(e.address)
    if (["claim","operation","reading"].includes(e.kind)) visit(e)
    const book = w.brokenFiles.get(e.dir+"/reviews.json")
    if (book && ["argument","claim","search","calculation","proof","run","project","requirement"].includes(e.kind))
      w.affect(e,book)
  }
}

// Keep an incomplete definition out of authority answers, including routes
// through it. A reading can still use independent definitions.
function indexReadings(w:Workspace) {
  const unavailable = new Map<string,Issue>()
  const groups = ["contracts","rights","settings","acts"] as const
  // The records were checked against the schema when they were loaded.
  w.index = authorityIndex(w.authority,(id,err) => {
    if (!id.includes("/")) {
      const file = [...w.entries.values()].find(e => e.owner === id && e.file.endsWith("/authority.json"))!.file
      const issue = w.report(file,id+"/authority",id,"Correct the authority record. "+message(err))
      for (const group of groups) for (const row of w.authority[id][group])
        unavailable.set(id+"/authority/"+row.id,issue)
    } else {
      const e = w.get(id)
      const issue = w.affected.get(id)?.values().next().value ??
        w.report(e.file,id,e.owner,"Correct the definition. "+message(err))
      unavailable.set(id,issue)
    }
  },true)
  for (const [id,issue] of unavailable) {
    const e = w.get(id)
    w.affect(e,issue)
    for (const user of e.usedBy) {
      const next = w.get(user)
      if (["act","setting","right"].includes(next.kind) && !unavailable.has(user)) unavailable.set(user,issue)
      if (next.kind === "reading" || next.kind === "deployment") w.affect(next,issue)
    }
  }
  if (unavailable.size) {
    const usable = Object.fromEntries(Object.entries(w.authority).map(([name,doc]) => [name,
      Object.fromEntries(groups.map(group => [group,doc[group].filter(row => !unavailable.has(name+"/authority/"+row.id))]))]))
    w.index = authorityIndex(usable,undefined,true)
  }
  w.index.units = w.units
  const readings = [...w.entries.values()].filter(e => e.kind === "reading")
  for (const kind of ["observed","simulated"]) for (const e of readings) {
    if (e.record.kind !== kind || e.problems.length) continue
    const id = e.record.base, base = id && w.readings.get(id)
    if (id && !base && w.affected.has(id)) {
      for (const issue of w.affected.get(id)!) w.affect(e,issue)
      continue
    }
    try { w.readings.set(e.address,connectReading(w.index,e.record,base)) }
    catch (err) { w.problem(e,"Correct the reading. "+message(err)) }
  }
}
