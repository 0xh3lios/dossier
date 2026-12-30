// The reading side: systems, their topics and the behaviors behind them, in the order that the project or its site gives.
import { useLayoutEffect, useRef } from "react"
import { ArrowRight, BookOpen, FileCheck2, Layers3, ListChecks, Scale, ShieldQuestion } from "lucide-react"
import type { System, Topic } from "../src/model.ts"
import { live } from "./data.ts"
import { count, network, pageOf, plural, type Index } from "./logic.ts"
import { ContractMap } from "./map.tsx"
import { plain, Prose } from "./prose.tsx"
import { record, url, type Route } from "./route.ts"
import { Empty, Fold, Head, Row, State, Time, useSite } from "./ui.tsx"

const systemUrl = (s:System) => url("behaviors",s.id), topicUrl = (s:System,t:Topic) => url("behaviors",s.id+"/"+t.id)
const Old = () => <p className="soft">The records behind this text have changed since it was written.</p>
const ids = (t:Topic) => t.groups.flatMap(g => g.behaviors)

// The place in the guide that a page belongs to. A behavior keeps its topic open in the outline.
export function whereIs(site:Index,route:Route) {
  if (route.view === "behaviors") {
    const [s,t] = route.rest.split("/"), system = site.systems.find(x => x.id === s)
    return {system,topic:system?.topics.find(x => x.id === t),behavior:undefined}
  }
  const behavior = pageOf(route.rest)
  return {...site.place.get(behavior) ?? {system:undefined,topic:undefined},behavior}
}

const grouped = (site:Index) => [...Map.groupBy(site.systems,s => s.group ?? "Systems")]

export function Outline({route}:{route:Route}) {
  const site = useSite(), {system,topic,behavior} = whereIs(site,route), pane = useRef<HTMLElement>(null)
  useLayoutEffect(() => { pane.current?.querySelector("[aria-current]")?.scrollIntoView({block:"nearest"}) },[route.view,route.rest])
  return <nav className="outline" aria-label="Behaviors" ref={pane}>
    <a className="outline-top" href={url("overview")} aria-current={route.view === "overview" || !route.view && !live ? "page" : undefined}><BookOpen size={15} aria-hidden/>Overview</a>
    {grouped(site).map(([name,list]) => <div key={name}><h2>{name}</h2>{list.map(s => <div key={s.id}>
      <a className="outline-system" href={systemUrl(s)} aria-current={s === system && !topic ? "page" : undefined} data-open={s === system || undefined}>{s.title}</a>
      {s === system && <div className="outline-topics">{s.topics.map(t => <div key={t.id}>
        <a href={topicUrl(s,t)} aria-current={t === topic && !behavior ? "page" : undefined} data-open={t === topic || undefined}>{t.title}</a>
        {t === topic && ids(t).length <= 40 && <div className="outline-behaviors">{ids(t).map(id => <a key={id} href={record(id)} aria-current={id === behavior ? "page" : undefined}>{site.titleOf(id)}</a>)}</div>}
      </div>)}</div>}
    </div>)}</div>)}
  </nav>
}

function Behaviors({topic}:{topic:Topic}) {
  const site = useSite()
  return <>{topic.groups.map((g,i) => <section key={i}>
    {g.title && topic.groups.length > 1 && <h2>{g.title}</h2>}
    <div className="rows">{g.behaviors.map(id => {
      const b = site.maps.behaviors.get(id)
      return b && <Row key={id} href={record(id)} title={b.title} text={b.description} tail={<span className={b.open ? "number warn" : "number"}>{b.open ? b.open+" of "+b.claims+" open" : plural(b.claims,"claim")}</span>}/>
    })}</div>
  </section>)}</>
}

export function Guide({route}:{route:Route}) {
  const site = useSite(), {system:s,topic:t} = whereIs(site,route), [,wanted] = route.rest.split("/")
  if (!route.rest) return <><Head title="Behaviors">What the contracts do, in reading order.</Head><Systems/></>
  if (!s || wanted && !t) return <><Head title="Not found">This place is not in the guide.</Head><p><a className="link" href={url("behaviors")}>See all systems</a></p></>
  if (t) {
    const next = s.topics[s.topics.indexOf(t)+1]
    return <><Head title={t.title}>{t.summary && <Prose text={t.summary}/>}</Head>{t.old && <Old/>}<Behaviors topic={t}/>
      {!!t.related?.length && <section><h2>Read next</h2><div className="rows">{t.related.map(id => {
        const [a,b] = id.split("/"), system = site.systems.find(x => x.id === a), topic = system?.topics.find(x => x.id === b)
        return topic && <Row key={id} href={topicUrl(system!,topic)} title={topic.title} text={[system!.group,system!.title].filter(Boolean).join(" · ")}/>
      })}</div></section>}
      {next && !t.related?.includes(s.id+"/"+next.id) && <a className="next" href={topicUrl(s,next)}><span>Next topic</span>{next.title}<ArrowRight size={15} aria-hidden/></a>}
    </>
  }
  return <><Head title={s.title}>{s.summary && <Prose text={s.summary}/>}</Head>{s.old && <Old/>}
    {!!s.facts?.length && <dl className="figures">{s.facts.map((f,i) => <div key={i}><dt>{f.label}</dt><dd>{f.value}</dd><small title={f.time}>{network(f.network)}, block {count(f.block)} · <Time value={f.time}/>{f.note && <><br/>{f.note}</>}</small></div>)}</dl>}
    {s.map && <section><h2>How the parts work together</h2>{s.map.connections.length > 12 ? <Fold title={plural(s.map.connections.length,"connection")}>{() => <ContractMap map={s.map!}/>}</Fold> : <ContractMap map={s.map}/>}</section>}
    <section>{s.map && <h2>Topics</h2>}<div className="rows">{s.topics.map(x => <Row key={x.id} href={topicUrl(s,x)} title={x.title} text={x.summary && plain(x.summary)} tail={<span className="number">{plural(ids(x).length,"behavior")}</span>}/>)}</div></section>
  </>
}

function Systems() {
  const site = useSite()
  if (!site.systems.length) return <Empty>This project has no dossiers yet. Start one with <code>dossier new dossier &lt;name&gt;</code>.</Empty>
  return <>{grouped(site).map(([name,list],_i,all) => <div className="card-group" key={name}>{(all.length > 1 || name !== "Systems") && <h3>{name}</h3>}<div className="cards">{list.map(s => <section className="card" key={s.id}>
    <h3><a href={systemUrl(s)}>{s.title}</a></h3>
    {s.summary && <Prose text={s.summary}/>}
    <ul>{s.topics.slice(0,6).map(t => <li key={t.id}><a className="link" href={topicUrl(s,t)}>{t.title}</a></li>)}
      {s.topics.length > 6 && <li><a className="link" href={systemUrl(s)}>{plural(s.topics.length-6,"more topic")}</a></li>}</ul>
  </section>)}</div></div>)}</>
}

export function Overview() {
  const site = useSite(), latest = site.readings.find(r => r.kind === "observed")
  const figures = ([["behaviors","Behaviors",site.behaviors.length,Layers3],["claims","Claims",site.claims.length,ListChecks],["evidence","Pieces of evidence",site.evidence.length,FileCheck2],
    ["properties","Properties",site.properties.length,Scale],["assumptions","Assumptions",site.assumptions.length,ShieldQuestion]] as const).filter(([,,n]) => n)
  const answers = Map.groupBy(site.properties,p => p.topic)
  const open:Record<string,number> = {claims:site.claims.filter(c => c.is === "open").length,evidence:site.evidence.filter(e => e.is === "open").length,properties:site.properties.filter(p => p.is === "open").length}
  return <><Head title={site.title}>{site.intro ? <Prose text={site.intro}/> : <p>What these contracts do, what people can rely on and what shows it.</p>}</Head>{site.old && <Old/>}
    <div className="figures links">{figures.map(([view,name,n,Icon]) => <a key={view} href={url(view)}><Icon size={16} aria-hidden/><strong>{count(n)}</strong><span>{name}{open[view] ? <span className="warn">, {count(open[view])} open</span> : null}</span></a>)}</div>
    <section><h2>Systems</h2><Systems/></section>
    {!!site.properties.length && <section><h2>What people should be able to count on</h2>{site.propertyTopics.filter(t => answers.has(t.id)).map(t => <div className="answers" key={t.id}>
      <div><h3>{t.title}</h3><p className="soft">{t.summary}</p></div>
      <div className="rows">{answers.get(t.id)!.map(p => <Row key={p.address} href={record(p.address)} title={p.title} tail={<State value={p.is}/>}/>)}</div></div>)}</section>}
    <section className="how"><h2>How to read these pages</h2><dl>
      <div><dt>Behavior</dt><dd>What happens when somebody uses the contracts, and when a call is refused.</dd></div>
      <div><dt>Claim</dt><dd>One sentence that could be wrong. It names the tests, rules, searches or proofs behind it.</dd></div>
      <div><dt>Property</dt><dd>What somebody expects. It holds only if an accepted argument covers the whole statement.</dd></div>
      {latest && <div><dt>Latest reading</dt><dd>Who holds which right was read from the chain on <Time value={latest.time}/>. <a className="link" href={url("authority")}>Authority</a> shows it.</dd></div>}
    </dl></section>
    {live && site.behaviors.length > 0 && <p className="soft">To share these pages, <code>dossier build</code> writes them as a site. It is optional.</p>}
  </>
}
