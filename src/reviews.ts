import { canonical, digest, json, read } from "./files.ts"
import { executionRecord } from "./execution.ts"
import { executableKinds, inspectReceipt } from "./receipts.ts"
import { searchInputs } from "./search.ts"
import type { Review } from "./records/review.ts"
import type { Entry, Workspace } from "./workspace.ts"

export type Standing = {
  is:"open"|"stands"|"read"|"holds"|"violated"
  reasons:string[]
  receipt?:string
  review?:Review & {current:boolean}
}
export const reviewable = [...executableKinds,"requirement","claim","argument"]
const same = (a:unknown,b:unknown) => canonical(a) === canonical(b)
const project = (e:Entry) => e.owner+"/project/"+e.address.split("/")[2]
const standing = (reasons:string[]):Standing => ({is:reasons.length ? "open" : "stands",reasons:[...new Set(reasons)]})

// A citation relies on these words, even if the provider has new inputs.
function words(w:Workspace,e:Entry) {
  const r = e.record
  const pick = (...keys:string[]) => Object.fromEntries(keys.filter(k => k in r).map(k => [k,r[k]]))
  switch (e.kind) {
    case "claim": return pick("statement","when","exception","gap")
    case "search": return {...pick("title","question","looks_for","bounds"),start:{description:r.start.description}}
    case "rule": {
      const {assumptions,limits} = w.get(project(e)).record
      return {title:r.title,assumptions,limits}
    }
    case "reading": return w.hash(e.file)
    case "property": return pick("statement","scope")
    case "assumption": return pick("statement")
    case "requirement": return pick("says")
    default: return pick("title","shows","assumptions","limits")
  }
}

// A measurement reports what a requirement found, whether it holds or fails. Another count needs another look.
const measures = (w:Workspace,a:{kind:string,source?:string}) => a.kind === "measurement" && w.entries.get(a.source ?? "")?.kind === "requirement"
function found(w:Workspace,id:string) {
  const last = w.receipts.get(id)?.[0]?.record, cases:{result:string}[] = last?.setup?.cases ?? []
  return {...words(w,w.get(id)) as object,answer:last?.note ?? null,...Object.fromEntries(["holds","fails","not read"].map(x => [x,cases.filter(c => c.result === x).length]))}
}

export function comparison(w:Workspace,e:Entry) {
  const r = e.record, below:Record<string,string> = Object.create(null)
  const cited:Record<string,unknown> = Object.create(null)
  function cite(id:string,value = words(w,w.get(id))) {
    cited[id] = value
    below[id] = typeof value === "string" ? value : digest(value)
  }
  if (e.kind === "claim") {
    for (const use of r.evidence) cite(e.owner+"/"+use.from)
  } else if (e.kind === "argument") {
    cite(r.conclusion)
    for (const id of r.evidence) cite(id)
    for (const a of r.assumptions) {
      if (a.shared) cite(a.shared)
      if (a.source) cite(a.source,measures(w,a) ? found(w,a.source) : undefined)
    }
  } else {
    const files = new Set<string>(r.files ?? e.files)
    if (e.kind === "search") searchInputs(w,e,files,[])
    for (const name of files) below[name] = w.hash(name)
    for (const id of r.readings ?? []) cite(id)
    if (r.start?.reading) cite(r.start.reading)
  }
  // Runner selection and runner bytes belong to the attempt alone.
  const {tools,...subject} = r
  return {words:digest(subject),below,cited}
}

export class Judgments {
  w:Workspace
  cache = new Map<string,Standing>()
  pending = new Set<string>()
  constructor(w:Workspace) { this.w = w }
  get(id:string):Standing {
    const known = this.cache.get(id)
    if (known) return known
    if (this.pending.has(id)) return standing(["Break circular support at "+id])
    this.pending.add(id)
    try {
      const result = this.evaluate(this.w.get(id))
      this.cache.set(id,result)
      return result
    } finally { this.pending.delete(id) }
  }
  readByReader(id:string) {
    const review = this.w.reviews.get(id)
    return review?.as === "reader" && review.judgment === "accept" && this.get(id).review?.current === true
  }
  attempt(e:Entry,reading?:string) {
    return this.w.receipts.get(e.address)?.find(x => !reading || (x.record.setup?.reading ?? x.record.options[1]) === reading)
  }
  attack(e:Entry) {
    const a = this.w.attacks.get(e.address)
    if (!a) return null
    return {...a,current:a.words === digest(executionRecord(e)) && a.runs.every(id => this.get(id).is !== "open")}
  }
  paths(e:Entry) {
    const targets = this.attempt(e)?.record.targets ?? []
    return targets.flatMap((t:any) => t.paths.map((p:any) => {
      const replay = e.record.replays.find((r:any) => r.path === p.trace.hash) ?? null
      const problem = replay ? !this.w.entries.has(replay.run) || this.get(replay.run).is === "open" ? "Repeat "+replay.run+"." :
        replayProblem(this.w,e.record,replay,p.trace.path) : "This path has no contract replay."
      return {...p,replay,matched:this.get(e.address).is !== "open" && !problem,...problem && {problem}}
    }))
  }
  applies(e:Entry) {
    if (e.problems.length || !this.attack(e)?.current || this.paths(e).some((p:any) => !p.matched)) return false
    for (const step of e.record.steps) for (const call of step.calls ?? [])
      if (this.get(call.claim).is === "open") return false
    for (const id of e.record.start.requirements ?? []) {
      const receipt = this.attempt(this.w.get(id),e.record.start.reading)
      if (!receipt || receipt.record.note !== "holds" || this.get(receipt.address).is === "open" ||
        this.w.reviews.get(id)?.judgment === "object") return false
    }
    return true
  }
  // An accepted argument can tie the answer of a model to what the contracts do.
  argued(e:Entry) {
    return [...e.rests].map(id => this.w.get(id)).some(a => a.kind === "argument" && a.record.conclusion === e.address &&
      a.record.role === "supports" && a.record.evidence.some((id:string) => !["search","proof"].includes(this.w.entries.get(id)?.kind ?? "search")) &&
      this.get(a.address).is !== "open")
  }
  property(e:Entry):Standing {
    const args = [...e.rests].map(id => this.w.get(id)).filter(a => a.kind === "argument" &&
      a.record.conclusion === e.address && a.record.role !== "qualifies")
    const active = args.filter(a => this.get(a.address).is !== "open")
    const support = active.filter(a => a.record.result === "holds" && a.record.role === "supports")
    if (active.some(a => a.record.result === "violated"))
      return {is:"violated",reasons:support.length ? ["Accepted arguments disagree."] : []}
    const reasons = support.length ? [] : ["Accept an argument for the whole statement."]
    for (const a of args) if (a.record.role === "challenges" &&
      !support.some(s => this.get(s.address).review?.because?.includes(a.address)))
      reasons.push("Answer the challenge "+a.address+".")
    return {is:reasons.length ? "open" : "holds",reasons}
  }
  evaluate(e:Entry):Standing {
    const w = this.w, r = e.record, reasons = [...e.problems]
    if (e.kind === "receipt") return standing(reasons.length ? reasons : inspectReceipt(w,e))
    if (e.kind === "rule") return reasons.length ? standing(reasons) : this.get(project(e))
    if (e.kind === "property") return reasons.length ? standing(reasons) : this.property(e)
    if (!reviewable.includes(e.kind)) return standing(reasons)
    const signed = w.reviews.get(e.address)
    let review:Standing["review"]
    if (signed) {
      let current = false
      try {
        const {words,below} = comparison(w,e)
        current = signed.words === words && same(signed.below,below)
      } catch (err) { reasons.push(String(err)) }
      review = {...signed,current}
      if (signed.judgment === "object") reasons.push("Answer the objection. "+signed.because)
    }
    const requireSupport = (id:string) => {
      if (!w.entries.has(id)) return // The loader recorded the missing citation.
      const state = this.get(id)
      if (state.is === "open") reasons.push(id+". "+state.reasons.join(" "))
    }
    const last = this.attempt(e)
    if (e.kind === "claim") {
      const supports:Entry[] = []
      for (const use of r.evidence) {
        const id = e.owner+"/"+use.from
        if (!w.entries.has(id)) continue
        if (use.role === "supports") supports.push(w.get(id))
        if (["supports","assumes"].includes(use.role)) requireSupport(id)
      }
      if (!supports.length) reasons.push(r.gap ?? "Cite evidence that supports this claim.")
      else if (supports.every(x => x.kind === "search") && !supports.every(x => this.applies(x)) && !this.argued(e))
        reasons.push("Rests on a model alone")
    } else if (e.kind === "argument") {
      if (!review?.current || review.judgment !== "accept") reasons.push("Accept the present argument.")
      r.evidence.forEach(requireSupport)
      for (const a of r.assumptions) {
        requireSupport(e.address+"/assumptions/"+a.id)
        if (a.kind === "open" || a.kind === "external" && !a.basis && !a.source) reasons.push("Resolve assumption "+a.id+".")
        if (measures(w,a)) {
          const last = this.attempt(w.get(a.source))
          reasons.push(...last ? this.get(last.address).reasons : ["Ask setup for a reading of "+a.source+"."])
        } else if (a.source) requireSupport(a.source)
      }
    } else if (!last) reasons.push(e.kind === "requirement" ? "Ask setup for a reading." : "Run "+e.address+" and save its receipt.")
    else {
      reasons.push(...this.get(last.address).reasons)
      if (e.kind === "requirement" && last.record.setup && last.record.note !== "holds") reasons.push(last.record.note === "fails" ? "The requirement fails." : "The requirement is "+last.record.note+".")
      if (e.kind === "project") {
        for (const row of last.record.rules ?? []) if (row.result !== "verified" || row.methods.some((m:any) => m.result !== "passed"))
          reasons.push("Check the rule "+row.name+".")
        for (const row of last.record.sanity ?? []) if (row.result !== "passed") reasons.push("Check "+row.name+".")
      }
    }
    const state = standing(reasons)
    if (!reasons.length && review?.current && review.as === "reader") state.is = "read"
    return {...state,...last && {receipt:last.address},...review && {review}}
  }
}

function replayProblem(w:Workspace,search:any,replay:any,tracePath:string) {
  const reason = "Match the start, test, callers, order and assertion for "+replay.test+"."
  try {
    const output = w.get(replay.run).record.output
    const native = json(read(w.root,output),output) as any
    const trace = json(read(w.root,tracePath),tracePath) as any[]
    const rows = Array.isArray(native.replays) ? native.replays : [native]
    const matches = rows.filter((row:any) => row.test === replay.test && row.path === replay.path)
    if (matches.length !== 1) return reason
    const row = matches[0]
    const calls = trace.slice(1).flatMap(frame => {
      const step = search.steps.find((s:any) => s.action === frame.action)
      if (!step) throw Error("Describe the replay action "+frame.action)
      return step.calls ?? []
    })
    if (!same(row.start,trace[0].state) || !same(row.calls,replay.calls) || row.outcome !== replay.outcome ||
        calls.length !== replay.calls.length || calls.some((c:any,i:number) => !replay.calls[i].includes(c.function))) return reason
  } catch { return reason }
}
