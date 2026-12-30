import { searchInputs, search } from "./search.ts"
import { spawnSync } from "node:child_process"
import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs"
import { delimiter, join, resolve } from "node:path"
import { bytes, canonical, digest, order, pretty, raw, read, resolveFile, version } from "./files.ts"
import { type Dependency, type Receipt, type Tool } from "./records/receipt.ts"
import { requireThat } from "./schema.ts"
import type { Entry, Workspace } from "./workspace.ts"
import { foundation, inspectLean, Unavailable } from "./lean.ts"
import { patience } from "./spock.ts"
import { inspectProject } from "./certoraProject.ts"

type Result = Pick<Receipt,"note" | "outcome" | "rules" | "sanity" | "proof" | "targets" | "setup">
export type Attempt = { result:Result, data:Map<string,string|Buffer>, tools?:Tool[] }
export type Options = { save?:boolean, from?:string, reading?:string, setup?:Receipt["setup"], failure?:string }
export function executionRecord(e:Entry) {
  if (e.kind !== "search") return e.record
  const {replays,...model} = e.record
  return model
}
function dep(e:Entry):Dependency {
  return {kind:"record",name:e.address,hash:digest(executionRecord(e))}
}
function byName(a:Dependency,b:Dependency) { return order(a.kind,b.kind) || order(a.name,b.name) }
function dependencies(w:Workspace,e:Entry, files:Set<string>, records:string[] = [], authority = false) {
  const set = new Map<string,Dependency>()
  const add = (i:Dependency) => set.set(i.kind+"/"+i.name,i)
  function file(name:string) {
    if (name.startsWith("@")) add(dep(w.get("sources/"+name.slice(1).split("/")[0])))
    add({kind:"file",name,hash:w.hash(name)})
  }
  files.forEach(file)
  const include = (id:string) => {
    if (set.has("record/"+id) || id === e.address) return
    const x = w.get(id)
    add(dep(x))
    x.files.forEach(file)
    if (x.kind === "reading" && x.record.base) include(x.record.base)
    if (x.kind === "operation") for (const step of x.record.steps ?? []) if (step.via) include(step.via)
  }
  records.forEach(include)
  if (authority) add({kind:"record",name:"authority",hash:w.authorityHash()})
  return [dep(e), ...[...set.values()].sort(byName)]
}

// A command that starts `dossier` gets this version, whatever else is installed.
const own = join(import.meta.dirname,"..","bin")
const programs = () => own+delimiter+(process.env.PATH ?? "")

function programVersion(root:string,name:string) {
  if (name === "dossier") return version
  const paths = name.includes("/") ? [resolveFile(root,name.replace(/^\.\//,""))] :
    (process.env.PATH ?? "").split(delimiter).map(dir => resolve(root,dir,name))
  for (const path of paths) {
    try { accessSync(path,constants.X_OK) } catch { continue }
    if (!statSync(path).isFile()) continue
    return realpathSync(path) === process.execPath ? process.version : bytes(readFileSync(path))
  }
  throw new Unavailable("Supply "+name+" on the program path.")
}

export function plan(w:Workspace,e:Entry, options:Options) {
  const r = e.record, files = new Set(e.files), records:string[] = []
  let args:string[] = [], tools:Tool[] = [], authority = false
  switch (e.kind) {
    case "run": case "calculation": case "proof":
      args = r.command
      records.push(...r.readings ?? [])
      if (args[0] === "dossier") {
        const after = (flag:string) => args.includes(flag) ? args[args.indexOf(flag)+1] : undefined
        const reading = after("--reading"), questions = after("--questions")
        requireThat(!reading || r.readings?.includes(reading),"List "+reading+" under readings")
        requireThat(!questions || r.files.includes(questions),"List "+questions+" under files")
        authority = true
      }
      if (e.kind === "proof") {
        requireThat(canonical(args) === canonical(["lake","-d",r.project,"build",r.module]),"Use lake -d with the project and build the theorem module.")
        for (const f of ["lean-toolchain","lakefile.toml",r.module.replaceAll(".","/")+".lean"])
          requireThat(r.files.includes(r.project+"/"+f),"List the Lean input " + f)
        tools = [{name:"Lean",version:read(w.root,r.project+"/lean-toolchain").trim()}]
      } else {
        const tool = args[0]
        tools = [{name:tool,version:w.tool(tool,() => programVersion(w.root,tool))}]
      }
      break
    case "requirement": {
      requireThat(options.reading && w.readings.has(options.reading),"Choose a reading for this requirement")
      records.push(options.reading,r.property)
      authority = true
      args = [r.ask,options.reading]
      tools = [{name:"node",version:w.tool("node",() => process.version)}]
      break
    }
    case "search": {
      const selection = searchInputs(w,e,files,records)
      args = selection.args
      tools = selection.tools
      break
    }
    case "project":
      args = [r.config]
      tools = [{name:"Certora",version:r.version}]
      break
    default: throw Error("Choose a run, calculation, proof, search, requirement or project")
  }
  return {subject:e.address,tools,options:args,inputs:dependencies(w,e,files,records,authority)}
}

function execute(w:Workspace,e:Entry,opts:Options,dir:string):Attempt {
  const r = e.record
  if (e.kind === "requirement") {
    if (opts.failure) return {data:new Map(),result:{outcome:"failed",note:opts.failure}}
    const setup = opts.setup
    requireThat(setup && setup.reading === opts.reading,"Use ask setup with the selected reading")
    return {result:{outcome:"finished",note:setupAnswer(setup),setup},data:new Map()}
  }
  if (e.kind === "search") return search(w,e,dir)
  if (e.kind === "project") {
    const {rules,sanity,retained,build} = inspectProject(w,e,opts.from ?? e.dir+"/certora/"+r.id)
    const tools = buildTools(r.version,build)
    return {result:{outcome:"finished",note:"Read all declarations and sanity checks from one build.",rules,sanity},data:retained,tools}
  }
  const data:Attempt["data"] = new Map()
  if (e.kind === "proof") {
    const files = new Map<string,string>(r.files.map((p:string) => [p,read(w.root,p)]))
    requireThat([...files.keys()].every(k => k.startsWith(r.project+"/")),"Keep proof inputs inside the Lean project")
    const {proof,version,lake} = inspectLean(w.root,r,files)
    const unexpected = proof.axioms.filter(a => !foundation.includes(a))
    requireThat(!unexpected.length,"Remove the unapproved axioms "+unexpected.join(", "))
    data.set("output",pretty({proof,version,lake}))
    return {result:{outcome:"finished",note:"Lean checked " + r.declaration + ".",proof},data,tools:[{name:"Lean",version},{name:"Lake",version:lake}]}
  }
  // Trusted commands can write their own output or return it on stdout.
  const file = resolveFile(w.root,r.output)
  const stamp = () => statSync(file,{bigint:true,throwIfNoEntry:false})
  const before = stamp()
  const [program,...args] = r.command
  const native = spawnSync(program,args,{cwd:w.root,env:{PATH:programs()},timeout:patience,maxBuffer:16*1024*1024})
  if (native.error) throw native.error
  const after = stamp()
  const written = after && (after.ino !== before?.ino || after.ctimeNs !== before?.ctimeNs || after.mtimeNs !== before?.mtimeNs)
  const output = written ? raw(w.root,r.output) : native.stdout
  data.set("output",output)
  const ok = native.status === 0 && output.length > 0
  if (ok && after && !written && bytes(raw(w.root,r.output)) !== bytes(output))
    return {data,result:{outcome:"failed",note:"The command disagrees with "+r.output+". Check the recorded comparison."}}
  return {data,result:{outcome:ok ? "finished" : "failed",note:ok ?
    "The command succeeded. Review its output against the claim." : "Check the exit status and output."}}
}
export function attempt(w:Workspace,e:Entry,opts:Options,dir:string) {
  let selected:ReturnType<typeof plan> | undefined
  try {
    selected = plan(w,e,opts)
    for (const input of selected.inputs) if (input.kind === "file" && w.missingSources.has(input.name))
      throw new Unavailable("Supply the pinned file "+input.name+" before running "+e.address+".")
    return {selected,...execute(w,e,opts,dir)}
  } catch (err) {
    const outcome = !selected || err instanceof Unavailable ? "unavailable" : "failed"
    const present = new Set([...e.files].filter(name => {
      try { w.hash(name); return true } catch { return false }
    }))
    selected ??= {subject:e.address,tools:[{name:"Dossier",version}],
      options:opts.reading ? [e.record.ask,opts.reading] : e.record.command ?? [],inputs:dependencies(w,e,present)}
    const failure:Attempt = {data:new Map(),result:{outcome,note:String(err)}}
    return {selected,...failure}
  }
}
export function buildTools(version:string, build:ReturnType<typeof inspectProject>["build"]) {
  return [{name:"Certora",version},{name:"Prover",version:build.prover},
    ...(build.contracts ?? [{name:"target",compiler:build.compiler}]).map(c => ({name:"solc "+c.name,version:c.compiler}))]
}

export function setupAnswer(setup:NonNullable<Receipt["setup"]>) {
  if (setup.cases.some(c => c.result === "fails")) return "fails"
  return setup.complete && !setup.missing.length && setup.cases.length && setup.cases.every(c => c.result === "holds")
    ? "holds" : "not read"
}
