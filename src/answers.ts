import { basename } from "node:path"
import { Judgments, reviewable, type Standing } from "./reviews.ts"
import type { Workspace,Entry } from "./workspace.ts"
import { folder, handbook, isHandbook, workflowFile, workflowOf, workflows } from "./handbook.ts"
import type { Workflow } from "./model.ts"

function headline(e:Entry) {
  const r = e.record
  return r.title ?? r.statement ?? r.says ?? r.note ?? r.because ?? r.name ?? e.address
}
// A relink reuses unchanged parsed records and their search text.
const bodies = new WeakMap<object,string>()
function bodyOf(record:object) {
  let text = bodies.get(record)
  if (text === undefined) {
    text = JSON.stringify(record).toLowerCase()
    bodies.set(record,text)
  }
  return text
}
export class Answers {
  w:Workspace
  judgments:Judgments
  constructor(w:Workspace) {
    this.w = w
    this.judgments = new Judgments(w)
  }
  read(address:string) {
    const w = this.w, e = w.get(address)
    const related = new Set<string>()
    for (const l of e.record.links ?? []) for (const p of [l.from,l.to])
      for (const id of w.participants.get(p) ?? []) if (id !== address) related.add(id)
    const standing = this.judgments.get(address)
    const receipt = standing.receipt && w.get(standing.receipt).record
    const applications = e.kind === "requirement" ? [...w.readings.keys()].map(reading => {
      const latest = this.judgments.attempt(e,reading)
      return {reading,receipt:latest?.address ?? null,result:latest?.record.note ?? "not read",
        standing:latest ? this.judgments.get(latest.address) : {is:"open",reasons:["Run the requirement for this reading."]}}
    }) : undefined
    const search = e.kind === "search" ? {
      scope:"The search describes the model. Check independent tests and replays before applying it to a contract.",
      targets:receipt?.targets ?? [],paths:this.judgments.paths(e),attacked:this.judgments.attack(e)
    } : undefined
    const inputs = e.kind === "rule" ? w.get(e.owner+"/project/"+address.split("/")[2]).files : e.files
    const missingSources = [...inputs].filter(name => w.missingSources.has(name))
    return {address,kind:e.kind,file:e.file,title:headline(e),record:e.record,restsOn:[...e.rests],
      usedBy:[...e.usedBy],files:[...e.files],related:[...related],...missingSources.length && {missingSources},standing,...search && {search},...applications && {applications}}
  }
  prepareSearch() {
    for (const e of this.w.entries.values()) bodyOf(e.record)
  }
  find(words:string[]) {
    return this.matches(words,id => this.read(id))
  }
  matches<T>(words:string[],project:(id:string) => T) {
    const query = words.join(" ").toLowerCase().trim()
    const terms = query.split(/\s+/)
    const score = (e:Entry) => {
      const id = e.address.toLowerCase(), title = headline(e).toLowerCase()
      const body = bodyOf(e.record)
      if (!terms.every(t => id.includes(t) || title.includes(t) || body.includes(t))) return 0
      if (id === query) return 100
      return (e.kind === "behavior" ? 12 : e.kind === "claim" ? 10 : 1) +
        terms.reduce((sum,t) => sum + (basename(id) === t ? 10 : title.includes(t) ? 6 : id.includes(t) ? 2 : 0),0)
    }
    const hits = [...this.w.entries.values()].map(e => ({e,rank:score(e)})).filter(h => h.rank)
      .sort((a,b) => b.rank-a.rank)
    return {words,answers:hits.map(h => project(h.e.address))}
  }
  verify(addresses:string[],list=false,showStanding=false,listMissing=false) {
    const checks = this.checks(addresses,list,showStanding,listMissing)
    for (;;) {
      const step = checks.next()
      if (step.done) return step.value
    }
  }
  private book?:Workflow[]
  handbook() {
    // The snapshot has to notice when one of these pages changes, and a copy has to bring them along.
    for (const id of ["README",...Object.keys(workflows)]) this.w.inputs.has(workflowFile(id))
    for (const d of this.w.inputs.list(folder)) if (isHandbook(folder+"/"+d.name)) this.w.inputs.isFile(folder+"/"+d.name)
    return this.book ??= handbook(this.w.root)
  }
  // Which kinds of work the project has not written down yet. This is advice and never a mistake.
  workflows() {
    const used = new Set([...this.w.entries.values()].map(e => workflowOf(e.kind)))
    return this.handbook().filter(h => (!h.written || h.open.length) && (["README","renew"].includes(h.id) || used.has(h.id)))
      .map(h => ({file:h.file,reasons:[h.written ? "Answer "+(h.open.length === 1 ? "one open question." : h.open.length+" open questions.") :
        "Write down how this project does it. Start with dossier new handbook."]}))
  }
  *checks(addresses:string[],list=false,showStanding=false,listMissing=false) {
    const w = this.w, scope = new Set(addresses.length ? addresses : w.entries.keys())
    const selected = new Set<typeof w.mistakes[number]>()
    const unknown:{address:string,reasons:string[],file?:undefined,owner?:undefined}[] = []
    if (addresses.length) for (const id of scope) {
      const e = w.entries.get(id)
      if (!e) {
        scope.delete(id)
        const issue = w.missing(id)
        if (issue) selected.add(issue)
        else unknown.push({address:id,reasons:["Choose an existing address. Cannot find "+id]})
        continue
      }
      for (const issue of w.affected.get(id) ?? []) selected.add(issue)
      for (const ref of e.rests) scope.add(ref)
      for (const x of this.w.receipts.get(id) ?? []) scope.add(x.address)
    }
    const mistakes = w.mistakes.filter(issue => !addresses.length || selected.has(issue) ||
      scope.has(issue.address) || scope.has(issue.owner))
    const missing = new Set<string>()
    const run = [], properties = []
    const standing:Record<string,Standing> = Object.create(null)
    const groups = new Map<string,string[]>()
    for (const id of scope) {
      yield
      const e = this.w.get(id), issue = {file:e.file,address:id,owner:e.owner || "workspace"}
      if (showStanding) standing[id] = this.judgments.get(id)
      if (addresses.length) {
        for (const name of e.files) if (w.missingSources.has(name)) missing.add(name)
        if (e.kind === "pin" && (addresses.includes(id) || scope.has("sources")))
          for (const file of Object.keys(e.record.files)) {
            const ref = "@"+basename(id)+"/"+file
            if (w.missingSources.has(ref)) missing.add(ref)
          }
      }
      if (e.kind === "property") {
        const answer = this.judgments.get(id)
        if (answer.is !== "holds") properties.push({...issue,...answer})
      }
      if (!reviewable.includes(e.kind)) continue
      const receipts = this.w.receipts.get(id) ?? []
      if (!["argument","claim"].includes(e.kind)) {
        if (!receipts.length) run.push({...issue,reasons:[e.kind === "requirement" ? "Ask setup for a reading." : "Save a receipt."]})
        for (const receipt of receipts) {
          const {reasons} = this.judgments.get(receipt.address)
          if (reasons.length) run.push({...issue,receipt:receipt.address,reasons})
        }
      }
      if (this.judgments.readByReader(id)) continue
      const owner = e.owner || "workspace"
      const group = groups.get(owner) ?? []
      group.push(id)
      groups.set(owner,group)
    }
    const unread = [...groups].map(([dossier,ids]) => ({dossier,count:ids.length,...list && {addresses:ids}}))
    const absent = addresses.length ? missing : w.missingSources
    const missingSources = {count:absent.size,...listMissing && {files:[...absent].sort()}}
    return {addresses,checked:scope.size,mistakes:[...mistakes,...unknown],missingSources,run,unread,properties,
      ...!addresses.length && {handbook:this.workflows()},
      ...showStanding && {standing}}
  }
}
