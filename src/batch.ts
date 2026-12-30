import { once } from "node:events"
import { Worker, workerData, parentPort } from "node:worker_threads"
import { executableKinds, inspectReceipt, run } from "./receipts.ts"
import { load, type Workspace } from "./workspace.ts"
import { requireThat, unique } from "./schema.ts"

type Result = ReturnType<typeof run>
type Options = {save:boolean,from?:string}
function execute(w:Workspace,ids:string[],opts:Options) {
  return ids.map(id => run(w,id,opts))
}

// Load once per worker, then give it a share of the selected evidence.
if (parentPort && workerData?.batch) {
  const {root,ids,opts} = workerData
  parentPort.postMessage(execute(load(root),ids,opts))
}

export async function batch(w:Workspace,args:string[],flags:Record<string,string>) {
  const jobs = Number(flags.jobs ?? 1)
  requireThat(Number.isSafeInteger(jobs) && jobs > 0,"Choose a positive whole number for --jobs.")
  requireThat(args.length || flags.stale,"Choose evidence, a dossier or --stale.")
  const chosen = new Set<string>()
  const add = (id:string) => {
    const e = w.get(id)
    if (executableKinds.includes(e.kind)) chosen.add(id)
  }
  if (!args.length) for (const id of w.entries.keys()) add(id)
  for (const id of args) {
    const e = w.get(id)
    if (e.kind === "dossier") e.rests.forEach(add)
    else {
      requireThat(executableKinds.includes(e.kind),"Choose evidence or a dossier. Use ask setup for requirements.")
      add(id)
    }
  }
  requireThat(!flags.from || chosen.size === 1 && w.get([...chosen][0]).kind === "project",
    "Use --from for one prover project.")
  const ids = [...chosen].filter(id => {
    if (!flags.stale) return true
    const last = w.receipts.get(id)?.[0]
    return !last || inspectReceipt(w,last).length > 0
  })
  const opts = {save:!!flags.save,from:flags.from}
  if (opts.save) unique(ids.flatMap(id => w.get(id).record.output ?? []),"Evidence outputs")
  let results:Result[]
  if (jobs === 1 || ids.length < 2) results = execute(w,ids,opts)
  else {
    const n = Math.min(jobs,ids.length)
    const groups = Array.from({length:n},() => [] as string[])
    ids.forEach((id,i) => groups[i%n].push(id))
    const pending = groups.map(async ids => {
      const worker = new Worker(new URL(import.meta.url),{workerData:{batch:true,root:w.root,ids,opts}})
      const [rows] = await once(worker,"message")
      return rows as Result[]
    })
    const chunks = await Promise.all(pending)
    results = ids.map((_,i) => chunks[i%n][Math.floor(i/n)])
  }
  return args.length === 1 && !flags.stale && w.get(args[0]).kind !== "dossier" ? results[0] : {results}
}
