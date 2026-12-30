// The tables. They hold everything the project has checked, in one place, for somebody who works through it.
import { TriangleAlert } from "lucide-react"
import type { AssumptionRow, ClaimRow, EvidenceRow, Issue, PropertyRow } from "../src/model.ts"
import { live } from "./data.ts"
import { ClaimDetail, EvidenceDetail, rerun } from "./evidence.tsx"
import { byReader, byState, capital, kinds, plural, readers, standings, states, total, type Facet, type Index } from "./logic.ts"
import { record, useRoute } from "./route.ts"
import { Table, type Column } from "./table.tsx"
import { Command, Fold, Head, Pill, ReaderMark, Ref, State, Time, useSite } from "./ui.tsx"

const kindOrder = ["run","rule","proof","calculation","search"]
const dossier = (site:Index):Facet<{dossier:string}> => ({id:"dossier",title:"Dossier",all:"All dossiers",of:r => [r.dossier],
  order:site.dossiers.map(d => d.id),label:id => site.dossierOf.get(id)?.title ?? id,group:id => site.dossierOf.get(id)?.group || "Dossiers"})
const reader:Facet<{reader:string}> = {id:"reader",title:"Second reader",all:"Read or not",of:r => [r.reader],order:["unread","changed","objected","read"],label:v => readers[v as keyof typeof readers]}
const state:Facet<{is:string}> = {id:"state",title:"State",all:"Any state",of:r => [r.is === "read" ? "stands" : r.is],order:["violated","open","stands","holds"],label:v => states[v]}

// Work that waits comes before the rows. An empty list takes no room.
function Attention() {
  const {attention:a,claims} = useSite()
  if (!live || !a) return null
  const open = claims.filter(c => c.is === "open").length
  const parts = [a.mistakes.length && plural(a.mistakes.length,"mistake"),a.run.length && plural(a.run.length,"result")+" to run",open && plural(open,"open claim")].filter(Boolean)
  if (!a.mistakes.length && !a.run.length) return null
  const list = (rows:Issue[],run:boolean) => rows.slice(0,40).map((x,i) => <div className="issue" key={i}>
    <p>{x.address ? <Ref id={x.address}/> : <code>{x.file}</code>}</p>{x.reasons?.map((r,k) => <p className="soft" key={k}>{r}</p>)}
    {run && x.address && !x.address.startsWith("requirements/") && <Command text={rerun(x.address)}/>}
  </div>)
  return <div className="attention"><TriangleAlert size={15} aria-hidden/><Fold title={parts.join(" · ")}>{() => <div className="issues">
    {!!a.mistakes.length && <div><h3>Mistakes in the records</h3>{list(a.mistakes,false)}</div>}
    {!!a.run.length && <div><h3>Evidence to run</h3><Command text="dossier run --stale --save"/>{list(a.run,true)}</div>}
  </div>}</Fold></div>
}

export function Bench() {
  const site = useSite(), route = useRoute(), evidence = route.view === "evidence"
  const kind = {title:evidence ? "Type of evidence" : "Shown by",all:"Any evidence",order:kindOrder,label:(v:string) => kinds[v]}
  const claims:Column<ClaimRow>[] = [
    {id:"title",title:"Claim",width:"52%",by:r => r.title,cell:r => <>{r.title}<small>{site.maps.behaviors.get(r.behavior)?.title}</small></>},
    {id:"shown",title:"Shown by",width:"17%",first:"down",by:r => total(r.shown),cell:r => total(r.shown) ? Object.entries(r.shown).map(([k,n]) => <Pill key={k}>{kinds[k]}{n > 1 && " × "+n}</Pill>) : <span className="soft">{r.cites ? "Not shown yet" : "Nothing yet"}</span>},
    {id:"state",title:"State",width:"10%",by:r => byState(r.is),cell:r => <State value={r.is}/>},
    {id:"reader",title:"Second reader",width:"12%",by:r => byReader(r.reader),cell:r => <ReaderMark value={r.reader}/>},
    {id:"uses",title:"Arguments",width:"9%",number:true,first:"down",by:r => r.uses,cell:r => r.uses || <span className="soft">0</span>}
  ]
  const facts:Column<EvidenceRow>[] = [
    {id:"title",title:"Evidence",width:"45%",by:r => r.title,cell:r => <>{r.title}<small>{site.dossierOf.get(r.dossier)?.title}</small></>},
    {id:"kind",title:"Type",width:"12%",by:r => kindOrder.indexOf(r.kind),cell:r => <Pill>{kinds[r.kind]}</Pill>},
    {id:"result",title:"Last result",width:"13%",by:r => r.result,cell:r => <>{capital(r.result)}{r.is === "open" && <small className="warn">Needs a new run or review</small>}</>},
    {id:"time",title:"Run on",width:"11%",first:"down",by:r => r.time ? Date.parse(r.time) : 0,cell:r => r.time ? <Time value={r.time}/> : <span className="soft">Never</span>},
    {id:"reader",title:"Second reader",width:"11%",by:r => byReader(r.reader),cell:r => <ReaderMark value={r.reader}/>},
    {id:"uses",title:"Claims",width:"8%",number:true,first:"down",by:r => r.uses,cell:r => r.uses || <span className="soft">0</span>}
  ]
  return <div className="bench">
    <div className="bench-head"><Head title={evidence ? "Evidence" : "Claims"}>{evidence ? "The tests, rules, proofs, calculations and searches, with their last results." : "Every statement about the contracts, and what shows it."}</Head></div>
    {evidence ? <Table key="evidence" name="Evidence" noun={["piece of evidence","pieces of evidence"]} search="Filter evidence" rows={site.evidence} columns={facts} id={r => r.address} above={<Attention/>}
      text={r => [r.title,r.address,site.dossierOf.get(r.dossier)?.title]} facets={[dossier(site),{id:"kind",...kind,of:r => [r.kind]},state,reader,
        {id:"result",title:"Last result",all:"Any result",of:r => [r.result],label:capital}]}
      detail={r => <EvidenceDetail address={r.address}/>}/> :
      <Table key="claims" name="Claims" noun={["claim","claims"]} rows={site.claims} columns={claims} id={r => r.address} above={<Attention/>}
        text={r => [r.title,r.address,site.maps.behaviors.get(r.behavior)?.title,site.dossierOf.get(r.dossier)?.title]}
        facets={[dossier(site),{id:"kind",...kind,of:r => Object.keys(r.shown).length ? Object.keys(r.shown) : ["none"],order:[...kindOrder,"none"],label:v => kinds[v] ?? "Not shown yet"},state,reader,
          {id:"used",title:"Arguments",all:"Used or not",of:r => [r.uses ? "yes" : "no"],order:["yes","no"],label:v => v === "yes" ? "Used in an argument" : "Not used"}]}
        detail={r => <ClaimDetail address={r.address}/>}/>}
  </div>
}

export function Properties() {
  const site = useSite(), topics = new Map(site.propertyTopics.map(t => [t.id,t.title]))
  const columns:Column<PropertyRow>[] = [
    {id:"title",title:"Property",width:"50%",by:r => r.title,cell:r => <>{r.title}<small>{r.statement}</small></>},
    {id:"state",title:"Answer",width:"14%",by:r => byState(r.is),cell:r => <State value={r.is}/>},
    {id:"topic",title:"About",width:"16%",by:r => site.propertyTopics.findIndex(t => t.id === r.topic),cell:r => topics.get(r.topic)},
    {id:"standing",title:"Stated as",width:"11%",by:r => r.standing,cell:r => standings[r.standing]},
    {id:"arguments",title:"Arguments",width:"9%",number:true,first:"down",by:r => r.arguments,cell:r => r.arguments}
  ]
  return <div className="bench">
    <div className="bench-head"><Head title="Properties">What people should be able to count on. An answer needs an accepted argument for the whole statement.</Head></div>
    <Table name="Properties" noun={["property","properties"]} rows={site.properties} columns={columns} id={r => r.address} href={r => record(r.address)} text={r => [r.title,r.statement,r.address]}
      facets={[{id:"topic",title:"About",all:"All subjects",of:r => [r.topic],order:[...topics.keys()],label:v => topics.get(v) ?? v},state,
        {id:"standing",title:"Stated as",all:"Any kind",of:r => [r.standing],label:v => standings[v]}]}/>
  </div>
}

export function Assumptions() {
  const site = useSite(), topics = new Map(site.assumptionTopics.map(t => [t.id,t.title]))
  const columns:Column<AssumptionRow>[] = [
    {id:"title",title:"Assumption",width:"66%",by:r => r.title,cell:r => <>{r.title}<small>{r.statement}</small></>},
    {id:"topic",title:"About",width:"22%",by:r => site.assumptionTopics.findIndex(t => t.id === r.topic),cell:r => topics.get(r.topic)},
    {id:"uses",title:"Arguments",width:"12%",number:true,first:"down",by:r => r.uses,cell:r => r.uses}
  ]
  return <div className="bench">
    <div className="bench-head"><Head title="Assumptions">What several arguments take for granted. If one of these is wrong, look at every argument that uses it.</Head></div>
    <Table name="Assumptions" noun={["assumption","assumptions"]} rows={site.assumptions} columns={columns} id={r => r.address} href={r => record(r.address)} text={r => [r.title,r.statement,r.address]}
      facets={[{id:"topic",title:"About",all:"All subjects",of:r => [r.topic],order:[...topics.keys()],label:v => topics.get(v) ?? v}]}/>
  </div>
}
