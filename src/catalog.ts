// Every row that a list, an outline or the search shows. The judgments come from Answers.
import { basename } from "node:path"
import type { Answers } from "./answers.ts"
import type { AssumptionRow, BehaviorRow, Catalog, Chain, ClaimRow, Connection, DossierRow, EvidenceRow, NamedRow, Party, PropertyRow,
  Reader, Subject, System, Topic } from "./model.ts"
import type { Receipt } from "./records/receipt.ts"
import type { Search } from "./records/searches.ts"
import type { Behavior, Claim, Link, Use } from "./records/section.ts"
import type { Group, Topic as Outline } from "./records/workspace.ts"
import type { Standing } from "./reviews.ts"
import { capital } from "./sentences.ts"
import type { Workspace } from "./workspace.ts"

export function reader({review:r}:Standing):Reader {
  if (r?.as !== "reader") return "unread"
  return r.judgment === "object" ? "objected" : r.current ? "read" : "changed"
}
export const slug = (text:string) => text.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "part"
const evidence = ["run","calculation","proof","search","rule"]

// A search answers one question for each target. The row says whether every answer is the one that was expected.
function outcome(kind:string,record:any,last?:Receipt) {
  if (!last) return "No result"
  if (kind === "rule") return last.rules?.find(r => r.name === record.name)?.result ?? "No result"
  if (kind !== "search" || last.outcome !== "finished") return last.outcome
  const targets = (record as Search).looks_for.map(t => ({t,r:last.targets?.find(r => r.id === t.id)}))
  if (targets.some(({r}) => !r || !r.reached && !r.complete)) return "unfinished"
  return targets.every(({t,r}) => r!.reached === (t.expect === "possible")) ? "as expected" : "unexpected"
}

// A participant has the title of its contract. Any other name says at its end what it is.
export function label(w:Workspace,id:string) {
  return w.index.contracts.get(id)?.title ?? capital(id.split("/").at(-1)!.replaceAll("-"," "))
}
export function mapOf(w:Workspace,behaviors:string[]):System["map"] {
  const connections:Connection[] = behaviors.flatMap(behavior => ((w.entries.get(behavior)?.record.links ?? []) as Link[]).map(l => ({...l,behavior})))
  const nodes:Party[] = [...new Set(connections.flatMap(c => [c.from,c.to]))].map(id => ({id,label:label(w,id)}))
  return nodes.length > 1 ? {nodes,connections} : undefined
}

export const behaviorsOf = (s:System) => s.topics.flatMap(t => t.groups.flatMap(g => g.behaviors))

// Without any content the outline of the project gives the order: a group is a system and each of its dossiers is a topic.
export function outline(w:Workspace,dossiers:DossierRow[]):System[] {
  const known = new Map(dossiers.map(d => [d.id,d])), used = new Set<string>()
  // Two groups can have the same title. The heading above the second one tells them apart.
  const unique = (title:string,path:string[]) => {
    let id = [title,[path.at(-1),title].join(" "),[...path,title].join(" ")].map(slug).find(x => !used.has(x)) ?? ""
    for (let n=2;!id || used.has(id);n++) id = slug(title)+"-"+n
    used.add(id)
    return id
  }
  const walk = (groups:Group[],path:string[]):System[] => groups.flatMap(g => {
    const topics:Topic[] = (g.dossiers ?? []).flatMap(id => {
      const d = known.get(id)
      return d ? [{id,title:d.title,summary:d.summary,groups:d.sections.filter(s => s.behaviors.length).map(s => ({title:s.title,behaviors:s.behaviors}))}] : []
    })
    const own:System[] = topics.length ? [{id:unique(g.title,path),title:g.title,...path.length && {group:path.join(" / ")},topics}] : []
    return [...own,...walk(g.groups ?? [],[...path,g.title])]
  })
  return walk((w.entries.get("workspace")?.record.groups ?? []) as Group[],[]).map(s => {
    const map = mapOf(w,behaviorsOf(s))
    return {...s,...map && {map}}
  })
}

export function catalog(w:Workspace,answers:Answers,readings:Chain[]):Catalog {
  const entries = [...w.entries.values()], workspace = w.entries.get("workspace")?.record
  const judged = (id:string) => answers.judgments.get(id)
  const uses = new Map<string,number>()
  const count = (id:string) => uses.set(id,(uses.get(id) ?? 0)+1)
  for (const e of entries) {
    if (e.kind === "claim") for (const id of new Set((e.record as Claim).evidence.map(u => e.owner+"/"+u.from))) count(id)
    if (e.kind === "argument") for (const id of new Set<string>(e.record.evidence)) count(id)
    if (e.kind === "localAssumption" && e.record.shared) count(e.record.shared)
  }
  const claims:ClaimRow[] = [], facts:EvidenceRow[] = [], behaviors:BehaviorRow[] = [], named:NamedRow[] = []
  for (const {address,kind,record:r,owner} of entries) {
    if (kind === "claim") {
      const s = judged(address), shown:Record<string,number> = {}
      for (const u of r.evidence as Use[]) if (u.role === "supports") {
        const type = u.from.split("/")[0]
        shown[type] = (shown[type] ?? 0)+1
      }
      claims.push({address,title:r.statement,behavior:address.slice(0,address.lastIndexOf("/claims/")),dossier:owner,is:s.is,reader:reader(s),shown,cites:r.evidence.length,uses:uses.get(address) ?? 0,...r.gap && {gap:true}})
    } else if (evidence.includes(kind)) {
      const s = judged(address), last:Receipt | undefined = s.receipt ? w.get(s.receipt).record : undefined
      facts.push({address,title:r.title ?? r.name,kind,dossier:owner,is:s.is,reader:reader(s),result:outcome(kind,r,last),...last && {time:last.time},uses:uses.get(address) ?? 0})
    } else if (kind === "behavior") {
      const b = r as Behavior
      behaviors.push({address,title:b.title,description:b.description,dossier:owner,claims:b.claims.length,
        open:b.claims.filter(c => judged(address+"/claims/"+c.id).is === "open").length})
    } else if (["setting","right","act","requirement"].includes(kind)) named.push({address,title:r.title ?? r.says,kind,dossier:owner})
  }
  const groupOf = new Map<string,string>()
  const walk = (groups:Group[]) => { for (const g of groups) { for (const id of g.dossiers ?? []) groupOf.set(id,g.title); walk(g.groups ?? []) } }
  walk(workspace?.groups ?? [])
  const order = [...groupOf.keys()]
  const dossiers:DossierRow[] = entries.filter(e => e.kind === "dossier").map(({address:id,record:r}) => ({id,title:r.title,summary:r.summary,group:groupOf.get(id) ?? "",
    sections:(r.sections as string[]).filter(k => w.entries.has(id+"/"+k)).map(k => {
      const address = id+"/"+k, s = w.get(address).record
      return {address,title:s.title,behaviors:(s.behaviors as Behavior[]).map(b => address+"/"+b.id)}
    })})).sort((a,b) => order.indexOf(a.id)-order.indexOf(b.id))
  // Tables follow the reading order of the project until somebody sorts them.
  const rank = new Map(dossiers.map((d,i) => [d.id,i]))
  const inOrder = <T extends {dossier:string}>(rows:T[]) => rows.sort((a,b) => (rank.get(a.dossier) ?? 0)-(rank.get(b.dossier) ?? 0))
  const topics = (list:Outline[] = []):Subject[] => list.map(({id,title,summary}) => ({id,title,summary}))
  const each = <T>(list:Outline[] = [],folder:string,row:(id:string,r:any,topic:string) => T) =>
    list.flatMap(t => t.children.map(key => folder+"/"+key).filter(id => w.entries.has(id)).map(id => row(id,w.get(id).record,t.id)))
  const cases = new Map<string,number>()
  for (const e of entries) if (e.kind === "argument") cases.set(e.record.conclusion,(cases.get(e.record.conclusion) ?? 0)+1)
  return {
    title:basename(w.root).replace(/^\.+/,"") || "Project",systems:outline(w,dossiers),dossiers,behaviors:inOrder(behaviors),claims:inOrder(claims),evidence:inOrder(facts),
    propertyTopics:topics(workspace?.properties),assumptionTopics:topics(workspace?.assumptions),
    properties:each(workspace?.properties,"properties",(address,r,topic):PropertyRow =>
      ({address,title:r.title,statement:r.statement,topic,is:judged(address).is,standing:r.standing,arguments:cases.get(address) ?? 0})),
    assumptions:each(workspace?.assumptions,"assumptions",(address,r,topic):AssumptionRow =>
      ({address,title:r.title,statement:r.statement,topic,uses:uses.get(address) ?? 0})),
    named,readings,
    pins:Object.fromEntries(Object.entries(w.pins).map(([id,{repository,commit}]) => [id,{repository,commit}]))
  }
}
