import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { checkPackets } from "./packet.ts"
import { digest, json, order, pretty, read, replace } from "./files.ts"
import { executionRecord } from "./execution.ts"
import { reviews, type Attack, type Reviews, type Review } from "./records/review.ts"
import { comparison, Judgments, reviewable } from "./reviews.ts"
import { record, requireThat, text, unique } from "./schema.ts"
import type { Workspace } from "./workspace.ts"

type Request = Pick<Review,"judgment"|"because"> & {subject:string}
type Flags = Record<string,string>
function requests(w:Workspace,ids:string[],flags:Flags):Request[] {
  if (flags.input && !flags.attacked) {
    requireThat(!ids.length && !flags.because && !flags.object,"Use either addresses or a packet of judgments.")
    const data = flags.key ? readFileSync(resolve(w.root,flags.input),"utf8") : read(w.root,flags.input)
    return data.trim().split(/\r?\n/).map((line,i) => {
      const where = flags.input+" line "+(i+1), row = json(line,where)
      record(row,"subject judgment because",where)
      text(row.subject,"a subject in "+where)
      requireThat(row.judgment === "accept" || row.judgment === "object","Choose accept or object in "+where)
      if (row.because !== undefined) text(row.because,"a reason in "+where)
      return row as Request
    })
  }
  requireThat(ids.length,"Name the subjects to review.")
  return ids.map(subject => ({subject,judgment:flags.object ? "object" : "accept",...flags.because && {because:flags.because}}))
}
function sorted<T>(rows:Record<string,T>) {
  return Object.fromEntries(Object.entries(rows).sort(([a],[b]) => order(a,b)))
}

export function sign(w:Workspace,ids:string[],flags:Flags) {
  const attack = !!flags.attacked
  if (attack) requireThat(ids.length === 1 && flags.input && !flags.object && !flags.as && !flags.because,
    "Name one search and give its independent tests with --input.")
  else requireThat(["author","reader"].includes(flags.as),"Choose --as author or --as reader.")
  if (flags.key) requireThat(flags.input && flags.as === "reader" && !attack,"Use --key with --input and --as reader.")
  const answers = requests(w,ids,flags)
  unique(answers.map(r => r.subject),"Judgments")
  const checked = flags.key ? checkPackets(w,flags.key,answers) : undefined
  const rows = checked?.rows ?? answers
  const packets = checked && {skipped:checked.skipped,withheld:checked.withheld}
  const books = new Map<string,Reviews>(), blockers:string[] = []
  const judgments = new Judgments(w), time = new Date().toISOString()
  const preview = rows.map(({subject,judgment,because}) => {
    const e = w.get(subject), file = e.dir+"/reviews.json"
    requireThat(!w.brokenFiles.has(file),"Repair "+file+" before signing. Keep the saved judgments.")
    requireThat(reviewable.includes(e.kind),"Review evidence, a claim or an argument. A property is decided by its arguments.")
    const book = books.get(file) ?? structuredClone(w.reviewFiles.get(file) ?? {})
    books.set(file,book)
    const receipt = judgments.attempt(e)?.record ?? null
    if (attack) {
      requireThat(e.kind === "search","Choose a search for an independent test.")
      const input = json(read(w.root,flags.input),flags.input)
      record(input,"prior runs found",flags.input)
      const proposal = {...input,words:digest(executionRecord(e))} as Omit<Attack,"time">
      const row = {...proposal,time}
      reviews({attacked:{[subject]:row}},file)
      book.attacked = sorted({...book.attacked,[subject]:row})
      const runs = row.runs.map(id => {
        const run = w.get(id)
        if (judgments.get(id).is === "open") blockers.push("Save a current test for "+id+".")
        return {subject:id,record:run.record,receipt:judgments.attempt(run)?.record ?? null}
      })
      return {subject,file,proposal,record:executionRecord(e),runs,previous:w.attacks.get(subject) ?? null}
    }
    const previous = w.reviews.get(subject) ?? null
    if (previous?.judgment === "object" && (!because?.trim() || judgment !== "accept" || because.trim() === previous.because?.trim()))
      blockers.push("Answer the objection to "+subject+" with --because. "+previous.because)
    if (e.kind !== "claim" || judgment === "object") text(because,"a reason for "+subject+" with --because")
    const {words,below,cited} = comparison(w,e)
    const proposal = {judgment,as:flags.as as Review["as"],...because !== undefined && {because},words,below}
    book.read ??= {}
    book.read[subject] = {...proposal,time}
    return {subject,file,proposal,record:e.record,cited,receipt,previous}
  })
  for (const [file,book] of books) {
    if (book.read) book.read = sorted(book.read)
    reviews(book,file)
  }
  if (!attack) {
    // Test the proposed judgments together, without changing the loaded workspace.
    const proposed = Object.create(w) as Workspace
    proposed.reviews = new Map(w.reviews)
    for (const book of books.values()) for (const [id,row] of Object.entries(book.read!)) proposed.reviews.set(id,row)
    const next = new Judgments(proposed)
    for (const row of rows) if (row.judgment === "accept")
      for (const reason of next.get(row.subject).reasons) blockers.push(row.subject+". "+reason)
  }
  const seen = digest({preview,blockers,...packets}), saved = !!flags.seen && rows.length > 0
  if (flags.seen) requireThat(flags.seen === seen,"Read the current preview and confirm its full code with --seen.")
  if (saved) {
    requireThat(!blockers.length,blockers.join(" "))
    for (const [file,book] of books) replace(w.root,file,pretty(book))
  }
  return {preview,seen,blockers,saved,...packets}
}
