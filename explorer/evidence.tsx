import { useState, type ReactNode } from "react"
import { Button } from "react-aria-components"
import { ChevronDown, ChevronRight } from "lucide-react"
import type { Page, Path } from "../src/model.ts"
import { placeOf } from "../src/places.ts"
import type { Argument } from "../src/records/arguments.ts"
import type { Receipt } from "../src/records/receipt.ts"
import type { Search } from "../src/records/searches.ts"
import type { Behavior, Claim } from "../src/records/section.ts"
import { available, live, useData } from "./data.ts"
import { capital, command, kinds, plural, roles } from "./logic.ts"
import { Code, Command, Facts, Files, Fold, Judgment, Notes, Ref, State, Time, useSite, Wait } from "./ui.tsx"

const results:Record<string,string> = {holds:"Holds",violated:"Does not hold",open:"Open"}

function Steps({path,search}:{path:Path,search:Search}) {
  if (!path.actions) return <p className="soft">The steps of this path are not saved here.</p>
  return <Fold title={"Steps of this path · "+path.actions.length}>{() => <>
    <ol className="steps">{path.actions!.map((action,i) => {
      const step = search.steps.find(s => s.action === action)
      return <li key={i}>{step?.does ?? action} <code>{action}</code>{step?.calls?.map(c => <small key={c.claim+c.function}><Ref id={c.claim}>{c.function}</Ref></small>)}</li>
    })}</ol>
    {path.replay ? <><h4>The same path on the contracts</h4>
      <ol className="steps">{path.replay.calls.map((c,i) => <li key={i}><code>{c}</code></li>)}</ol>
      <p>{path.replay.outcome}</p>{!path.matched && <p className="notice">{path.problem}</p>}</> :
      <p className="soft">These are steps in the model. Nobody has repeated them on the contracts.</p>}
  </>}</Fold>
}

function SearchBody({page:p}:{page:Page<Search>}) {
  const r = p.record, s = p.search, attack = s?.attacked
  return <>
    <p>{r.question}</p>
    {r.looks_for.map(t => {
      const result = s?.targets?.find(v => v.id === t.id), first = result?.paths[0]
      const answer = !result ? "No saved result" : result.reached ? first ? "Reached in "+plural(first.steps,"step") : "Reached" :
        result.complete ? "Never, in "+plural(result.states,"state") : "The search did not finish"
      const path = first && (s?.paths.find(v => v.trace.hash === first.trace.hash) ?? first)
      return <div className="target" key={t.id}>
        <strong>{t.event}</strong><p>{answer} <span className="soft">· {t.expect === "never" ? "must never happen" : "must be possible"}</span></p>
        {path && <Steps path={path} search={r}/>}
      </div>
    })}
    <p><strong>Bounds</strong> {r.bounds}</p>
    <Fold title="Starting point and what the model leaves out">{() => <>
      <p>{r.start.description}</p>{r.start.reading && <p><Ref id={r.start.reading}/></p>}
      <Notes items={r.start.assumptions} title="Assumptions"/><Notes items={r.start.unknowns} title="Unknown"/>
      <Notes items={[...new Set(r.steps.flatMap(x => x.omits))]} title="Left out"/>
    </>}</Fold>
    {attack?.time ? <Fold title="Independent challenge">{() => <><p><Time value={attack.time}/>{attack.current === false && " · Something has changed since"}</p><p>{attack.prior}</p><p>{attack.found}</p>
      {attack.runs.map(id => <p key={id}><Ref id={id}/></p>)}</>}</Fold> : <p className="soft">Nobody has challenged this model independently.</p>}
  </>
}

function LastRun({last:r,rule}:{last?:Receipt,rule?:string}) {
  if (!r) return <p className="soft">No saved run.</p>
  const rules = r.rules?.filter(x => !rule || x.name === rule)
  return <Fold title={<>Last run · {capital(r.outcome)} · <Time value={r.time}/></>}>{() => <>
    <p>{r.note}</p>
    {r.proof && <><h4>What Lean checked</h4><pre className="plain">{r.proof.type}</pre><p>{r.proof.axioms.length ? "Axioms: "+r.proof.axioms.join(", ") : "No axioms."}</p></>}
    {rules?.map(x => <div key={x.name}><h4>{x.name} · {capital(x.result)}</h4><Notes items={x.methods.map(m => m.name+" · "+m.result)}/></div>)}
    <Notes items={r.sanity?.map(m => m.name+" · "+m.result)} title="Sanity checks"/>
    <Notes items={r.tools.map(t => t.name+" "+t.version)} title="Programs"/>
    {!!r.outputs.length && <><h4>Saved output</h4><Files items={r.outputs.map(o => o.path)}/></>}
  </>}</Fold>
}

export function rerun(address:string) {
  const [owner,kind,name] = address.split("/")
  return kind === "rule" || kind === "project" ? "dossier run "+owner+"/project/"+name+" --from <local build>" : "dossier run "+address
}

// Everything about one piece of evidence, without the code. The place of the code depends on who asks.
export function EvidenceBody({page:p,brief = false}:{page:Page,brief?:boolean}) {
  const r = p.record, details = p.project ?? r
  return <>
    {p.kind === "search" ? <SearchBody page={p}/> : r.shows && <p>{r.shows}</p>}
    {r.declaration && <p><code>{r.declaration}</code></p>}
    {p.kind === "rule" && <p><code>{r.name}</code> · {p.project?.title}</p>}
    {!!p.standing?.reasons.length && <Judgment standing={{...p.standing,review:undefined}} quiet/>}
    {!!details.assumptions?.length && <Fold title="Assumptions" count={details.assumptions.length}>{() => <Notes items={details.assumptions}/>}</Fold>}
    {!!details.limits?.length && <Fold title="Limits" count={details.limits.length}>{() => <Notes items={details.limits}/>}</Fold>}
    <LastRun last={p.last} rule={p.kind === "rule" ? r.name : undefined}/>
    <Fold title="Run it again">{() => <>
      {!live && <p className="soft">This needs the project and the Dossier plugin.</p>}
      <Command text={rerun(p.address)}/>
      {Array.isArray(r.command) && <><h4>What that starts</h4><Command text={command(r.command)}/></>}
      <Facts rows={[["Compiler",details.compiler],["Version",details.version],["Model",r.model]]}/>
      {!brief && <><h4>Files it reads</h4><Files items={[...p.files,details.config]}/></>}
    </>}</Fold>
  </>
}

function Loaded({address,children}:{address:string,children:(page:Page) => ReactNode}) {
  const {value,error} = useData<Page>("page",[address])
  return value ? children(value) : <Wait error={error}/>
}

export function EvidenceDetail({address}:{address:string}) {
  const site = useSite()
  return <Loaded address={address}>{p => {
    const place = placeOf(p), claims = site.claims.filter(c => p.usedBy.includes(c.address))
    return <div className="split">
      <div><EvidenceBody page={p}/><Judgment standing={p.standing && {...p.standing,reasons:[]}}/></div>
      <div>
        {place && available(place) && <><h3>Code</h3><Code place={place}/></>}
        <h3>Claims that cite this</h3>
        {claims.map(c => <p key={c.address}><Ref id={c.address}>{c.title}</Ref></p>)}
        {!claims.length && <p className="soft">No claim cites this directly.</p>}
      </div>
    </div>
  }}</Loaded>
}

export function Argued({a}:{a:NonNullable<Page["arguments"]>[number]}) {
  const r:Argument = a.record, s = r.scenario
  return <section className="argument" id={a.address}>
    <div className="line"><h3>{s?.title ?? {supports:"Supporting argument",challenges:"Objection",qualifies:"Qualification"}[r.role]}</h3>{a.standing && <State value={a.standing.is}/>}</div>
    <p className="soft">{{supports:"Supports the statement",challenges:"Speaks against the statement",qualifies:"Limits the statement"}[r.role]}{r.result && " · Its answer: "+results[r.result]}</p>
    {s && <><ol className="steps">{s.steps.map((x,i) => <li key={i}>{x}</li>)}</ol><Facts rows={[["Outcome",s.result],["Repair",s.remedy]]}/></>}
    <p>{r.reasoning}</p>
    <p><strong>Limit</strong> {r.limit}</p>
    {!!r.assumptions.length && <><h4>What it takes for granted</h4>{r.assumptions.map(x => <div className="premise" key={x.id}><p>{x.statement}</p>
      <small>{x.basis} {x.shared && <Ref id={x.shared}/>} {x.source && <Ref id={x.source}/>}</small></div>)}</>}
    {!!r.evidence.length && <><h4>What it rests on</h4>{r.evidence.map(id => <p key={id}><Ref id={id}/></p>)}</>}
    <Judgment standing={a.standing}/>
  </section>
}

// One claim with its conditions, each piece of evidence behind it and the code that the evidence is about.
export function ClaimDetail({address,context = true}:{address:string,context?:boolean}) {
  const at = address.lastIndexOf("/claims/")
  return <Loaded address={address.slice(0,at)}>{p => {
    const c = (p.record as Behavior).claims.find(x => x.id === address.slice(at+8))
    return c ? <ClaimBody key={address} page={p} claim={c} address={address} context={context}/> : <Wait error="This claim is no longer here."/>
  }}</Loaded>
}
function ClaimBody({page:p,claim:c,address,context}:{page:Page<Behavior>,claim:Claim,address:string,context:boolean}) {
  const owner = address.split("/")[0], [chosen,choose] = useState(() => Math.max(0,c.evidence.findIndex(u => u.role === "supports")))
  const use = c.evidence[chosen], key = use && owner+"/"+use.from
  const cited = use && (p.refs[key+"@"+use.at]?.code ?? undefined), {value:proof} = useData<Page>("page",[key || address.slice(0,address.lastIndexOf("/claims/"))])
  const place = cited ?? (use && proof?.address === key ? placeOf(proof) : undefined), sources = p.record.sources.filter(available)
  const own = p.arguments?.filter(a => a.record.conclusion === address) ?? []
  return <div className="split">
    <div>
      <Facts rows={[["When",c.when],["Except",c.exception],["So",c.consequence],["Missing",c.gap]]}/>
      <Judgment standing={p.refs[address]?.standing && {...p.refs[address].standing,reasons:p.refs[address].standing.reasons.filter(r => r !== c.gap)}}/>
      <h3>Evidence</h3>
      {!c.evidence.length && <p className="soft">No evidence recorded yet.</p>}
      {c.evidence.map((u,i) => {
        const id = owner+"/"+u.from, open = i === chosen
        return <div className={open ? "use open" : "use"} key={i}>
          <Button aria-expanded={open} onPress={() => choose(open ? -1 : i)}>
            {open ? <ChevronDown size={14} aria-hidden/> : <ChevronRight size={14} aria-hidden/>}
            <span><small>{kinds[u.from.split("/")[0]]} · {roles[u.role]}</small>{u.shows}</span>
          </Button>
          {open && <div className="use-body">
            <strong><Ref id={id}>{p.refs[id]?.title ?? id}</Ref></strong>{u.at && <p><code>{u.at}</code></p>}
            <Loaded address={id}>{page => <EvidenceBody page={page} brief/>}</Loaded>
          </div>}
        </div>
      })}
      {own.map(a => <Argued key={a.address} a={a}/>)}
      {context && <p className="context"><Ref id={p.address}>Read it in “{p.title}”</Ref></p>}
    </div>
    <div>
      {place && available(place) && <><h3>Code of this evidence</h3><Code place={place}/></>}
      {context && !!sources.length && <><h3>Code behind the behavior</h3>
        {sources.length === 1 && !place ? <Code place={sources[0]}/> : <Files items={sources}/>}</>}
      {!place && !sources.length && <p className="soft">No code is cited here.</p>}
    </div>
  </div>
}
