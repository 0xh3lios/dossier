import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { read, resolveFile } from "./files.ts"
import type { Workflow } from "./model.ts"

// A project writes down how it makes its records, one file for each kind of work.
// `kinds` says which records of the reader come from it. Renew follows a change of any.
export const workflows = {
  cover:{title:"Choose what to describe",kinds:["workspace","sources","pin","dossier","section","deployment"]},
  write:{title:"Write a page",kinds:["behavior","claim","argument","localAssumption","assumption","guidance"]},
  show:{title:"Show that it is true",kinds:["run","calculation","proof","project","rule","search","component","operation","receipt"]},
  authority:{title:"Find out who can change it",kinds:["contract","right","setting","act","reading"]},
  protect:{title:"Say what must stay true",kinds:["property","requirement"]},
  renew:{title:"Follow a change",kinds:[] as string[]}
}
export const folder = "dossiers/handbook"
export const workflowFile = (id:string) => folder+"/"+id+".md"
export const isHandbook = (path:string) => /^dossiers\/handbook\/[A-Za-z0-9][\w-]*\.md$/.test(path)
export const workflowOf = (kind:string) => Object.entries(workflows).find(([,w]) => w.kinds.includes(kind))?.[0]

// A line that starts with this marker waits for an answer of the project.
const waiting = (text:string) => [...text.matchAll(/^> Open\. (.+)$/gm)].map(m => m[1])

export function handbook(root:string):Workflow[] {
  return [["README",{title:"What the maintainer decided"}] as const,...Object.entries(workflows)].map(([id,{title}]) => {
    const file = workflowFile(id), written = existsSync(resolveFile(root,file))
    return {id,title,file,written,open:written ? waiting(read(root,file)) : []}
  })
}

// The forms come with the plugin. Files that the project has already stay as they are.
export function forms(root:string) {
  return ["README",...Object.keys(workflows)].map(id => ({file:workflowFile(id),
    text:read(resolve(import.meta.dirname,".."),"handbook/"+id+".md")}))
    .filter(f => !existsSync(resolveFile(root,f.file)))
}
