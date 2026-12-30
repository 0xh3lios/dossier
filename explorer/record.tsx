// One page for one record. A claim opens on the page of its behavior.
import { useLayoutEffect } from "react"
import { Button } from "react-aria-components"
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight } from "lucide-react"
import type { Page } from "../src/model.ts"
import { placeOf } from "../src/places.ts"
import type { Dossier } from "../src/records/dossier.ts"
import type { Property } from "../src/records/property.ts"
import type { Behavior, Example } from "../src/records/section.ts"
import { AuthorityRecord, ReadingRecord } from "./authority.tsx"
import { available, live, useData } from "./data.ts"
import { Argued, ClaimDetail, EvidenceBody } from "./evidence.tsx"
import { count, kinds, network, pageOf, plural, standings, total } from "./logic.ts"
import { record, url } from "./route.ts"
import { Code, CopyButton, Empty, Facts, Files, Fold, Head, Judgment, Notes, Pill, ReaderMark, Ref, Row, State, useSite, Wait } from "./ui.tsx"

function ExampleTable({example:e}:{example:Example}) {
  return <figure className="example"><figcaption>{e.title}</figcaption>{e.start && <p>{e.start}</p>}
    <div className="scroll" tabIndex={0} role="region" aria-label={e.title}><table className="plain-table"><thead><tr>{e.columns.map(c => <th scope="col" key={c}>{c}</th>)}</tr></thead>
      <tbody>{e.rows.map((r,i) => <tr key={i}>{r.map((x,k) => k ? <td key={k} data-label={e.columns[k]}>{x}</td> : <th scope="row" key={k}>{x}</th>)}</tr>)}</tbody></table></div><small>{e.origin}</small></figure>
}

function BehaviorPage({page:p,claim}:{page:Page<Behavior>,claim:string}) {
  const site = useSite(), r = p.record, rows = site.claimsOf.get(p.address) ?? [], order = site.place.get(p.address)
  const all = order?.topic.groups.flatMap(g => g.behaviors) ?? [], at = all.indexOf(p.address), [before,after] = [all[at-1],all[at+1]]
  useLayoutEffect(() => { if (claim) document.getElementById(claim)?.scrollIntoView({block:"nearest"}) },[claim])
  return <><Head title={p.title}><p>{r.description}</p></Head>
    <section><h2>Claims <span className="number">{rows.length}</span></h2><div className="claims">{rows.map(c => {
      const open = c.address === claim
      return <article className={open ? "claim open" : "claim"} id={c.address} key={c.address}>
        <Button className="claim-toggle" aria-expanded={open} onPress={() => { const next = record(open ? p.address : c.address); history.replaceState(null,"",next); dispatchEvent(new HashChangeEvent("hashchange")) }}>
          {open ? <ChevronDown size={15} aria-hidden/> : <ChevronRight size={15} aria-hidden/>}<span className="claim-text">{c.title}</span>
          <span className="claim-marks">{Object.keys(c.shown).map(k => <Pill key={k}>{kinds[k]}</Pill>)}{!total(c.shown) && <span className="soft">{c.cites ? "Not shown yet" : "No evidence yet"}</span>}{c.is === "open" && <State value="open"/>}<ReaderMark value={c.reader}/></span></Button>
        {open && <div className="claim-body"><ClaimDetail address={c.address} context={false}/></div>}
      </article>
    })}</div></section>
    {r.example && <ExampleTable example={r.example}/>}
    {r.refusal && <section><h2>When the call is refused</h2><p>{r.refusal}</p></section>}
    {!!r.limits?.length && <section><h2>What this page does not show</h2><Notes items={r.limits}/></section>}
    {!!r.links?.length && <section><h2>Connections</h2><ul className="notes">{r.links.map((l,i) => <li key={i}>{l.title}{l.when && <span className="soft"> {l.when}</span>}</li>)}</ul></section>}
    {!!r.sources.length && <section><h2>The code this describes</h2>{r.sources.length === 1 && available(r.sources[0]) ? <Code place={r.sources[0]}/> : <Files items={r.sources}/>}</section>}
    {!!(p.before?.length || p.after?.length) && <section><h2>Related behaviors</h2>{[...p.before ?? [],...p.after ?? []].filter((v,i,list) => v.address !== p.address && list.findIndex(x => x.address === v.address) === i).slice(0,12).map(v => <p key={v.address}><Ref id={v.address}>{v.title}</Ref></p>)}</section>}
    {(before || after) && <nav className="pager" aria-label="Neighbors in this topic">{before ? <a href={record(before)}><ArrowLeft size={15} aria-hidden/><span><small>Before</small>{site.titleOf(before)}</span></a> : <span/>}
      {after && <a href={record(after)}><span><small>Next</small>{site.titleOf(after)}</span><ArrowRight size={15} aria-hidden/></a>}</nav>}
  </>
}

function PropertyPage({page:p}:{page:Page<Property>}) {
  const r = p.record, site = useSite(), topic = site.propertyTopics.find(t => t.id === site.maps.properties.get(p.address)?.topic)
  return <><Head title={p.title}><p>{r.statement}</p></Head>
    <div className="verdict">{p.standing && <State value={p.standing.is}/>}<span className="soft">{standings[r.standing]}{topic && " · "+topic.title}</span></div>
    {p.standing && !!p.standing.reasons.length && <Judgment standing={{...p.standing,review:undefined}} quiet/>}
    <section><h2>What it covers</h2><p>{r.scope}</p></section>
    <section><h2>Arguments <span className="number">{p.arguments?.length ?? 0}</span></h2>{p.arguments?.map(a => <Argued key={a.address} a={a}/>)}{!p.arguments?.length && <Empty>Nobody has argued for or against this yet.</Empty>}</section>
    <section><h2>Where it comes from</h2><p>{r.origin.source} {r.origin.basis}</p>{r.adopted && <p>Adopted by {r.adopted.name}. {r.adopted.source}</p>}
      {r.see?.map(v => <p key={v.address}><Ref id={v.address}>{v.label}</Ref></p>)}</section></>
}

function DossierPage({page:p}:{page:Page<Dossier>}) {
  const r = p.record, site = useSite(), id = p.address, claims = site.claims.filter(c => c.dossier === id).length, facts = site.evidence.filter(e => e.dossier === id).length
  return <><Head title={r.title}><p>{r.summary}</p></Head>
    <div className="figures links">{([["claims",claims,"claim"],["evidence",facts,"piece of evidence"]] as const).map(([v,n,one]) => <a key={v} href={url(v,"",{dossier:id})}><strong>{count(n)}</strong><span>{n === 1 ? one : one === "claim" ? "claims" : "pieces of evidence"}</span></a>)}</div>
    {p.sections?.map(s => <section key={s.address}><h2>{s.title}</h2>{s.scope && <p>{s.scope}</p>}<div className="rows">{s.pages.map(b => <Row key={b.address} href={record(b.address)} title={b.title}
      text={site.maps.behaviors.get(b.address)?.description} tail={b.counts && <span className="number">{plural(b.counts.total,"claim")}</span>}/>)}</div><Notes items={s.open} title="Open questions"/></section>)}
    <section><h2>Scope</h2><p>{r.scope}</p><Facts rows={[["Revision",r.revision],...(r.terms ?? []).map(t => [t.name,t.meaning] as [string,string])]}/><Notes items={r.limits} title="Limits"/><Notes items={r.open} title="Open questions"/></section>
    {!!r.deployments?.length && <section><h2>Deployments</h2>{r.deployments.map(d => <Fold key={d.id} title={<>{d.name} <span className="soft">{network(d.network)}</span></>}>{() => <><p>{d.description}</p><p className="line"><code>{d.address}</code><CopyButton value={d.address} what="address"/></p><p className="soft">{d.revision}</p></>}</Fold>)}</section>}</>
}

function EvidencePage({page:p}:{page:Page}) {
  const place = placeOf(p), site = useSite(), claims = site.claims.filter(c => p.usedBy.includes(c.address)), rules = p.kind === "project" ? site.evidence.filter(e => e.kind === "rule" && e.address.startsWith(p.address.replace("/project/","/rule/")+"/")) : []
  return <><Head title={p.title}><p className="line"><Pill>{kinds[p.kind] ?? p.kind}</Pill>{p.standing && <State value={p.standing.is}/>}</p></Head>
    <EvidenceBody page={p}/><Judgment standing={p.standing && {...p.standing,reasons:[]}}/>
    {place && available(place) && <section><h2>Code</h2><Code place={place}/></section>}
    {!!rules.length && <section><h2>Rules</h2><div className="rows">{rules.map(e => <Row key={e.address} href={record(e.address)} title={e.title} tail={<State value={e.is}/>}/>)}</div></section>}
    {!!claims.length && <section><h2>Claims that cite this</h2>{claims.map(c => <p key={c.address}><Ref id={c.address}>{c.title}</Ref></p>)}</section>}</>
}

function AssumptionPage({page:p}:{page:Page}) {
  const seen = [...new Set(p.usedBy.map(id => id.split("/assumptions/")[0]))].filter(id => id !== p.address)
  return <><Head title={p.title}><p>{p.record.statement}</p></Head><section><h2>Arguments that take this for granted</h2>
    {seen.map(id => <Used key={id} id={id}/>)}{!seen.length && <Empty>No argument uses this yet.</Empty>}</section></>
}
function Used({id}:{id:string}) {
  const {value} = useData<Page>("page",[id]), site = useSite()
  if (!value) return null
  const r = value.record, about = r.conclusion as string | undefined
  return about ? <Row href={record(about)} title={site.titleOf(about) ?? about} text={r.scenario?.title ?? r.reasoning} tail={value.standing && <State value={value.standing.is}/>}/> : <p><Ref id={id}/></p>
}

function Other({page:p}:{page:Page}) {
  const r = p.record, list = (ids:string[]) => ids.filter(id => id !== p.owner?.address).slice(0,60).map(id => <p key={id}><Ref id={id}>{p.refs[id]?.title}</Ref></p>)
  return <><Head title={p.title}><p>{r.statement !== p.title && r.statement} {r.summary ?? r.purpose ?? r.condition ?? r.description ?? r.note}</p></Head>
    <Facts rows={[["Effect",r.effect],["Refusal",r.refusal],["Source",r.source && <code>{r.source}</code>],["Repository",r.repository],["Commit",r.commit && <code>{r.commit}</code>]]}/>
    <Notes items={Array.isArray(r.guidance) ? r.guidance : undefined} title="Guidance"/><Notes items={r.limits} title="Limits"/>
    {!!p.restsOn.length && <section><h2>What it rests on</h2>{list(p.restsOn)}</section>}{!!p.usedBy.length && <section><h2>Who relies on this</h2>{list(p.usedBy)}</section>}</>
}

export function RecordPage({address}:{address:string}) {
  const site = useSite(), id = pageOf(address), {value:p,error} = useData<Page>("page",[id])
  if (!p) return <Wait error={error}/>
  const body = () => {
    switch (p.kind) {
      case "behavior": return <BehaviorPage page={p} claim={id === address ? "" : address}/>
      case "property": return <PropertyPage page={p}/>
      case "argument": return <><Head title={site.titleOf(p.record.conclusion) ?? "Argument"}><p><Ref id={p.record.conclusion}>Read the whole statement</Ref></p></Head>{p.arguments?.map(a => <Argued key={a.address} a={a}/>)}</>
      case "assumption": return <AssumptionPage page={p}/>
      case "dossier": return <DossierPage page={p}/>
      case "section": return <><Head title={p.title}/>{p.sections?.map(s => <div className="rows" key={s.address}>{s.pages.map(b => <Row key={b.address} href={record(b.address)} title={b.title} text={site.maps.behaviors.get(b.address)?.description}/>)}</div>)}</>
      case "run": case "calculation": case "proof": case "project": case "rule": case "search": return <EvidencePage page={p}/>
      case "right": case "setting": case "act": case "contract": case "requirement": case "deployment": return <AuthorityRecord page={p}/>
      case "reading": return <ReadingRecord page={p}/>
      default: return <Other page={p}/>
    }
  }
  return <>{body()}{live && <footer className="origin"><span>{p.kind === "receipt" ? "Receipt" : "Record"} in <code>{p.file}</code></span><CopyButton value={p.file} what="path"/><span>Address <code>{address}</code></span><CopyButton value={address} what="address"/></footer>}</>
}
