import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { bytes, json, pretty, read, write } from "./files.ts"
import { bundled, engineVersion, invoke, patience, readReport, version } from "./spock.ts"
import { program, index, visit, type Item } from "./ir.ts"
import type { Search } from "./records/searches.ts"
import type { TargetResult } from "./records/receipt.ts"
import type { Workspace, Entry } from "./workspace.ts"
import type { Attempt } from "./execution.ts"
import { requireThat } from "./schema.ts"

const limit = (s:Search) => s.maximum_states ?? 100000
function select(s:Search) {
  const model = s.start.bind ? "dossier_bound" : s.model
  const base = ["--root",".","--model="+model]
  // The start is compared in the same model without its goals. A trace has no branches to check them on.
  const check = ["check",...base,"--local","--no-cache","--workers","1","--ignore-expect","--exact","--no-gpu",
    "--no-config","--max-distinct",String(limit(s)),"--json","--",s.spec]
  const ir = ["x","ir","--no-cache",...base,"--",s.spec]
  const trace = s.start.trace ? ["trace","--root",".","--model=dossier_start","--no-daemon","--max-states",String(limit(s)),"--json","--",s.spec,s.start.trace] : []
  return {model,check,ir,trace}
}
let build:string
export function searchInputs(w:Workspace,e:Entry,files:Set<string>,records:string[]) {
  const s:Search = e.record, {check,ir,trace} = select(s)
  const seen = new Set<string>()
  function scan(path:string) {
    if (seen.has(path)) return
    seen.add(path)
    files.add(path)
    const code = read(w.root,path).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g," ")
    for (const m of code.matchAll(/\buse\s+((?:\w+\s*::\s*)*\w+)/g)) {
      const parts = m[1].split(/\s*::\s*/)
      for (const n of [parts.length,parts.length-1]) if (n) {
        const child = parts.slice(0,n).join("/")+".spock"
        if (w.inputs.has(child)) scan(child)
      }
    }
  }
  scan(s.spec)
  if (s.extension) {
    requireThat(!seen.has(s.extension),"Choose an extension outside the imported files")
    scan(s.extension)
  }
  if (s.start.reading) records.push(s.start.reading)
  for (const step of s.steps) if (step.operation) {
    records.push(step.operation)
    const component = w.get(step.operation.split("/operations/")[0])
    records.push(component.address)
    requireThat(seen.has(component.record.source),"Import the component used by "+step.action)
  }
  const identity = w.tool("Spock binary",() => build ??= bytes(readFileSync(bundled)))
  return {args:[...ir,...trace,...check],tools:[{name:"Spock",version},{name:"Spock binary",version:identity}]}
}

function bindings(w:Workspace,s:Search) {
  const inputs = new Map<string,any>()
  for (const file of s.start.files ?? []) if (file.endsWith(".json"))
    inputs.set(file,json(read(w.root,w.path(file)),file,true))
  const pointer = (obj:any,p:string) => p.slice(1).split("/").reduce((v,key) => {
    const k = key.replaceAll("~1","/").replaceAll("~0","~")
    requireThat(v && Object.hasOwn(v,k),"Check the binding "+p)
    return v[k]
  },obj)
  return Object.entries(s.start.bind ?? {}).map(([name,key]) => {
    let value:any
    if (key.startsWith("/")) value = pointer(w.get(s.start.reading!).record,key)
    else if (key.includes("#/")) {
      const [file,p] = key.split("#")
      value = pointer(inputs.get(file),p)
    } else {
      const candidates = [...inputs.values()].map(v => v.values ?? v).filter(v => Object.hasOwn(v,key))
      requireThat(candidates.length === 1,"Give one exact input for "+key)
      value = candidates[0][key]
    }
    requireThat(typeof value === "boolean" || Number.isSafeInteger(value) || typeof value === "string" && /^-?(0|[1-9]\d*)$/.test(value),
      "Bind an integer or a boolean to "+name)
    return "    const "+name+" = "+value+";"
  }).join("\n")
}

function selection(s:Search,ir:string) {
  const p = program(ir), m = p.model.fields
  const action = (v:Item) => p.actions.items[index(v,"ActionId")].fields
  const fn = (v:Item) => p.fns.items[index(v,"FnId")].fields.name.tag
  requireThat(m.name.tag === select(s).model && p.files.items[0].tag === s.spec,"Select the declared Spock model")
  requireThat(!s.start.init || action(m.init).name.tag === s.start.init,"Match the declared initializer")
  const mapped = new Set(s.steps.map(step => step.action)), reachable = new Set<string>(), alone = new Set<string>()
  // A described step also describes the actions that it calls. The same action
  // needs its own description where nothing around it has one.
  function walk(id:Item, covered:boolean) {
    const a = action(id), name = a.name.tag
    if ((covered ? reachable : alone).has(name)) return
    reachable.add(name)
    if (!covered) alone.add(name)
    const children:Item[] = []
    visit(a.body,node => { if (node.tag === "ActionId") children.push(node) })
    requireThat(covered || children.length || mapped.has(name),"Describe the step "+name)
    children.forEach(child => walk(child,covered || mapped.has(name)))
  }
  walk(m.next,false)
  for (const name of mapped) requireThat(reachable.has(name) || name === action(m.init).name.tag,"Check the action "+name)
  const unrestricted = !m.constraints.items.length && !m.step_constraints.items.length && !m.symmetry.items.length &&
    m.view.tag === "None" && !m.fairness.items.length
  // An imported name can leave out the path of its file.
  const named = (name:string,short:string) => name === short || name.endsWith("::"+short)
  function unbounded(paths:Item|undefined,operator:"Always"|"Possibly") {
    if (paths?.tag === "Paths" && paths.items[0].tag === operator && paths.items[0].items[0]?.tag === "None")
      return paths.items[1]
  }
  const selected = s.looks_for.map(t => {
    if (!t.value) for (const [kind,rules] of [["invariant",m.invariants],["step_property",m.step_properties]] as const) {
      const found = rules.items.map(fn).filter(name => named(name,t.predicate))
      requireThat(found.length < 2,"Two conditions are called "+t.predicate+". Write the full name.")
      if (found.length) return {name:found[0],kind}
    }
    for (const prop of m.properties.items) {
      const formula = prop.fields.formula
      if (formula.tag !== "Branch") continue
      const paths = formula.items[0]
      const state = unbounded(t.value ? paths : unbounded(paths,"Always"),"Possibly")
      if (state?.tag !== "State") continue
      if ([prop.fields.name.tag,fn(state.items[0])].some(name => named(name,t.predicate)))
        return {name:prop.fields.name.tag,kind:t.value ? "goal" : "deadEnd"}
    }
    throw Error("Check the polarity of "+t.id+". Use false for an invariant, a step property or always(possibly(state)). "+
      "Use true for possibly(state). Each formula needs one state predicate and no step bound.")
  })
  return {unrestricted,selected}
}

function interpret(s:Search,dir:string,files:Map<string,string|Buffer>):Attempt {
  const get = (name:string) => {
    const str = files.get(name)
    requireThat(str,"Retain "+name)
    return str.toString()
  }
  const {selected,unrestricted} = selection(s,get("model.ir"))
  const reportText = get("report.json")
  json(reportText,"report.json")
  const report:any = readReport(reportText).report
  const exit = json(get("exit.json"),"exit.json") as any
  const {model} = select(s)
  requireThat(report.version === 1 && report.model === model && report.spec === s.spec && report.outcome,"Check the native search report")
  if (s.start.trace) {
    const trace:any = readReport(get("start.json")).report
    requireThat(trace.version === 1 && trace.model === "dossier_start" && trace.spec === s.spec && trace.trace === s.start.trace &&
      trace.outcome?.kind === "matches" && trace.states > 0 && trace.matched === trace.states &&
      (trace.coverage?.observed_fields?.length || trace.coverage?.actions?.length) && exit.trace === 0,"Match every observation in the start trace")
  }
  const {kind,name} = report.outcome
  const states = report.distinct ?? 0
  requireThat(Number.isSafeInteger(states) && states >= 0 && (!report.witnesses || Array.isArray(report.witnesses)),
    "Check the search state count and witnesses")
  if (kind === "ok") requireThat(exit.check === 0 && report.passed === true,"Check the Spock exit status")
  if (["property","invariant","step_property"].includes(kind)) requireThat(report.passed === false && report.trace?.length,"Retain the native trace")
  const branchFailed = kind === "property" && report.trace_kind === "branching_prefix" && exit.check === 13
  const exhausted = unrestricted && states > 0 && states <= limit(s) && (kind === "ok" || branchFailed)
  const data:Attempt["data"] = new Map()
  const targets = s.looks_for.map((t,i):TargetResult => {
    const {name:selectedName,kind:form} = selected[i]
    const traces:any[][] = []
    if (form === "goal") {
      for (const witness of report.witnesses ?? [])
        if (witness.name === selectedName && witness.kind === "reachability") traces.push(witness.trace)
    } else if (name === selectedName && (form === "deadEnd" ? branchFailed : form === kind)) traces.push(report.trace)
    const paths = shortest(traces).map(trace => {
      // One line for each step keeps a path short and a later comparison readable.
      const path = t.id+".json", text = "[\n"+trace.map(step => JSON.stringify(step)).join(",\n")+"\n]\n"
      data.set(path,text)
      return {trace:{path:dir+"/"+path,hash:bytes(text)},steps:trace.length-1}
    })
    const reached = paths.length > 0
    // Spock stops at the first failed property and lists the rest as unchecked.
    // An unreached goal needs its own failure. A checked harm can hold throughout.
    const checked = Array.isArray(report.unchecked) && !report.unchecked.includes(selectedName)
    const decided = form !== "goal" || reached || branchFailed && name === selectedName
    const complete = checked && (exhausted && decided || form === "deadEnd" && reached)
    return {id:t.id,states,complete,reached,paths}
  })
  return {data,result:searchResult(s,targets)}
}

export function shortest(traces:any[][]) {
  for (const trace of traces) requireThat(Array.isArray(trace) && trace.length && trace[0].action === null &&
    trace.every((row,j) => row.state && (!j || typeof row.action === "string")),"Check the complete path.")
  return traces.length ? [traces.reduce((a,b) => a.length <= b.length ? a : b)] : []
}

export function searchResult(s:Search,targets:TargetResult[]):Attempt["result"] {
  requireThat(s.looks_for.length === targets.length,"Check every search target.")
  const messages = targets.map(({id,reached,complete,paths,states},i) => {
    const t = s.looks_for[i]
    requireThat(id === t.id && (!complete || states > 0 && states <= limit(s)),"Check the count for "+id)
    const label = t.value ? "The goal" : "The harm"
    return t.event+" "+(reached ? label+" was reached in "+paths[0].steps+(paths[0].steps === 1 ? " step." : " steps.") :
      complete ? label+" was never reached in "+states.toLocaleString("en-US")+" states." : "The search did not finish.")
  })
  return {targets,note:messages.join(" "),outcome:targets.every(t => t.complete || t.reached) ? "finished" : "unfinished"}
}

export function search(w:Workspace,e:Entry,dir:string):Attempt {
  const s:Search = e.record, {model,ir,check,trace} = select(s)
  const stage = mkdtempSync(join(tmpdir(),"dossier-search-"))
  try {
    engineVersion()
    const paths = new Set(e.files)
    searchInputs(w,e,paths,[])
    let code = read(w.root,s.spec)
    if (s.extension) code += "\n"+read(w.root,s.extension)+"\n"
    if (s.start.bind) code += "\nmodel dossier_bound {\n    .."+s.model+";\n"+bindings(w,s)+"\n}\n"
    if (trace.length) code += "\nmodel dossier_start {\n    .."+model+";\n    properties = [];\n    invariants = [];\n    step_properties = [];\n    expect = ok;\n}\n"
    for (const file of paths) if (file.endsWith(".spock") || file === s.start.trace)
      write(stage,file,file === s.spec ? code : read(w.root,file))
    const resolved = invoke(ir,15000,stage)
    requireThat(resolved.status === 0,resolved.stderr || "Spock could not resolve the model")
    selection(s,resolved.stdout)
    const data = new Map<string,string|Buffer>([["model.ir",resolved.stdout]])
    const match = trace.length ? invoke(trace,30000,stage) : undefined
    if (match) data.set("start.json",match.stdout)
    const result = invoke(check,patience,stage)
    data.set("report.json",result.stdout || result.stderr)
    data.set("exit.json",pretty({check:result.status,trace:match?.status ?? null}))
    return interpret(s,dir,data)
  } finally { rmSync(stage,{recursive:true,force:true}) }
}
