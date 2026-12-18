import { ArrowLeft } from "lucide-react";
import { citedRule } from "../src/propositions.ts";
import { date, Snapshot } from "./Check.tsx";
import { FactGroup, Uses, type Selection } from "./Applications.tsx";
import { Implementation } from "./Implementation.tsx";
import { Models } from "./Models.tsx";
import { provenanceOnly } from "./views.ts";
import { checkPath, modelStatus } from "./reader.ts";
import { areaSelection, checkpointName, disposition, stateOf, firstCited, groupBy, passageLink, passageNumber, passages, type Subject } from "./reading.ts";
import { CopyText, FileLink, Fold, Items, Section, Status, useReader } from "./ui.tsx";

function Operations(selection: Selection) {
  const {d,rows,whole,facts,uses,focused} = selection;
  const cited = selection.citation;
  const checkpointFirst = cited && "check" in cited;
  const groups = groupBy(firstCited(rows.flatMap(b => b.checks.filter(c => c.snapshot)),
    c=>!!checkpointFirst && c.id===cited.check), c=>c.snapshot!);
  const calculations = facts.filter(f => f.kind === "calculation");
  const relevant = Object.entries(d.deployments ?? {}).filter(([id]) => whole || groups.some(([,list]) => {
    const s = list[0].observation;
    return id === s?.deployment || Object.keys(s?.block?.peers ?? {}).includes(id);
  }));
  const quantities = !!calculations.length && <Section title="Calculated quantities">
    <FactGroup {...selection} facts={calculations}/>
  </Section>;
  return <>
    {!groups.length && !calculations.length && <p className="source-line">No checkpoint supplies a modeled starting state for this selection.</p>}
    {!focused && rows.flatMap(b => (b.propositions ?? []).filter(p => p.gap).map(p =>
      <div key={b.address + p.id} className="gap"><a href={passageLink(b,p.id)}>{p.statement}</a><p>{p.gap}</p></div>))}
    {!checkpointFirst && quantities}
    {groups.map(([path,list]) => {
      const c = list[0], s = c.observation;
      const name = s?.deployment ? d.deployments?.[s.deployment]?.name ?? s.deployment : s?.kind === "illustrative" ? "Illustrative starting state" : path.split("/").at(-1)!;
      return <Section key={path} title={name}>
        <div className="source-line">{checkpointName(c)}{s?.block && <time dateTime={s.asOf}>· {date(s.asOf)}</time>}</div>
        {list.map(x => {
          const link = x.applicability.operation;
          const related = uses.filter(({behavior:b,use:u}) => b.propositions && "check" in u && b.address + "/" + u.check === x.address);
          const context = provenanceOnly(x);
          const anchor = context ? "Trace context only" : s?.kind === "recorded" ? "Recorded starting state" :
            s?.kind === "illustrative" ? "Illustrative starting state" : "Starting state";
          const result = x.mode === "trace" ? "Trace reconstruction" : "Modeled outcome";
          const assessed = link?.status === "linked" && x.freshness === "current";
          const repeats = focused && (related.length === 0 ||
            related.some(({p}) => p.statement.replace(/[.]$/, "") === x.title.replace(/[.]$/, "")));
          return <section className="reading-item operation-entry" key={x.address}>
            <h3>{anchor}</h3>
            {assessed ? <p>{link.basis}</p> : <p className="warn">Use of this checkpoint · <Status value={x.freshness === "stale" ? "review" : link?.status ?? "unassessed"}/></p>}
            <Items list={link?.changed}/>
            <Items list={x.start?.issues}/>
            <h3>{result}</h3>
            <Uses d={d} items={related} inline={focused}/>
            <div className="source-line"><a href={checkPath(x)} title={x.title}>{repeats ? "Spock check" : x.title}</a><Status value={modelStatus(x)}/></div>
            {!!x.start?.assumptions?.length && <><h3>Assumptions</h3><Items list={x.start.assumptions}/></>}
            {!!x.start?.unknowns?.length && <><h3>Unknowns</h3><Items list={x.start.unknowns}/></>}
            <Fold title="Exact values, mapping and effective start"><Snapshot check={x}/></Fold>
          </section>;
        })}
      </Section>;
    })}
    {checkpointFirst && quantities}
    {!!relevant.length && <Section title="Deployment identities">{relevant.map(([id,t]) => <div className="reading-item deployment-entry" key={id}>
      <h3>{t.name}</h3><p>{t.description}</p><div className="address"><code>{t.network} · {t.address}</code><CopyText text={t.address} label="Copy deployment address"/></div>
      <p>Deployment revision <code>{t.revision}</code></p>
      {d.deploymentFiles?.[id] && <FileLink path={d.deploymentFiles[id]}/>}
    </div>)}</Section>}
    {!!Object.keys(d.deploymentIssues ?? {}).length && <Section title="Unresolved deployments">{Object.entries(d.deploymentIssues!).map(([id,issue]) => <div key={id}><p className="warn">{id} · {issue}</p>{d.deploymentFiles?.[id] && <FileLink path={d.deploymentFiles[id]}/>}</div>)}</Section>}
  </>;
}

export function Area({page,view}: {page:Subject;view:string}) {
  const {book,params} = useReader();
  const d = page.dossier;
  const selection = areaSelection(page,params,book.catalog.evidence ?? []);
  const {whole,focused,rule} = selection;
  const chosen = params.get("proposition");
  const b = page.kind === "behavior" ? page.behavior : undefined;
  const entries = b ? passages(b) : [];
  const index = entries.findIndex(p => p.id === chosen);
  const p = entries[index];
  const state = b && p ? stateOf(d,b,book.catalog.evidence ?? [],p) : undefined;
  if (rule && !citedRule(d.certora,rule)) return <p className="notice">This verification rule is unavailable. <a href={page.path + "?view=implementation"}>All rules</a></p>;
  if (b && chosen && !p) return <p className="notice">This {b.propositions ? "proposition" : "check"} is unavailable. <a href={page.path}>Return to the behavior</a></p>;
  const key = [view,params.get("scope"),chosen,rule,params.get("environment"),params.get("cite")].join(":");
  const base = page.path + "?view=" + view;
  return <div className="reading-area">
    {rule && <div className="return-scope"><a href={base}><ArrowLeft size={13}/> All rules and invariants</a></div>}
    {page.kind !== "dossier" && whole && <div className="return-scope">
      <a href={p && b ? passageLink(b,p.id,view) : base}><ArrowLeft size={13}/> {p?.statement ?? page.title}</a>
    </div>}
    {p && b && focused && <div className="selected-claim">
      <div className="focus-actions">
        <a href={passageLink(b,p.id)}><ArrowLeft size={13}/>{b.propositions ? "Proposition" : "Spock check"} {passageNumber(index)}</a>
        <a href={base}>{b.propositions ? "All propositions" : "All Spock checks"}</a>
      </div>
      <div className="focus-title"><strong>{p.statement}</strong>
        {state && disposition(state) && <span className={"disposition " + state}>{disposition(state)}</span>}
      </div>
      {p.when && <p>{state === "review" && <strong>Earlier conditions </strong>}{p.when}</p>}{p.exception && <p><strong>Exception</strong> {p.exception}</p>}
      {p.gap && <p className="gap"><strong>Unresolved</strong> {p.gap}</p>}
    </div>}
    {focused && params.has("cite") && !selection.citation && <p className="notice">The selected citation is unavailable in this view.</p>}
    {view === "models" ? <Models key={key} {...selection}/> :
      view === "implementation" ? <Implementation key={key} {...selection}/> : <Operations key={key} {...selection}/>}
    {!whole && !focused && <div className="widen-scope"><a href={base + "&scope=all"}>
      {view === "implementation" ? "Code & verification" : view === "models" ? "Models & proofs" : "Operations"} for the entire dossier
    </a></div>}
  </div>;
}
