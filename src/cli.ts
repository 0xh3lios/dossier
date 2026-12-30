import type { Answer, Table } from "./authority.ts"
import { commandLine, exitCode } from "./commands.ts"
import { pretty } from "./files.ts"
import { alias, brief } from "./sentences.ts"
import type { Brief } from "./content.ts"
import type { Workflow } from "./model.ts"

// An answer in the terminal is a sentence and a table. Narrow columns keep both on one screen.
function table(rows:string[][]) {
  const cells = rows.map(row => row.map(text => text.split("\n").flatMap(line => line.match(/.{1,44}(?:\s|$)|\S+/g) ?? [""])))
  const widths = cells[0].map((_,i) => Math.max(...cells.flatMap(row => row[i].map(line => line.trimEnd().length))))
  return cells.map(row => Array.from({length:Math.max(...row.map(c => c.length))},(_,i) =>
    row.map((c,k) => (c[i] ?? "").trimEnd().padEnd(widths[k])).join("  ").trimEnd()).join("\n")).join("\n")
}
const tables = (list:Table[] = []) => list.map(t => table([t.columns,...t.rows]))
const left = (omissions:string[]) => omissions.length ? "Left out\n"+omissions.map(o => "  "+o).join("\n") : ""
function told(a:Answer) {
  const cell = (r:Answer["rows"][number],k:Answer["columns"][number][0]) => {
    if (k === "who" && r.account && !alias(r.account) && !r.who.includes(brief(r.account))) return r.who+"\n"+brief(r.account)
    return [r[k] ?? ""].flat().map(String).join("\n") || (k === "through" ? "directly" : "")
  }
  return [a.title+(a.now ? ", now "+a.now : ""),a.short,a.rows.length && table([a.columns.map(([,label]) => label),...a.rows.map(r => a.columns.map(([k]) => cell(r,k)))]),
    ...tables(a.tables),a.question === "diff" && left(a.omissions),a.lines.join("\n"),a.places && "Add "+(a.places[0].per ? "--per \""+a.places[0].per+"\"" : "--on "+a.places[0].on)+" to ask about one of the "+a.places.length+".",a.folds.length && "Add --json for "+a.folds.map(f => "“"+f.title+"”").join(", ")+" and the source lines."].filter(Boolean).join("\n\n")
}

// Everything for one introduction, in the order in which somebody needs it.
function part(b:Brief & {example:unknown}) {
  const indent = (text:string) => text.split("\n").map(l => "  "+l).join("\n")
  return [b.part+". "+b.title,{empty:"Nobody has written this part.",filled:"The file fits the records in form. Whether its sentences say what the claims say is for you to check.",check:"This part needs another look.",broken:"The file cannot be used."}[b.state],...b.reasons.map(r => "  "+r),"",b.purpose,"Shown: "+b.shown,"Without it: "+b.without,"",
    "Write "+b.file,...Object.entries(b.fields).map(([k,v]) => "  "+k+". "+v),"","Start from",indent(pretty(b.template).trimEnd()),
    ...b.written ? ["","Written now",indent(b.written.trimEnd())] : [],"","A finished one, from the pool",indent(pretty(b.example).trimEnd()),
    ...b.dossiers ? ["","Dossiers",...b.dossiers.map(d => "  "+d.address+". "+d.title+". "+d.summary+" "+(d.open ? "["+d.open+" of "+d.claims+" claims open]" : "["+d.claims+" claims, none open]"))] : [],
    ...b.records.length ? ["","Records"] : [],
    ...b.records.flatMap(r => ["",r.address+". "+r.title,"  "+r.description,...r.refusal ? ["  Refused: "+r.refusal] : [],...(r.limits ?? []).map(l => "  Not shown: "+l),
      ...r.claims.flatMap(c => ["  ["+c.state+"] "+c.address,"    "+c.statement,...([["When",c.when],["Except",c.except],["So",c.so],["Missing",c.gap]] as const).flatMap(([k,v]) => v ? ["    "+k+": "+v] : []),
        ...(c.why ?? []).filter(x => x !== c.gap).map(x => "    Open because: "+x),
        ...(c.evidence ?? []).flatMap(e => ["    "+({supports:"Support",illustrates:"Example",assumes:"Assumption",challenges:"Objection"})[e.role]+" "+e.address+", "+e.result.toLowerCase()+": "+e.shows,...(e.asks ?? []).map(a => "      Searched for: "+a)])])]),
    ...b.properties.length ? ["",b.part === "site" ? "Properties" : "Properties that rest on these claims",...b.properties.map(x => "  ["+x.answer+"] "+x.address+". "+x.statement)] : []].join("\n")
}

function words(value:any):string {
  if (value.template) return part(value)
  if (value.matches) return ["Several parts match. Choose one.",...value.matches.map((m:any) => "  "+m.id+"  "+m.title+", "+m.state)].join("\n")
  if (value.usage) return value.usage.join("\n")
  if (value.open && value.parts) {
    const {total,filled,check,broken} = value.parts, written = filled+check, again = check+broken
    return ["Built "+value.title+". Open "+value.open,
      (filled === total ? "All "+total+" parts are written." : written+" of "+total+" parts are written"+(again ? ", and "+again+(again === 1 ? " needs" : " need")+" another look" : "")+"."+(written < total ? " The others show their defaults." : ""))+" See "+value.list,
      ...value.attention.flatMap((a:any) => ["  "+a.file+({check:" needs another look",broken:" cannot be used",empty:" is still empty"} as Record<string,string>)[a.state],...a.reasons.map((r:string) => "    "+r)]),
      value.left.length && "Left out "+value.left.length+". Add --json for the list.",
      value.problems && "The records have "+value.problems+(value.problems === 1 ? " mistake" : " mistakes")+". See dossier verify."].filter(Boolean).join("\n")
  }
  if (value.topics) return ["Methods",...value.topics.map((t:string) => "  dossier guide "+t),"How this project works",
    ...value.handbook.map((h:Workflow) => "  "+h.file+"  "+h.title+(!h.written ? ". Missing, see dossier new handbook" :
      h.open.length ? ". Open questions "+h.open.length : ""))].join("\n")
  if (value.text) return value.text
  if (value.answers) return value.answers.map((a:any) => a.address+"  "+a.title).join("\n") || "No matches."
  if (value.mistakes) {
    const list = (rows:any[]) => rows.map(i => [i.address,i.file,i.is,...i.reasons].filter(Boolean).join(" "))
    const {count,files} = value.missingSources
    return ["Checked "+value.checked+" records.",
      count+(count === 1 ? " pinned source is" : " pinned sources are")+" not on this computer.",...files ?? [],
      "Mistakes in the records",...list(value.mistakes),
      "Evidence to run",...list(value.run),"Words to read",
      ...value.unread.flatMap((g:any) => [g.dossier+"  "+g.count,...g.addresses ?? []]),
      "Open or violated properties",...list(value.properties),
      ...value.handbook?.length ? ["Workflows to write down",...list(value.handbook)] : [],
      ...value.standing ? ["Standing",...Object.entries(value.standing).map(([id,s]:[string,any]) => id+"  "+s.is)] : []].join("\n")
  }
  if (value.writes) return [...value.writes.flatMap((w:any) => [w.file+(w.exists ? " changes" : " is new"),w.text ?? pretty(w.record)]),
    value.saved ? "Saved." : "Nothing is saved yet. Repeat with --save."].join("\n")
  if (value.rows) return told(value)
  if (value.list) return value.list.map((a:Answer & {id:string}) => "# "+a.id+"\n"+told(a)).join("\n\n")
  if (value.short) return [value.title,value.short,...tables(value.tables),left(value.tree.omissions),"Add --json for every case."].filter(Boolean).join("\n\n")
  if (value.standing) {
    const {is,reasons,receipt,review} = value.standing
    const judgment = review && [review.as,review.judgment,review.time,review.current ? "" : "Comparison changed.",
      review.because].filter(Boolean).join(" ")
    return [value.title,value.address+" in "+value.file,is,...reasons,receipt,judgment,
      ...value.missingSources?.map((name:string) => "The code for "+name+" is not on this computer.") ?? [],
      value.search && pretty(value.search),value.applications && pretty(value.applications),pretty(value.record),
      value.restsOn.length && "Rests on "+value.restsOn.join(", "),
      value.usedBy.length && "Used by "+value.usedBy.join(", ")].filter(Boolean).join("\n")
  }
  return pretty(value)
}

const argv = process.argv.slice(2)
try {
  const result = await commandLine(argv)
  console.log(argv.includes("--json") ? JSON.stringify(result) : words(result))
  process.exitCode = exitCode(result)
} catch (err) {
  const message = err instanceof Error ? err.message : String(err)
  if (argv.includes("--json")) console.log(JSON.stringify({error:message}))
  else console.error(message)
  process.exitCode = 1
}
