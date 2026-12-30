import { Fragment } from "react"
import type { Answer, Decider, Row as Way, Step } from "../src/authority.ts"
import type { Change, Consumer, Setter, Write } from "../src/records/authority.ts"
import type { Control, Directory, Page } from "../src/model.ts"
import type { setup } from "../src/requirements.ts"
import { available, live, useData } from "./data.ts"
import { count, network, plural, short } from "./logic.ts"
import { change, record, url, useRoute } from "./route.ts"
import { Table, type Column } from "./table.tsx"
import { Choice, Code, CopyButton, date, Empty, Facts, Fold, Head, Notes, Pill, Ref, Tabs, Time, useSite, Wait, Files } from "./ui.tsx"

type Setup = ReturnType<typeof setup>
type Asked = Setup["tree"]["requirements"][number]
type Reply = Answer & {requirements?:Asked[]}
const account = (id:string,reading?:string) => url("account",id,{reading})

function How({steps}:{steps:Step[]}) {
  return <ol className="steps">{steps.map((s,i) => <li key={i}>{s.id ? <Ref id={s.id}>{s.text}</Ref> : s.text}{s.name && " · "+s.name}{s.per && " · "+s.per} {s.call && <code>{s.call}</code>}
    {s.at && available(s.at) && <Fold title="Code">{() => <Code place={s.at!}/>}</Fold>}{s.notes.map((n,k) => <small key={k}>{n}</small>)}</li>)}</ol>
}
function Cell({row:r,field,reading}:{row:Way,field:keyof Way,reading:string}) {
  const v = r[field]
  if (field === "who") return <>{r.account ? <a className="link" href={account(r.account,reading)} title={r.account}>{r.who}</a> : r.who}</>
  if (Array.isArray(v)) return v.length > 1 ? <ul className="notes">{v.map((x,i) => <li key={i}>{String(x)}</li>)}</ul> : <>{v.map(String)}</>
  return <>{String(v ?? "") || (field === "through" ? "Directly" : "")}</>
}
function Plain({columns,rows}:{columns:string[],rows:React.ReactNode[][]}) {
  return <div className="scroll"><table className="plain-table"><thead><tr>{columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
    <tbody>{rows.map((r,i) => <tr key={i}>{r.map((c,k) => <td key={k} data-label={columns[k]}>{c}</td>)}</tr>)}</tbody></table></div>
}

const result = (x:Asked) => (x.after ?? x.before).result
const Result = ({value}:{value:string}) => <span className={"state state-"+(value === "holds" ? "holds" : value === "fails" ? "violated" : "open")}>{value === "holds" ? "Holds" : value === "fails" ? "Fails" : "Not read"}</span>
export function Requirements({items}:{items:Asked[]}) {
  const order = ["fails","not read","holds"], moved = (x:Asked) => !!x.comparison && x.comparison.cases.some(c => c.change !== "unchanged")
  const list = [...items].sort((a,b) => Number(moved(b))-Number(moved(a)) || order.indexOf(result(a))-order.indexOf(result(b)))
  return <div className="folds">{list.map(x => {
    const now = x.after ?? x.before, first = now.setup.cases.find(c => c.result === now.result)?.note ?? now.setup.missing[0]
    return <Fold key={x.requirement.id} title={<><Result value={now.result}/> {x.requirement.says}{now.result !== "holds" && first && <span className="soft"> {first}</span>}
      {x.after && x.after.result !== x.before.result && <span className="warn"> Before: {x.before.result}</span>}</>}>{() => <>
      <p>{x.requirement.protects} <Ref id={x.requirement.property}/></p>
      <Plain columns={["Where","Result","Why"]} rows={now.setup.cases.slice(0,60).map(c => [<>{c.key.item} <small title={c.key.on}>{short(c.key.on)}{c.key.per && " · "+short(c.key.per)}</small></>,<Result value={c.result}/>,c.note])}/>
      {now.setup.cases.length > 60 && <p className="soft">{plural(now.setup.cases.length-60,"more case")}.</p>}<Notes items={now.setup.missing} title="Not read or incomplete"/></>}</Fold>
  })}</div>
}

export function AnswerView({answer:a,titled = true}:{answer:Reply,titled?:boolean}) {
  return <div className="answer">
    {titled && <h3>{a.title}</h3>}
    <p className="short">{a.now && <strong>Now {a.now}. </strong>}{a.short}</p>
    {!!a.rows.length && <Plain columns={a.columns.map(([,c]) => c)} rows={a.rows.map(r => a.columns.map(([f]) => <Cell row={r} field={f} reading={a.reading}/>))}/>}
    {a.tables?.map(t => <Fragment key={t.title}><h4>{t.title}</h4><Plain columns={t.columns} rows={t.rows}/></Fragment>)}
    {a.lines.map(x => <p className="soft" key={x}>{x}</p>)}
    {a.requirements && <><h4>Requirements</h4><Requirements items={a.requirements}/></>}
    {a.places?.some(p => p.now) && <Fold title="Every value" count={a.places.length}>{() => <Plain columns={["Where","Value"]} rows={a.places!.map(p => [p.name,p.now ?? "Not read"])}/>}</Fold>}
    {a.folds.map(f => <Fold key={f.title} title={f.title}>{() => <Notes items={f.items}/>}</Fold>)}
    {a.rows.some(r => r.steps.length) && <Fold title="Contracts, functions and source lines">{() => a.rows.map((r,i) => !!r.steps.length && <div key={i}><h4>{[r.who,r.what[0]].filter(Boolean).join(" · ")}</h4><How steps={r.steps}/></div>)}</Fold>}
    {!!a.omissions.length && <Fold title="What the reading leaves out">{() => <Notes items={a.omissions}/>}</Fold>}
  </div>
}

const tabs = [["","Settings"],["people","People"],["requirements","Requirements"],["rights","Rights"],["changes","Changes"]] as const
const named = (address:string) => address.split("/")[1]

export function Authority() {
  const site = useSite(), route = useRoute(), tab = route.rest, wanted = route.params.get("reading") ?? undefined
  const {value:d,error} = useData<Directory>("directory",[],{reading:wanted})
  const plans = site.readings.filter(r => r.base), current = site.readings.find(r => r.address === d?.selected)
  const shown = tabs.filter(([id]) => id === "changes" ? plans.length : id === "people" || id === "requirements" ? d?.selected : true)
  return <div className="bench">
    <div className="bench-head"><h1>Authority</h1><Tabs label="Authority" items={shown.map(([id,title]) => ({href:url("authority",id,{reading:wanted}),title,current:tab === id}))}/>
      {site.readings.length > 0 && tab !== "changes" && <div className="push"><Choice title="Chain reading" all={"Latest reading"} value={wanted ?? ""} set={v => change(route,{reading:v,row:""})}
        items={site.readings.map(r => ({value:r.address,label:named(r.address)+(r.kind === "simulated" ? ", simulated" : "")+" · "+date(r.time)}))}/></div>}
    </div>
    <p className="bench-note">{!d || tab === "changes" ? "" : current ? <>{current.kind === "simulated" ? "What would stand on the chain after this plan" : "Read from the chain"} on <Time value={current.time}/>. <Ref id={current.address}>Blocks</Ref></> : "Nobody has read the chain yet. These lists show what the code asks for."}</p>
    {!d ? <Wait error={error}/> : tab === "people" ? <People d={d}/> : tab === "requirements" ? <Checked reading={d.selected!}/> : tab === "rights" ? <Rights d={d}/> : tab === "changes" ? <Changes/> :
      tab === "" ? <Settings d={d}/> : <Empty>There is no such list.</Empty>}
  </div>
}

function Settings({d}:{d:Directory}) {
  const reading = d.selected, code = (r:Control) => (r.changes ?? []).map(c => c.who+(c.wait ? ", after "+c.wait : ""))
  const columns:Column<Control>[] = [
    {id:"title",title:"Setting",width:reading ? "36%" : "56%",by:r => r.title,cell:r => <>{r.title}<small>{r.meaning}</small></>},
    ...reading ? [{id:"now",title:"Now",width:"18%",by:(r:Control) => r.now ?? "",cell:(r:Control) => r.now ?? <span className="soft">{r.places ? plural(r.places,"value") : "Not read"}</span>},
      {id:"who",title:"Who decides",width:"30%",by:(r:Control) => r.who ?? "",cell:(r:Control) => r.who},
      {id:"when",title:"How fast",width:"16%",by:(r:Control) => r.when ?? "",cell:(r:Control) => r.when}] :
      [{id:"who",title:"Who can change it",width:"44%",by:(r:Control) => code(r).join(),cell:(r:Control) => code(r).join(". ") || <span className="soft">Nobody</span>}]
  ]
  return <Table name="Settings" noun={["setting","settings"]} rows={d.settings} columns={columns} id={r => r.address} href={r => record(r.address,{reading:reading && reading !== d.readings.find(x => x.kind === "observed")?.address ? reading : undefined})}
    text={r => [r.title,r.meaning,r.address,r.owner,r.who,r.now]} facets={[{id:"dossier",title:"Dossier",all:"All dossiers",of:r => [r.owner]},
      {id:"kind",title:"Kind",all:"Any kind",of:r => [r.category ?? "other"],label:v => v === "record" ? "Balance or record" : v[0].toUpperCase()+v.slice(1)},
      ...reading ? [{id:"when",title:"How fast",all:"Any time",of:(r:Control) => [r.when?.startsWith("at once") ? "now" : r.when ? "wait" : "none"],order:["now","wait","none"],label:(v:string) => ({now:"At once",wait:"After a wait",none:"Nobody or unknown"})[v]!}] : []]}/>
}
function People({d}:{d:Directory}) {
  const reading = d.selected, columns:Column<Decider>[] = [
    {id:"title",title:"Who decides",width:"38%",by:r => r.name,cell:r => <>{r.accounts[0] ? <a className="link" href={account(r.accounts[0],reading)}>{r.name}</a> : r.right ? <Ref id={r.right}>{r.name}</Ref> : r.name}
      {r.accounts.length > 1 && <small>{r.accounts.map((id,i) => <Fragment key={id}>{i > 0 && ", "}<a className="link" href={account(id,reading)}>{network(id)}</a></Fragment>)}</small>}</>},
    {id:"people",title:"What it takes",width:"26%",by:r => r.people,cell:r => r.people},
    {id:"quick",title:"At once",width:"18%",number:true,first:"down",by:r => r.quick,cell:r => r.quick ? plural(r.quick,"thing") : <span className="soft">Nothing</span>},
    {id:"slow",title:"After a wait",width:"18%",number:true,first:"down",by:r => r.slow,cell:r => r.slow ? plural(r.slow,"thing") : <span className="soft">Nothing</span>}
  ]
  return <Table name="People" noun={["decider","deciders"]} rows={d.people} columns={columns} id={r => r.name+r.people} text={r => [r.name,r.people,...r.accounts]}
    facets={[{id:"alone",title:"Alone",all:"Alone or together",of:r => [r.alone ? "yes" : "no"],order:["yes","no"],label:v => v === "yes" ? "One person is enough" : "Takes several"}]}/>
}
function Rights({d}:{d:Directory}) {
  return <Table name="Rights" noun={["right","rights"]} rows={d.rights} id={r => r.address} href={r => record(r.address)} text={r => [r.title,r.address,r.owner]}
    columns={[{id:"title",title:"Right",width:"60%",by:r => r.title,cell:r => <>{r.title}<small>{r.address.split("/").at(-1)}</small></>},{id:"owner",title:"Dossier",width:"40%",by:r => r.owner,cell:r => r.owner}]}
    facets={[{id:"dossier",title:"Dossier",all:"All dossiers",of:r => [r.owner]}]}/>
}
function Checked({reading}:{reading:string}) {
  const {value,error} = useData<Setup>("ask",["setup",reading])
  return <div className="table-pane pad">{value ? value.tree.requirements.length ? <><p className="short">{value.short}</p><Requirements items={value.tree.requirements}/></> : <Empty>No requirements recorded yet.</Empty> : <Wait error={error}/>}</div>
}
function Changes() {
  const site = useSite(), route = useRoute(), plans = site.readings.filter(r => r.base), wanted = route.params.get("plan") ?? plans[0]?.address
  const plan = plans.find(p => p.address === wanted), {value,error} = useData<Reply>("ask",["diff",plan?.base ?? "",plan?.address ?? ""])
  if (!plan) return <Empty>Nobody has run a plan on a local copy yet.</Empty>
  return <div className="table-pane pad"><div className="filters flat"><Choice title="Plan" all="Choose a plan" value={wanted} set={v => change(route,{plan:v})} items={plans.map(p => ({value:p.address,label:named(p.address)+" · "+date(p.time)}))}/>
    <span className="soft">Run on a local copy and compared with <Ref id={plan.base!}>{named(plan.base!)}</Ref>.</span></div>
    {value ? <AnswerView answer={value} titled={false}/> : <Wait error={error}/>}</div>
}

export function Account({id}:{id:string}) {
  const route = useRoute(), {value:d,error} = useData<Directory>("directory",[],{reading:route.params.get("reading") ?? undefined}), reading = d?.selected
  if (!d) return <Wait error={error}/>
  const name = d.accounts.find(a => a.id === id)?.name
  return <><Head title={name ?? short(id)}><p className="line"><code>{id}</code><CopyButton value={id} what="address"/></p></Head>
    {reading && (["what","stop","people"] as const).map(q => <Question key={q} q={q} id={id} reading={reading}/>)}</>
}
function Question({q,id,reading}:{q:string,id:string,reading:string}) {
  const {value,error} = useData<Reply>("ask",[q,id],{reading})
  return <section><h2>{{what:"What it can do",stop:"Who can stop it",people:"Which people it takes"}[q]}</h2>{value ? <AnswerView answer={value} titled={false}/> : <Wait error={error}/>}</section>
}

function Callers({by,page}:{by:string[],page:Page}) {
  return by.map((id,i) => {
    const address = (id.includes("/") ? id : page.address.split("/")[0]+"/"+id).replace(/\[.*$/,"").replace("/","/authority/"), right = page.refs[address]
    return <Fragment key={id}>{i > 0 && " or "}{right ? <Ref id={address}>{right.title}</Ref> : id === "anybody" ? "Anyone" : id === "self" ? "The holder" : id}</Fragment>
  })
}
function Functions({title,rows,page}:{title:string,rows?:(Change | Setter)[],page:Page}) {
  if (!rows?.length) return null
  return <section><h2>{title}</h2>{rows.map((v,i) => <div className="function" key={i}>
    <p><code>{v.with}</code> · <Callers by={v.by} page={page}/></p>{v.effect && <p>{v.effect.replace(/[{}]/g,"")}</p>}
    <Facts rows={[["Condition",v.needs],["Wait",v.waits && v.waits.for+" · "+v.waits.setting],["After","after" in v && v.after]]}/>
    {available(v.at) && <Fold title="Code">{() => <Code place={v.at}/>}</Fold>}</div>)}</section>
}

// A setting, a right, an act or a requirement. The answer for the people comes first and the code after it.
export function AuthorityRecord({page:p}:{page:Page}) {
  const route = useRoute(), reading = route.params.get("reading") || p.answer?.reading || "", on = route.params.get("on") ?? "", per = route.params.get("per") ?? ""
  const other = !!p.answer && (reading !== p.answer.reading || !!on || !!per), places = p.answer?.places ?? [], r = p.record
  const {value,error} = useData<Reply>(other ? "ask" : "page",other ? ["who",p.address] : [p.address],other ? {on,per,reading} : {})
  return <><Head title={p.title}><p>{r.meaning ?? r.allows ?? r.effect ?? r.says ?? r.description}</p></Head>
    {r.if_wrong && <p className="notice">{r.if_wrong}</p>}
    {live && places.length > 1 && <div className="filters flat"><Choice title="Place" all={"All "+places.length+" together"} value={on || per ? JSON.stringify([on,per]) : ""} set={v => { const [a = "",b = ""] = v ? JSON.parse(v) as string[] : []; change(route,{on:a,per:b}) }}
      items={places.map(x => ({value:JSON.stringify([x.on ?? "",x.per ?? ""]),label:x.name}))}/></div>}
    {p.answer && (!other ? <AnswerView answer={p.answer} titled={false}/> : value ? <AnswerView answer={value} titled={false}/> : <Wait error={error}/>)}
    {p.answer && <p className="soft">In reading <Ref id={reading}>{named(reading)}</Ref>.</p>}
    <Functions title="Functions that change it" rows={r.set} page={p}/><Functions title="Functions that give it" rows={r.given} page={p}/><Functions title="Functions that take it away" rows={r.taken} page={p}/>
    {!!r.used_by?.length && <section><h2>Where it matters</h2>{r.used_by.map((v:Consumer,i:number) => <div className="function" key={i}><p><code>{v.by}</code> · {v.for}</p>{available(v.at) && <Fold title="Code">{() => <Code place={v.at}/>}</Fold>}</div>)}</section>}
    {!!r.sets?.length && <section><h2>Settings it changes</h2><Notes items={r.sets.map((v:Write) => v.setting+" · "+v.effect.replace(/[{}]/g,""))}/></section>}
    <section><h2>In the code</h2><Facts rows={[["Called by",r.by && <Callers by={r.by} page={p}/>],["Condition",r.needs],["Read with",r.read && <code>{r.read}</code>],["One for each",r.per],["Outside",r.outside],
      ["Decided by",r.decider && r.decider.who+", by "+r.decider.people],["Protects",r.protects],["Applies to",r.for],["After",r.after],["Restriction",r.only],["Network",r.network && network(r.network)],["Address",r.address && <code>{r.address}</code>],["Revision",r.revision]]}/>
      <Files items={[r.at,r.source,r.asked]}/></section>
    {!!p.applications?.length && <section><h2>Checked on</h2>{p.applications.map(a => <p key={a.reading}><Ref id={a.reading}>{named(a.reading)}</Ref> · {a.result}</p>)}</section>}
  </>
}
export function ReadingRecord({page:p}:{page:Page}) {
  const r = p.record
  return <><Head title={"Chain reading "+r.id}><p>{r.kind === "simulated" ? "A plan ran on a local copy. This is what stood there afterwards." : "What stood on the chain at these blocks."}{r.base && <> It starts from <Ref id={r.base}>{named(r.base)}</Ref>.</>}</p></Head>
    <Plain columns={["Network","Block","Time","Hash"]} rows={Object.entries(r.networks as Record<string,{block:number,time:string,hash:string}>).map(([n,b]) => [network(n),count(b.block),<Time value={b.time}/>,<code>{b.hash}</code>])}/>
    <Notes items={r.omissions} title="What it leaves out"/>
    <p><a className="link" href={url("authority","",{reading:p.address})}>See who decides in this reading</a></p>
    {!!p.files.length && live && <Fold title="Saved answers of the chain">{() => <div className="files">{p.files.slice(0,40).map(f => <Pill key={f}>{f}</Pill>)}</div>}</Fold>}</>
}
