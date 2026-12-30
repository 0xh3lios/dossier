import { pathToFileURL } from "node:url"
import { authority, diff } from "./authority.ts"
import { loadRequirements, setup, type State } from "./requirements.ts"
import { json, read, resolveFile } from "./files.ts"
import { plural, sentences } from "./sentences.ts"
import type { Reading } from "./records/reading.ts"
import type { Deployment } from "./records/dossier.ts"
import { requireThat } from "./schema.ts"
import type { Workspace } from "./workspace.ts"
import { run } from "./receipts.ts"

// A contract has the name of its deployment, first in the dossier that defines
// it. The agreed names of the workspace come before that and name people too.
export function names(w:Workspace,...readings:Reading[]) {
  const found = new Map<string,string>()
  const rows = [...w.entries.values()].filter(e => e.kind === "dossier").flatMap(e => (e.record.deployments ?? []).map((d:Deployment) => ({...d,owner:e.owner})))
  for (const own of [true,false]) for (const d of rows) {
    const id = d.network+":"+d.address
    if (!found.has(id) && (!own || readings.some(r => r.contracts[id]?.startsWith(d.owner+"/")))) found.set(id,d.name)
  }
  for (const id of new Set(readings.flatMap(r => [...Object.keys(r.accounts),...Object.keys(r.contracts),...[...r.values,...r.holders].flatMap(x => x.per ?? [])]))) {
    const key = [id,id.slice(id.indexOf(":")+1)].find(k => w.names[k])
    // A name with a unit belongs to an index. An account keeps the name of its deployment.
    if (key && !(found.has(id) && w.units.has(key))) found.set(id,w.names[key])
  }
  return found
}

function state(w:Workspace,id:string):State {
  const reading = w.readings.get(id)
  const why = [...w.entries.get(id)?.problems ?? [],...w.affected.get(id) ?? []][0]
  requireThat(reading,why ? id+" cannot be used yet. "+why : "Choose a reading by address with --reading readings/<id>")
  const deployments = Object.fromEntries([...w.entries.values()].filter(e => e.kind === "dossier")
    .map(e => [e.owner,e.record.deployments ?? []]))
  return {reading,index:w.index,deployments,names:names(w,reading)}
}

export async function ask(w:Workspace,args:string[],flags:Record<string,string>) {
  const [question,subject,other] = args
  if (question === "setup" || question === "diff") {
    requireThat(subject && args.length <= 3 && (question === "setup" || other),
      question === "diff" ? "Use dossier ask diff <base> <other>" : "Use dossier ask setup <reading> [<other>]")
    const before = state(w,subject), after = other ? state(w,other) : undefined
    requireThat(question === "setup" || !flags.save,"Only setup records requirement receipts")
    const requirements = [...w.entries.values()].filter(e => e.kind === "requirement")
    const rows = requirements.filter(e => !e.problems.length)
    const skipped = requirements.flatMap(e => e.problems.map(why => e.address+". "+why))
    if (rows.length) {
      // A setup test enumerates the inventory. Dropping a deployment could
      // make an incomplete enumeration look like a passing result.
      const selected = new Set([subject,other])
      for (const id of selected) if (id && w.entries.get(id)?.record.base) selected.add(w.get(id).record.base)
      for (const e of w.entries.values()) if (selected.has(e.address) || ["deployment","contract","right","setting","act"].includes(e.kind)) {
        requireThat(!e.problems.length,e.address+". "+e.problems.join(" "))
        for (const file of e.files) requireThat(!w.missingSources.has(file),"Supply "+file+" before checking the setup.")
      }
      for (const file of w.brokenFiles.keys()) if (/\/(dossier|authority)\.json$/.test(file))
        throw Error("Repair "+file+" before checking the setup.")
    }
    // Each requirement names its file. One that depends on fast changing data can stand apart from the others.
    const modules:Record<string,Record<string,unknown>> = Object.create(null)
    for (const file of new Set(rows.map(e => e.record.ask.split("#")[0] as string))) {
      const source = "dossiers/"+file, module = pathToFileURL(resolveFile(w.root,source))
      module.searchParams.set("hash",w.hash(source))
      modules[file] = await import(module.href)
    }
    const questions = loadRequirements(Object.fromEntries(rows.map(e => [e.record.id,e.record])),modules,
      new Set([...w.entries.values()].filter(e => e.kind === "property").map(e => e.address)))
    if (question === "diff") {
      const result = diff(w.index,before.reading,after!.reading,names(w,before.reading,after!.reading))
      if (!rows.length) return {...result,short:[...skipped,result.short].join(" ")}
      const {verdict,tables,tree:{requirements}} = setup(questions,before,after), open = requirements.filter(x => x.after?.result === "not read").length
      return {...result,short:[...skipped,verdict,result.short,sentences(open ? plural(open,"requirement")+(open === 1 ? " stays" : " stay")+" open" : "")].filter(Boolean).join(" "),
        tables:[...result.tables ?? [],...tables],requirements}
    }
    const receipts:ReturnType<typeof run>[] = []
    const answer = setup(questions,before,after,flags.save ? ({id,...attempt}) => {
      receipts.push(run(w,"requirements/"+id,{...attempt,save:true}))
    } : undefined)
    if (skipped.length) answer.short = [...skipped,rows.length ? answer.short : ""].join(" ").trim()
    return flags.save ? {...answer,receipts} : answer
  }
  requireThat(!flags.save,"Only setup records requirement receipts")
  const reading = state(w,flags.reading).reading, view = authority(w.index,reading,names(w,reading))
  const one = ([question,...about]:string[],opts:{on?:string,per?:string}) => {
    if (question === "now") return view.now(about,opts)
    requireThat(["who","what","stop","people"].includes(question) && about.length === 1,"Choose a question and one subject")
    return view[question as "who" | "what" | "stop" | "people"](about[0],opts)
  }
  if (flags.questions) {
    requireThat(!args.length && !flags.on && !flags.per,"Put every question into the list")
    type Asked = {id:string,ask:string[],on?:string,per?:string}
    const text = read(w.root,flags.questions), rows = /\.jsonl$/.test(flags.questions) ? text.split("\n").filter(l => l.trim()) : undefined
    const asked = (rows ? rows.map(l => json(l,flags.questions)) : json(text,flags.questions)) as Asked[]
    requireThat(Array.isArray(asked) && new Set(asked.map(q => q.id)).size === asked.length,"Give each question its own id. Check "+flags.questions)
    // A list only reads the records. The tests of the requirements stay with diff and setup.
    const plan = (a:Reading,b:Reading) => diff(w.index,a,b,names(w,a,b))
    return {reading:flags.reading,list:asked.map(({id,ask:q,on,per}) =>
      ({id,...q[0] === "diff" ? plan(state(w,q[1]).reading,state(w,q[2]).reading) : one(q,{on,per})}))}
  }
  return one(args,{on:flags.on,per:flags.per})
}
