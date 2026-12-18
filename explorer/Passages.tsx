import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, BookOpenText, CornerDownRight, Link2 } from "lucide-react";
import type { BehaviorView, DossierView, Example, Proposition, Use } from "../src/types.ts";
import { resolveUse, ruleAddress } from "../src/propositions.ts";
import { FileLink, Files, Fold, Items, Section, Status, useReader } from "./ui.tsx";
import { Interpretation } from "./Applications.tsx";
import { checkPath, hitPath } from "./reader.ts";
import { disposition, passageGroup, passageLink, passageNumber, passages, readUse, stateOf, usedChecks, checkpointName } from "./reading.ts";

export function WorkedExample({example:e,children}: {example:Omit<Example,"propositions">;children?:ReactNode}) {
  const branches = e.kind === "branches";
  return <figure className={"worked worked-" + e.kind}>
    <figcaption>{e.title}</figcaption>
    {branches ? <div className="fork">
      <div className="common-start">{e.start}</div>
      <div className="outcomes" style={{"--values": e.columns.length-1} as CSSProperties}>{e.rows.map((row,i) =>
        <div className="outcome" key={i}>
          <strong>{row[0]}</strong>
          {row.slice(1).map((cell,j) => <div key={j}><small>{e.columns[j+1]}</small>{cell}</div>)}
        </div>)}</div>
    </div> : <table aria-label={e.title}>
      <thead><tr>{e.columns.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{e.rows.map((row,i) => <tr key={i}>
        <th scope="row">{e.kind === "sequence" && <span className="step">{i+1}</span>}{row[0]}</th>
        {row.slice(1).map((cell,j) => <td key={j} data-column={e.columns[j+1]}>{cell}</td>)}
      </tr>)}</tbody>
    </table>}
    <p>{e.origin}</p>
    {children}
  </figure>;
}

function Basis({d,b,p,u}: {d:DossierView; b:BehaviorView; p:Proposition; u:Use}) {
  const {book, references} = useReader();
  const reading = readUse(d,b,book.catalog.evidence ?? [],p,u);
  const {result:r,view,title,prior,address,name} = reading;
  const c = r.kind === "check" && r.check;
  const f = r.kind === "fact" && r.fact;
  const v = r.kind === "rule" && r.run;
  const item = r.kind === "rule" && r.rule;
  const outcome = r.changed.length && r.kind === "rule" ? "review" : r.outcome ?? "unavailable";
  const contrary = u.role === "challenges";
  return <div className={"use" + (contrary ? " contrary" : "")}>
    <div className="use-label">
      {address ? <a href={passageLink(b,p.id,view,address)} title={name} aria-label={title + " · " + name}>{title}<ArrowRight size={12}/></a> : title}
      <Status value={outcome}/>
    </div>
    <div className="use-copy">
      {prior === "premise" && f && f.kind === "theorem" && <p>{f.statement}</p>}
      <Interpretation reading={reading} use={u} role={u.role !== "supports" && (!contrary || p.uses.some(item=>item.role !== "challenges"))}/>
      {!prior && c && !b.propositions && c.applicability.operation?.status === "linked" &&
        c.applicability.operation.basis !== u.basis && <p>{c.applicability.operation.basis}</p>}
      {references && c && c.freshness === "current" && ["violated","diverges","inconclusive","error"].includes(outcome) &&
        <p className="notice">{c.result?.detail ?? "Inspect the recorded outcome before using this statement."}</p>}
      {!!c && !prior && c.applicability.status !== "linked" && <p className="warn">Applicability · <Status value={c.applicability.status}/></p>}
      {references && <div className="citation">
        {c && <><a href={checkPath(c)}>Spock · {c.model} <ArrowRight size={12}/></a>
          <FileLink path={c.spec}/>{c.snapshot && <FileLink path={c.snapshot}/>}</>}
        {v && item && <><a href={hitPath({address:ruleAddress(d.id,v.id,item.name)})}>Certora · {item.name} <ArrowRight size={12}/></a>
          <FileLink path={v.spec + "#" + item.lines}>Declaration</FileLink>
          <FileLink path={v.report}>Saved report</FileLink></>}
        {f && <a href={hitPath(f)}>{f.title} <ArrowRight size={12}/></a>}
        {u.location && <code>{u.location}</code>}
      </div>}
    </div>
  </div>;
}

export function Passages({d,b}: {d:DossierView; b:BehaviorView}) {
  const {book,params,references} = useReader();
  const rows = passages(b);
  const facts = book.catalog.evidence ?? [];
  const current = params.get("proposition");
  const states = new Map(rows.map(p => [p.id,stateOf(d,b,facts,p)]));
  const verification = d.certora?.filter(run => rows.some(p => p.uses.some(u => "rule" in u && u.rule.startsWith(run.id + "/"))));
  const example = b.example;
  const group = passageGroup(b);
  const needsReview = example?.propositions.some(id => states.get(id) !== "documented" ||
    rows.find(p => p.id === id)?.uses.some(u => !resolveUse(d,b,facts,u).ready));
  return <>
    {example && (needsReview ? <div className="notice">The example “{example.title}” needs review. Its original basis is incomplete.</div>
      : <WorkedExample example={example}>
        <nav className="example-citations" aria-label="Propositions in this example">
          {example.propositions.length === 1 ? "Proposition" : "Propositions"}
          {rows.map((p,i) => example.propositions.includes(p.id) &&
            <a key={p.id} href={passageLink(b,p.id)} title={p.statement}
              aria-label={"Proposition " + passageNumber(i) + ". " + p.statement}>{passageNumber(i)}</a>)}
        </nav>
      </WorkedExample>)}
    {!rows.length ? <p className="notice">No proposition or check has been recorded for this behavior.</p> :
      <section className="passages" aria-label={group}>
        <h2>{group} <span className="count">{rows.length}</span></h2>
        {current && !states.has(current) && <p className="notice">This {b.propositions ? "proposition" : "check"} is unavailable in the current account.</p>}
        {rows.map((p,i) => {
          const state = states.get(p.id)!;
          const selected = current === p.id;
          const label = disposition(state);
          const checks = usedChecks(b,p);
          const checkpoints = new Map(checks.filter(c => c.snapshot).map(c => [checkpointName(c), c.address]));
          return <section key={p.id} className="passage" data-proposition={p.id} tabIndex={-1}
            aria-current={selected ? "location" : undefined}>
            <header className="passage-head">
              <div className="passage-title">
                {(rows.length > 1 || example) && <span className="ordinal" aria-hidden="true">{passageNumber(i)}</span>}
                <h3><a href={passageLink(b,p.id)}>{p.statement}<Link2 size={14}/></a></h3>
                {label && <span className={"disposition " + state}>{label}</span>}
              </div>
              {!!checkpoints.size && <p className="checkpoint-line">{[...checkpoints].map(([label,address]) =>
                <a key={address} href={passageLink(b,p.id,"operations",address)}>{label} <ArrowRight size={12}/></a>)}</p>}
              {p.when && <p>{state === "review" && <strong>Earlier conditions </strong>}{p.when}</p>}
              {p.exception && <p className="exception"><strong>Exception</strong> {p.exception}</p>}
            </header>
            {p.uses.map((u,i) => <Basis key={i} d={d} b={b} p={p} u={u}/>)}
            {p.gap && <p className="gap"><strong>Unresolved</strong> {p.gap}</p>}
            {p.consequence && state === "documented" && <p className="consequence"><CornerDownRight size={14}/>{p.consequence}</p>}
            {references && <div className="passage-ref"><BookOpenText size={13}/>
              <code>{b.address}{b.propositions ? "/propositions" : ""}/{p.id}</code>
              {checks.map(c => c.boundary && <p key={c.address}>{c.boundary}</p>)}</div>}
          </section>;
        })}
        {verification?.map(run => <div key={run.id} className="verification-context">
          {run.changed.length > 0 && <p className="warn">The saved verification needs review.</p>}
          <Fold title={"Certora assumptions and limits · " + run.title}>
            <Items list={run.assumptions}/><Items list={run.limits}/><Items list={run.changed}/>
          </Fold>
        </div>)}
      </section>}
    {references && !!b.sources?.length && <Section title="Source for this behavior"><Files paths={b.sources}/></Section>}
  </>;
}

export function PassageList({d,b,mixed}: {d:DossierView; b:BehaviorView;mixed:boolean}) {
  const {book} = useReader();
  const items = passages(b);
  return <div className="passage-list">
    {mixed && !!items.length && <small>{passageGroup(b)}</small>}
    {items.length ? items.map(p => {
      const state = stateOf(d,b,book.catalog.evidence ?? [],p);
      return <a key={p.id} href={passageLink(b,p.id)}>
        {disposition(state) && <small className={"disposition " + state}>{disposition(state)}</small>}
        <span>{p.statement}</span>
      </a>;
    }) : <small>No propositions or checks recorded</small>}
  </div>;
}

export function RecordUses({d,b,items}: {d:DossierView;b:BehaviorView;items:Proposition[]}) {
  const {book} = useReader();
  return <section className="record-uses">
    <h2>Under <a href={hitPath(b)}>{b.title}</a></h2>
    {items.map(p => {
      const state = stateOf(d,b,book.catalog.evidence ?? [],p);
      return <a key={p.id} href={passageLink(b,p.id)}>
        {disposition(state) && <small className={"disposition " + state}>{disposition(state)} · </small>}{p.statement}
      </a>;
    })}
  </section>;
}
