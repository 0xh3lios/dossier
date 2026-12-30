import { mkdirSync, cpSync, mkdtempSync, rmSync } from "node:fs"
import type { TestContext } from "node:test"
import { pretty, read, replace } from "../src/files.ts"

export function pool(t: TestContext) {
  mkdirSync(".scratch",{recursive:true})
  const root = mkdtempSync(".scratch/pool-")
  t.after(() => rmSync(root,{recursive:true,force:true}))
  cpSync("examples/pool",root,{recursive:true})
  return root
}
export function edit(root:string, file:string, change:(v:any)=>void) {
  const record = JSON.parse(read(root,file))
  change(record)
  replace(root,file,pretty(record))
}

import { load } from "../src/workspace.ts"
import { sign } from "../src/sign.ts"
import { Judgments } from "../src/reviews.ts"

export function judge(root:string,id:string,flags:Record<string,string>={}) {
  const opts = {as:"reader",because:"The assertion and the final balances agree.",...flags}
  const preview = sign(load(root),[id],opts)
  return sign(load(root),[id],{...opts,seen:preview.seen})
}
export function state(root:string,id:string) {
  return new Judgments(load(root)).get(id)
}
