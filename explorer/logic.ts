// Everything that can be decided without a screen: which rows match, in what order, and how a result is said.
import type { AssumptionRow, BehaviorRow, Catalog, ClaimRow, DossierRow, EvidenceRow, PropertyRow, Reader, System, Topic } from "../src/model.ts"

export const kinds:Record<string,string> = {run:"Test",rule:"Prover rule",proof:"Proof",calculation:"Calculation",search:"Search",project:"Prover project"}
export const roles:Record<string,string> = {supports:"Supports",illustrates:"Example",assumes:"Assumes",challenges:"Objection"}
export const states:Record<string,string> = {holds:"Holds",violated:"Does not hold",open:"Open",stands:"Stands",read:"Stands"}
export const readers:Record<Reader,string> = {read:"Read",changed:"Changed since",objected:"Objected",unread:"Not read"}
export const standings:Record<string,string> = {description:"Description",conjecture:"Conjecture",expectation:"Expectation",proposal:"Proposal",requirement:"Requirement"}

export const count = (n:number) => n.toLocaleString("en-US")
export const plural = (n:number,one:string,many = one+"s") => count(n)+" "+(n === 1 ? one : many)
export const capital = (s:string) => s.slice(0,1).toUpperCase()+s.slice(1)
// "world-chain" and "world-chain:0x12…" become "World Chain".
export const network = (id:string) => id.split(":")[0].split("-").map(capital).join(" ")
export const short = (id:string) => {
  const native = id.slice(id.indexOf(":")+1)
  return native.length > 16 ? native.slice(0,6)+"…"+native.slice(-4) : native
}

// An index over the catalog. Every link in the pages goes through it, so a missing record never breaks a page.
export function index(c:Catalog) {
  const by = <T,>(rows:T[],id:(row:T) => string) => new Map(rows.map(r => [id(r),r]))
  const at = (r:{address:string}) => r.address
  const claimsOf = Map.groupBy(c.claims,r => r.behavior)
  const place = new Map<string,{system:System,topic:Topic}>()
  for (const system of c.systems) for (const topic of system.topics) for (const g of topic.groups) for (const id of g.behaviors)
    if (!place.has(id)) place.set(id,{system,topic})
  const dossiers = by<DossierRow>(c.dossiers,d => d.id), named = by(c.named,at)
  const maps = {behaviors:by<BehaviorRow>(c.behaviors,at),claims:by<ClaimRow>(c.claims,at),evidence:by<EvidenceRow>(c.evidence,at),
    properties:by<PropertyRow>(c.properties,at),assumptions:by<AssumptionRow>(c.assumptions,at),named}
  const titleOf = (id:string):string | undefined => dossiers.get(id)?.title ?? Object.values(maps).map(m => m.get(id)?.title).find(Boolean)
  return {...c,...{maps,dossierOf:dossiers,claimsOf,place,titleOf}}
}
export type Index = ReturnType<typeof index>

// All words have to occur, in any order.
export function matches(query:string,...texts:(string | undefined)[]) {
  const body = texts.join(" ").toLowerCase()
  return query.toLowerCase().split(/\s+/).every(word => body.includes(word))
}

export type Facet<T> = {id:string, title:string, all:string, of:(row:T) => string[], label?:(value:string) => string, order?:string[], group?:(value:string) => string}
export type Chosen = (id:string) => string
// Rows that pass every filter, and for each filter how many rows each choice would leave.
export function select<T>(rows:T[],facets:Facet<T>[],chosen:Chosen,text:(row:T) => (string | undefined)[]) {
  const q = chosen("q").trim()
  const found = q ? rows.filter(r => matches(q,...text(r))) : rows
  const passes = (r:T,except?:string) => facets.every(f => f.id === except || !chosen(f.id) || f.of(r).includes(chosen(f.id)))
  const choices = facets.map(f => {
    const n = new Map<string,number>()
    for (const r of found) if (passes(r,f.id)) for (const v of new Set(f.of(r))) n.set(v,(n.get(v) ?? 0)+1)
    const picked = chosen(f.id)
    if (picked && !n.has(picked)) n.set(picked,0)
    const values = [...n.keys()].sort((a,b) => f.order ? f.order.indexOf(a)-f.order.indexOf(b) : 0)
    return {facet:f,items:values.map(v => ({value:v,count:n.get(v)!,label:f.label?.(v) ?? v,group:f.group?.(v)}))}
  })
  return {rows:found.filter(r => passes(r)),choices}
}

export type Sorts<T> = Record<string,(row:T) => string | number>
// "uses" sorts one way and "-uses" the other. Equal rows keep the reading order.
export function sorted<T>(rows:T[],sorts:Sorts<T>,order:string) {
  const down = order.startsWith("-"), by = sorts[down ? order.slice(1) : order]
  if (!by) return rows
  const collator = new Intl.Collator("en",{numeric:true,sensitivity:"base"})
  return rows.map((row,i) => ({row,i,v:by(row)})).sort((a,b) =>
    (typeof a.v === "number" && typeof b.v === "number" ? a.v-b.v : collator.compare(String(a.v),String(b.v)))*(down ? -1 : 1) || a.i-b.i).map(x => x.row)
}
// The first press shows what matters: large numbers first, words from A.
export const press = (order:string,id:string,first:"up" | "down") => {
  const steps = first === "up" ? [id,"-"+id,""] : ["-"+id,id,""]
  return steps[(steps.indexOf(order)+1) % 3]
}

const rank = (list:string[]) => (v:string) => list.indexOf(v)
export const byState = rank(["violated","open","stands","read","holds"]), byReader = rank(["objected","changed","unread","read"])
export const total = (shown:Record<string,number>) => Object.values(shown).reduce((a,b) => a+b,0)

// Only fixed words and counts go in this line. The reasons themselves stay below it.
export function reasonLine(reasons:string[]) {
  const text = reasons.join(" ")
  if (/Answer the (objection|challenge)/.test(text)) return "An objection waits for an answer."
  if (text.includes("Accepted arguments disagree")) return "Accepted arguments disagree."
  if (text.includes("Accept an argument for the whole")) return "No accepted argument covers the whole statement."
  if (text.includes("Accept the present argument")) return "Nobody has accepted this argument yet."
  if (text.includes("Rests on a model alone")) return "Only a model supports this."
  const runs = new Set([...text.matchAll(/Run (\S+) and save its receipt/g)].map(m => m[1]))
  if (runs.size) return runs.size === 1 ? "One result is missing." : count(runs.size)+" results are missing."
  if (/changed|Repeat /.test(text)) return "A result needs checking again."
  if (/Supply the file|checkout|pinned bytes|not on this computer/.test(text)) return "A source file is missing or has changed."
  if (/Resolve assumption/.test(text)) return "An assumption is still open."
  return reasons.length > 1 ? plural(reasons.length,"reason")+" to check." : reasons[0] ?? ""
}

export function command(parts:string[]) {
  return parts.map(s => /^[\w./@=:,+-]+$/.test(s) ? s : "'"+s.replaceAll("'","'\\''")+"'").join(" ")
}

// A link to a claim opens its behavior.
export function pageOf(address:string) {
  const parts = address.split("/")
  return parts.length === 5 && parts[3] === "claims" ? parts.slice(0,3).join("/") : address
}

// Columns from left to right follow the calls. A circle of calls ends at the node that was reached first.
export function layers(nodes:string[],edges:{from:string,to:string}[]) {
  const next = Map.groupBy(edges.filter(e => e.from !== e.to),e => e.from), level = new Map<string,number>(), path = new Set<string>()
  const visit = (id:string):number => {
    if (level.has(id)) return level.get(id)!
    if (path.has(id)) return -1
    path.add(id)
    const depth = 1+Math.max(-1,...(next.get(id) ?? []).map(e => visit(e.to)))
    path.delete(id)
    level.set(id,depth)
    return depth
  }
  for (const id of nodes) visit(id)
  const last = Math.max(0,...level.values()), columns:string[][] = Array.from({length:last+1},() => [])
  for (const id of nodes) columns[last-level.get(id)!].push(id)
  // Put a node near those that call it, to keep the lines short.
  const row = new Map<string,number>()
  for (const column of columns) {
    const pull = (id:string) => {
      const from = edges.filter(e => e.to === id && row.has(e.from)).map(e => row.get(e.from)!)
      return from.length ? from.reduce((a,b) => a+b,0)/from.length : nodes.indexOf(id)/nodes.length*column.length
    }
    const order = new Map(column.map(id => [id,pull(id)]))
    column.sort((a,b) => order.get(a)!-order.get(b)!).forEach((id,i) => row.set(id,i))
  }
  return columns.filter(c => c.length)
}

const tokens = /(\/\/[^\n]*|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b(\d[\d_.]*(?:e\d+)?|0x[\da-fA-F]+)\b|\b(abstract|action|address|assert|async|await|bool|bytes\d*|calldata|catch|class|const|contract|def|else|emit|event|export|external|extends|false|fn|for|from|function|if|import|int\d*|interface|internal|invariant|is|let|lemma|library|mapping|memory|model|modifier|new|override|payable|private|public|pure|require|return|returns|revert|rule|state|storage|string|struct|theorem|throw|true|try|type|uint\d*|using|view|virtual|while)\b/g
export type Token = {text:string, kind?:"comment" | "string" | "number" | "word"}
export function paint(code:string,file = ""):Token[] {
  const out:Token[] = []
  let at = 0
  for (const m of code.matchAll(tokens)) {
    // Two dashes start a comment in Lean and Spock only.
    if (m[1]?.startsWith("--") && !/\.(lean|spock)$/.test(file)) continue
    if (m.index > at) out.push({text:code.slice(at,m.index)})
    out.push({text:m[0],kind:m[1] ? "comment" : m[2] ? "string" : m[3] ? "number" : "word"})
    at = m.index+m[0].length
  }
  if (at < code.length) out.push({text:code.slice(at)})
  return out
}
