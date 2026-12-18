import { useState } from "react";
import { ArrowLeft, CircleCheck, ArrowRight } from "lucide-react";
import { environments, localKey, type Environment, type Structure } from "../src/structure.ts";
import type { CheckView } from "../src/types.ts";
import { FactGroup, Interpretation, Uses, type Selection } from "./Applications.tsx";
import { CheckDetail } from "./Check.tsx";
import { hasBranchingPrefix } from "./evidence.ts";
import { Definitions, LeadOperation, Sequence } from "./Definitions.tsx";
import { Detail, EvidenceList, EvidenceRow, ListTools, NoMatches } from "./EvidenceList.tsx";
import { exploration, filterFor, inputName, matchesModel, modelEntries, type ModelEntry } from "./evidenceLists.ts";
import { definitionFocus, interpretation, method, modelScope, modelTerms, propertyReading, scenario, selectedEnvironment } from "./modelReading.ts";
import { WorkedExample } from "./Passages.tsx";
import { checkPath } from "./reader.ts";
import { checkpointName, firstCited, readUse } from "./reading.ts";
import { currentModel, inputLabel } from "./views.ts";
import { Facts, FileLink, Fold, Items, Section, Status, useReader } from "./ui.tsx";

type Context = {selection:Selection;guide?:Structure};

function Scenario({env,guide}:{env:Environment;guide:Structure}) {
  const {shared,paths} = scenario(env);
  const comparing = env.kind==="comparison";
  return <div>
    <h3>{env.kind==="exploration"?"Available actions":env.kind==="calculation"?"Calculation":
      comparing && !paths.length ? "Compared cases" : !shared.length ? "Alternative branches" : "Modeled sequence"}</h3>
    {!!shared.length && <Sequence steps={shared} guide={guide} choices={env.kind==="exploration" || comparing && !paths.length}/>}
    {paths.length>0 && <div className="model-branches">
      {paths.map(([name,steps])=><div key={name}>
        <strong>{name}</strong>
        <Sequence steps={steps} guide={guide} choices={steps.length===1}/>
      </div>)}
    </div>}
  </div>;
}

function Conditions({c,env,guide}:{c:CheckView;env?:Environment;guide?:Structure}) {
  const n = currentModel(c);
  const next = guide?.program?.uses[localKey(c)]?.definitions
    .map(i=>guide.program!.definitions[i]).find(def=>def.kind==="action" &&
      (n?.next===def.name || n?.next.endsWith("::"+def.name)));
  const file = next ? next.file+"#L"+next.first+"-L"+next.last : c.spec;
  const settings = n && <div className="native-setup">
    <div className="setup-line"><code>{n.init}</code><ArrowRight size={13}/><FileLink path={file}>{n.next}</FileLink>
      {n.terminal && <span>Terminal condition <code>{n.terminal}</code></span>}</div>
    <Facts rows={[
      ["State fields",<div className="native-fields">{n.fields.map(f=><code key={f.name}>{f.name} · {f.type.split("::").at(-1)}</code>)}</div>],
      ["Actions",!!n.actions.length && n.actions.map(a=><div key={a.name}>
        <code>{a.name}({a.parameters.map(p=>p.name).join(", ")})</code>
        {a.guards.map((s,i)=><code className="guard" key={i}>{s}</code>)}
      </div>)],
      ["Constants",!!n.constants.length && n.constants.map(k=><div key={k.name}><code>{k.name} = {k.value ?? "?"}</code></div>)],
      ["Assumptions",!!n.assumptions.length && <Items list={n.assumptions}/>],
      ["Deadlock check",n.deadlock ? "Enabled" : "Disabled"],
      ["State limit",c.mode !== "prove" && (c.maxStates ?? 100000).toLocaleString("en-US")],
    ]}/>
    {n.truncated && <p className="warn">Some model details are unavailable.</p>}
  </div>;
  return <div className="environment-detail">
    {env && guide && <>
      <div className="model-layout">
        <div>
          <h3>Modeled conditions</h3>
          <p>{env.start}</p>
          {env.inputs && <dl className="input-choices">{Object.entries(env.inputs).map(([name,value])=>
            <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
        </div>
        <Scenario env={env} guide={guide}/>
      </div>
      <div className="model-boundary">
        <p><strong>Retained state</strong>{env.retains}</p>
        <p><strong>Limits</strong>{env.limits}</p>
      </div>
    </>}
    {c.snapshot && <div className="model-snapshot">
      <a href={checkPath(c)+"?view=snapshot"}>{checkpointName(c)}</a> · {inputLabel(c)}
      {c.start?.compatibility && <span> · Start replay <Status value={c.start.compatibility}/></span>}
      {!!c.start?.issues.length && <div className="warn"><Items list={c.start.issues}/></div>}
      {!env && !!c.start?.assumptions.length && <Items list={c.start.assumptions}/>}
    </div>}
    {settings && (env ? <Fold title="Spock settings and state fields">{settings}</Fold> : settings)}
    {!settings && <p>Current Spock settings unavailable. <FileLink path={c.spec}/></p>}
  </div>;
}

function PropertyRow({entry,selection,guide,open,standalone=false}:Context & {entry:ModelEntry;open:boolean;standalone?:boolean}) {
  const {check:c,behavior} = entry;
  const {d,uses,focused} = selection;
  const {reading,issue} = interpretation(guide,c);
  const {status,witness,kind,properties,witnesses} = propertyReading(c);
  const linked = uses.filter(({behavior:b,use})=>b.address===behavior.address && !!b.propositions && "check" in use && use.check===c.id);
  const facts = uses.filter(({behavior:b,p,use})=>b.address===behavior.address && "fact" in use &&
    linked.some(l=>l.p.id===p.id) && selection.facts.some(f=>f.kind==="execution" && "fact" in use && f.address==="evidence/"+d.id+"/"+use.fact));
  const evidence = useReader().book.catalog.evidence ?? [];
  const review = c.applicability.status;
  const problems = [...new Set([...c.changed,...c.applicability.changed,...c.start?.issues ?? []])];
  const notices = focused && linked.length ? c.start?.issues ?? [] : problems;
  const expressions = guide?.program?.uses[localKey(c)]?.expressions;
  const ready = !issue && c.freshness==="current" && (review==="linked" || review==="model-only")
    && !problems.length && linked.every(({behavior:b,p,use})=>!readUse(d,b,evidence,p,use).prior);
  const available = ready && status==="holds";
  const detail = ready && (status==="holds" || status==="violated") && reading?.detail;
  const title = reading?.title ?? c.title;
  const body = <>
    {notices.length>0 && <div className="notice"><Items list={notices}/></div>}
    {standalone && reading?.example && available && <WorkedExample example={reading.example}/>}
    {detail && <p className="property-note">{detail}</p>}
    {reading?.example && !standalone && available && <WorkedExample example={reading.example}/>}
    {focused && !detail && linked.length>0 && <Uses d={d} items={linked} inline/>}
    {c.boundary && <Detail label="Scope">{c.boundary}</Detail>}
    {!!c.assumptions?.length && <Detail label="Assumptions"><Items list={c.assumptions}/></Detail>}
    {linked.length>0 && !focused && <Detail label={linked.length===1?"Proposition":"Propositions"}><Uses d={d} items={linked} inline/></Detail>}
    {facts.map(({behavior:b,p,use},i)=><Detail key={i} label="Execution test">
      <Interpretation reading={readUse(d,b,evidence,p,use)} use={use}/>
      <small className="test-location">{use.location}</small>
    </Detail>)}
    {standalone && !linked.length && review !== "linked" && <p>Applicability · <Status value={review}/></p>}
    <Fold title="Spock model and properties">
      <div className="model-origin"><code>{c.model}</code><FileLink path={c.spec}>{c.spec.split("/").at(-1)}</FileLink>
        {c.extension && <FileLink path={c.extension}>{c.extension.split("/").at(-1)}</FileLink>}
        {exploration(c)!=="Check" && <span>{exploration(c)}</span>}
        <span>Applicability · <Status value={review}/></span>
      </div>
      <div className="native-obligations">{properties.map((p,i)=>
        <div key={i}><span>{p.kind}</span> <code>{p.name}</code>
          {witnesses.includes(p.name) && <span> · Witness recorded</span>}
          {expressions?.filter(x=>x.property===p.name).map((x,j)=>
            <div key={j}>{x.role==="predicate" && <span>State predicate </span>}<code>{x.source}</code></div>)}
        </div>)}</div>
    </Fold>
    <Fold title={witness ? "Witness and run details" :
      status==="violated" ? (hasBranchingPrefix(c.result) ? "Search result and run details" : "Counterexample and run details") :
      witnesses.length ? "Witnesses and run details" : "Run details"}><CheckDetail check={c}/></Fold>
  </>;
  const outcome = witness ? <span className="status good"><CircleCheck size={13}/>Witness found</span> : <Status value={status}/>;
  return standalone ? <section className="individual-property">
    <header><h3>{title}</h3><span>{kind}</span>{outcome}</header>
    <div>{body}</div>
  </section> : <EvidenceRow title={title} column={kind} result={outcome} open={open}
    note={review!=="linked" && <span>Applicability · <Status value={review}/></span>}>{body}</EvidenceRow>;
}

function Properties({entries,selection,guide}:Context & {entries:ModelEntry[]}) {
  return <div className="properties-list">
    <EvidenceList label="Property" column="Obligation">
      {entries.map(e=><PropertyRow key={e.check.address} entry={e} selection={selection} guide={guide} open={(entries.length===1 && selection.level==="behavior") || (!!selection.citation && "check" in selection.citation && selection.citation.check===e.check.id)}/>)}
    </EvidenceList>
  </div>;
}

type Group = ReturnType<typeof environments<ModelEntry>>[number];
function heading({description,entries}:Group) {
  const c = entries[0].check;
  if (description) return description.title;
  const n = currentModel(c);
  if (!n) return c.title;
  const titles = [...new Set(entries.map(e=>e.behavior.title))];
  return titles.length===1 ? titles[0] : n.next.split("::").slice(-2).join("::");
}

function Setup({group,selection,guide,showProperties=true}:Context & {group:Group;showProperties?:boolean}) {
  const {description,entries,issue} = group;
  const c = entries[0].check;
  const env = description && !issue ? selectedEnvironment(description,new Set(entries.map(e=>localKey(e.check)))) : undefined;
  return <>
    {issue && <p className="notice">{issue}</p>}
    <Conditions c={c} guide={guide} env={env}/>
    {showProperties && <Properties guide={guide} entries={entries} selection={selection}/>}
  </>;
}

function EnvironmentList({groups,guide,selection}:Context & {groups:Group[]}) {
  return <div className="environment-list">
    <EvidenceList label="Environment" column="Exploration" last="Checks">
      {groups.map(group=>{
        const {entries,description,issue} = group;
        const c = entries[0].check;
        const native = currentModel(c);
        const choices = description?.inputs && Object.keys(description.inputs).slice(0,3).join(" · ");
        const cited = selection.citation;
        return <EvidenceRow key={c.address} title={heading(group)}
          open={cited && "check" in cited && entries.some(e=>e.check.id === cited.check)}
          column={description && !issue ? <>{method[description.kind]}{c.snapshot && <small>{inputName(c)}</small>}</> : inputName(c)}
          result={entries.length}
          note={issue ? <span className="warn">Needs review</span> : description ? choices ?? description.start :
            native && <code>{native.init} → {native.next}</code>}>
          <Setup group={group} guide={guide} selection={selection}/>
        </EvidenceRow>;
      })}
    </EvidenceList>
  </div>;
}

export function Models(selection:Selection) {
  const {d,rows,facts,focused,level,sectionId} = selection;
  const {params} = useReader();
  const target = level === "dossier" ? params.get("environment") : null;
  const guide = modelScope(selection,target);
  const [grouping,choose] = useState("Environments");
  const [query,search] = useState("");
  const component = level==="dossier" && !target && params.get("component");
  const narrowed = component ? definitionFocus(guide,d.id,component,params.get("operation") ?? undefined) : undefined;
  const cited = selection.citation;
  const proofFirst = cited && "fact" in cited;
  const entries = firstCited(modelEntries(d,rows).filter(e=>!narrowed || narrowed.keys.has(localKey(e.check))),
    e=>!!cited && "check" in cited && cited.check === e.check.id);
  const proofs = facts.filter(f=>f.kind==="theorem" && (!narrowed || narrowed.proofs.has(f.address)));
  const match = filterFor(query);
  const checks = entries.filter(e=>{
    if (target && !guide?.environments.some(g=>Object.hasOwn(g.checks,localKey(e.check)))) return false;
    return !query || matchesModel(match,e) || match(...modelTerms(guide,e.check));
  });
  const collected = environments(checks,guide);
  const all = environments(entries,guide);
  const compact = level==="behavior" || !!target;
  const single = compact && collected.length===1;
  const singleCheck = focused && checks.length===1;
  const theorems = target ? [] : proofs;
  const context = {selection,guide};
  const proof = !!theorems.length && <Section title="Mathematical proofs" count={theorems.length}>
    <FactGroup {...selection} facts={theorems} open={focused || !entries.length}/>
  </Section>;
  if (!entries.length && !proofs.length && !guide?.components.length)
    return <p className="empty">No executable definitions or mathematical proofs are recorded here.</p>;
  return <div className={"evidence-index models-area models-"+level}>
    {(target || narrowed) && <div className="return-scope"><a href={"#/dossiers/"+d.id+"?view=models"}><ArrowLeft size={13}/> All models</a></div>}
    {target && !checks.length && <p className="notice">This execution environment is unavailable.</p>}
    {guide?.issues?.["*"] && <p className="notice">{guide.issues["*"]}</p>}
    {level==="dossier" && !target && guide && <Definitions guide={guide} owner={d.id} primary/>}
    {narrowed?.title && <div className="model-focus">
      <h2>{narrowed.title}</h2>
      <p>{entries.length===0 ? "No recorded checks use this definition." :
        (entries.length===1 ? "One check uses" : entries.length+" checks use")+" this definition."}</p>
    </div>}
    {level==="section" && sectionId && guide && <LeadOperation guide={guide} section={sectionId}/>}
    {proofFirst && proof}
    {singleCheck && <PropertyRow entry={checks[0]} {...context} standalone open/>}
    {!compact && (entries.length>3 || all.length>1) && <ListTools label="Browse Spock models"
      options={[["Environments",<>Environments <span>{all.length}</span></>],["Checks",<>Checks <span>{entries.length}</span></>]]}
      choice={grouping} choose={choose} query={query} search={search} placeholder="Filter environments and checks"/>}
    {!!query && !checks.length && <NoMatches clear={()=>search("")}/>}
    {checks.length>0 && (single ?
      <>
        <section className="section single-environment">
          <div className="model-title"><h2>{collected[0].description || target ? heading(collected[0]) : "Execution environment"}</h2>
            {collected[0].description && !collected[0].issue && <small>{method[collected[0].description.kind]}</small>}
          </div>
          <div className="model-frame"><Setup {...context} group={collected[0]} showProperties={false}/></div>
        </section>
        {!singleCheck && <Section title="Checked properties" count={checks.length}>
          <Properties {...context} entries={checks}/>
        </Section>}
      </> : grouping==="Checks" ?
        <Section title="Spock checks" count={checks.length}><Properties {...context} entries={checks}/></Section> :
        <Section title="Execution environments" count={collected.length}><EnvironmentList {...context} groups={collected}/></Section>
    )}
    {!proofFirst && proof}
    {(level!=="dossier" || target) && guide && !!checks.length &&
      <Definitions guide={guide} owner={d.id} focus={focused}/>}
  </div>;
}
