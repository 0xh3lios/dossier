import { existsSync, rmSync } from "node:fs"
import { basename } from "node:path"
import { bytes, canonical, json, order, pretty, raw, read, replace, resolveFile } from "./files.ts"
import { receipt, receiptName, type Receipt } from "./records/receipt.ts"
import { requireThat } from "./schema.ts"
import type { Entry, Workspace } from "./workspace.ts"
import { foundation } from "./lean.ts"
import { inspectProject } from "./certoraProject.ts"
import { attempt, buildTools, plan, setupAnswer, type Attempt, type Options } from "./execution.ts"
import { searchResult, shortest } from "./search.ts"

export const executableKinds = ["run","calculation","proof","project","search"]
function artifacts(dir:string,data:Attempt["data"]) {
  const names = [...data.keys()].sort(order)
  const report = names.indexOf("Reports/output.json")
  if (report > 0) names.unshift(...names.splice(report,1))
  return names.map(name => ({path:dir+"/"+name,hash:bytes(data.get(name)!)}))
}

export function run(w:Workspace,address:string,opts:Options = {}) {
  const e = w.get(address)
  requireThat(executableKinds.includes(e.kind) || e.kind === "requirement","Choose an executable record.")
  const id = receiptName(address,opts.reading), dir = e.dir+"/receipts/data/"+id
  const file = e.dir+"/receipts/"+id+".json"
  const {selected,tools,data,result} = attempt(w,e,opts,dir)
  const body = data.get("output")
  const native = e.kind === "search" || e.kind === "project"
  const outputs = native ? artifacts(dir,data) : body && result.outcome === "finished" ?
    [{path:e.record.output,hash:bytes(body)}] : []
  const record = receipt({...selected,tools:tools ?? selected.tools,time:new Date().toISOString(),outputs,...result},file)
  if (opts.save) {
    for (const i of selected.inputs) if (i.kind === "file") {
      if (result.outcome === "unavailable" && w.missingSources.has(i.name)) continue
      requireThat(bytes(raw(w.root,w.path(i.name))) === i.hash,"Inputs changed. Repeat the operation.")
    }
    if (native) {
      for (const [name,value] of data) replace(w.root,dir+"/"+name,value)
      const previous:Receipt | undefined = w.receipts.get(address)?.[0].record
      for (const out of previous?.outputs ?? []) if (out.path.startsWith(dir+"/") && !data.has(out.path.slice(dir.length+1)))
        rmSync(resolveFile(w.root,out.path),{force:true})
    } else if (body && outputs.length && (e.kind === "proof" || !existsSync(resolveFile(w.root,e.record.output))))
      replace(w.root,e.record.output,body)
    replace(w.root,file,pretty(record))
  }
  const output = body && body.length < 65536 ? body.toString() : undefined
  return {address:"receipts/"+(e.owner ? e.owner+"/" : "")+id,file,record,saved:!!opts.save,...output && {output}}
}

export function inspectReceipt(w:Workspace,x:Entry):string[] {
  const rec:Receipt = x.record, e = w.get(rec.subject), r = e.record
  if (rec.outcome !== "finished") return [rec.note]
  const dir = e.dir+"/receipts/data/"+basename(x.address)
  const errors:string[] = []
  const same = (a:unknown,b:unknown,what:string) => {
    if (canonical(a) !== canonical(b)) errors.push(what + " changed. Repeat " + e.address)
  }
  try {
    const expected = plan(w,e,{reading:rec.setup?.reading})
    same(expected.options,rec.options,"The options")
    if (canonical(expected.inputs) !== canonical(rec.inputs)) {
      const before = new Map(rec.inputs.map(i => [i.kind+"/"+i.name,i.hash]))
      const after = new Map(expected.inputs.map(i => [i.kind+"/"+i.name,i.hash]))
      const changed = [...new Set([...before.keys(),...after.keys()])].filter(k => before.get(k) !== after.get(k))
      errors.push("Repeat "+e.address+". Check changed inputs "+(changed.join(", ") || "in their declared order"))
    }
    for (const out of rec.outputs) same(w.hash(out.path),out.hash,out.path)
    // A reduced copy cannot open the whole build. It relies on the hashes above, since
    // the full check ran when the copy was made.
    const reduced = rec.outputs.some(o => Object.hasOwn(w.inputs.leftOut,o.path))
    if (e.kind === "project" && reduced) {
      requireThat(rec.tools.length && rec.rules?.length,"The receipt names no result")
    } else if (e.kind === "project") {
      const {rules,sanity,build,retained} = inspectProject(w,e,dir,true)
      same(buildTools(r.version,build),rec.tools,"The build")
      same(rules,rec.rules,"The rule results")
      same(sanity,rec.sanity,"The sanity checks")
      same(artifacts(dir,retained),rec.outputs,"The native files")
    } else if (e.kind === "proof") {
      const theorem = json(read(w.root,r.output),r.output) as any
      same(rec.proof,theorem.proof,"The theorem")
      const pin = expected.tools[0].version.split(":v")[1]
      requireThat(pin && theorem.version.includes("(version "+pin+","),"Check the pinned Lean compiler.")
      same([{name:"Lean",version:theorem.version},{name:"Lake",version:theorem.lake}],rec.tools,"The Lean tools")
      requireThat(rec.proof?.module === r.module && rec.proof?.declaration === r.declaration &&
        rec.proof!.axioms.every(a => foundation.includes(a)),"Check the theorem identity and axioms.")
    } else same(expected.tools,rec.tools,"The tools")
    if (e.kind === "requirement") {
      same(setupAnswer(rec.setup!),rec.note,"The setup answer")
      same([],rec.outputs,"The setup files")
    } else if (e.kind === "search") {
      const result = searchResult(r,rec.targets!)
      same(result.note,rec.note,"The search answer")
      same(result.outcome,rec.outcome,"The search coverage")
      const files = new Map<string,string>()
      for (const t of rec.targets!) for (const {steps,trace} of t.paths) {
        const name = t.id+".json", path = dir+"/"+name
        const text = read(w.root,path)
        const [frames] = shortest([json(text,path) as any[]])
        same({path,hash:bytes(text)},trace,"The path for "+t.id)
        same(frames.length-1,steps,"The path length")
        files.set(name,text)
      }
      same(artifacts(dir,files),rec.outputs,"The path files")
    } else if (r.output) {
      same([{path:r.output,hash:w.hash(r.output)}],rec.outputs,"The output")
      requireThat(rec.outputs[0]?.hash !== bytes(""),"Keep the command output.")
    }
  } catch (err) { errors.push(String(err)) }
  return errors
}
