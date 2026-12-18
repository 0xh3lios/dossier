import { ArrowRight } from "lucide-react";
import type { DossierView, EvidenceView } from "../src/types.ts";
import { hitPath } from "./reader.ts";
import { passageLink, readUse, useRole, type areaSelection, type Passage } from "./reading.ts";
import { Detail, EvidenceList, EvidenceRow } from "./EvidenceList.tsx";
import { Facts, FileLink, Files, Fold, Items, Status, useReader } from "./ui.tsx";

export type Selection = ReturnType<typeof areaSelection>;

export function Interpretation({reading, use, role=false}: {
  reading: ReturnType<typeof readUse>;use:Passage["use"];role?:boolean;
}) {
  const {result,prior} = reading;
  if (!prior) return <p>{role && <strong className="use-role">{useRole[use.role]} </strong>}{use.basis}</p>;
  return <>
    <p className="warn">{prior === "changed" ? "The evidence changed. Review its use here." :
      prior === "incomplete" ? "This use needs evidence or review." :
      "Another premise needs review before this result can be applied here."}</p>
    <Items list={result.changed}/>
    <Fold title={prior === "incomplete" ? "Proposed interpretation" : "Earlier interpretation"}>{use.basis}</Fold>
  </>;
}

export function Uses({items,d,inline=false,role=false}: {items:Passage[];d:DossierView;inline?:boolean;role?:boolean}) {
  const {book,params} = useReader();
  const focused = params.get("proposition") && !params.get("scope");
  if (!items.length) return null;
  return <div className="why-used">{items.map(({behavior:b,p,use:u},i) => {
    const reading = readUse(d,b,book.catalog.evidence ?? [],p,u);
    return <div key={i}>
      {!focused && (inline ? <strong>{p.statement}</strong> : <a href={passageLink(b,p.id)}>{p.statement} <ArrowRight size={12}/></a>)}
      <Interpretation reading={reading} use={u} role={(role || !inline || !focused) && u.role !== "supports"}/>
      {u.location && <small>{u.location}</small>}
    </div>;
  })}</div>;
}

export function Applications({items,d}: {items:Passage[];d:DossierView}) {
  if (!items.length) return null;
  const content = <Uses items={items} d={d}/>;
  return items.length > 3 ? <Fold title={"Related propositions · " + items.length}>{content}</Fold> :
    <Detail label={items.length === 1 ? "Proposition" : "Propositions"}>{content}</Detail>;
}

export function matchesFact(match: (...values:(string|undefined)[])=>boolean, f:EvidenceView, {d,uses}:Selection) {
  return match(f.address,f.title,f.kind,f.status,f.statement,...f.files,
    f.kind === "theorem" ? f.declaration : f.output,
    ...uses.filter(({use}) => "fact" in use && f.address === "evidence/" + d.id + "/" + use.fact).map(item => item.p.statement));
}

function FactDetails({f, selection}: {f:EvidenceView;selection:Selection}) {
  const {d,rows,uses} = selection;
  const applications = rows.flatMap(b => [b,...b.checks].flatMap(owner => (owner.support ?? [])
    .filter(s => s.record === f.address).map(u => ({owner,u}))));
  const proof = f.receipt?.proof;
  const linked = uses.filter(({use}) => "fact" in use && f.address === "evidence/" + d.id + "/" + use.fact);
  const confirmed = ["proved","executed","calculated"].includes(f.status) && !f.changed.length;
  const calculation = f.kind === "calculation";
  return <>
    {f.changed.length > 0 && <div className="notice"><Items list={f.changed}/></div>}
    {calculation ? <>
      {confirmed ? <p>{f.statement}</p> : <Fold title="Earlier calculation">{f.statement}</Fold>}
      <Items list={f.limits}/><Uses d={d} items={linked}/>
    </> : <>
      <Detail label={f.kind === "theorem" ? "Statement" : confirmed ? "Execution" : "Case"}>{f.statement}</Detail>
      {f.assumptions.length > 0 && <Detail label={f.kind === "theorem" ? "Premises" : "Assumptions"}><Items list={f.assumptions}/></Detail>}
      {f.limits.length > 0 && <Detail label="Limits"><Items list={f.limits}/></Detail>}
      {selection.focused && f.kind==="theorem" && linked.length ?
        <Detail label="Use here"><Uses d={d} items={linked} inline role/></Detail> :
        <Applications d={d} items={linked}/>}
    </>}
    {applications.length > 0 && <Fold title={"Applications · " + applications.length} open={applications.length <= 2 && !linked.length}>
      <div className="why-used">{applications.map(({owner,u},i) =>
        <div key={i}>
          <a href={hitPath(owner)}>{owner.title}</a>
          {("applicability" in owner && owner.applicability.reasoning?.status !== "linked") || !confirmed ?
            <p className="warn">Review how this result applies.</p> : <p>{u.basis}</p>}
        </div>)}</div>
    </Fold>}
    {f.kind === "theorem" ? <Fold title="Declaration, toolchain and axioms">
      <FileLink path={f.project + "/" + f.module.replaceAll(".", "/") + ".lean"}>{f.declaration}</FileLink>
      {proof && <>
        {!confirmed && <p className="warn">Earlier receipt · unconfirmed for current inputs</p>}
        <pre className="native-type">{proof.type}</pre>
        <Facts rows={[["Toolchain",proof.toolchain],["Axioms",proof.axioms.join(", ") || "None"]]}/>
      </>}
    </Fold> : <Fold title="Method and recorded output">
      <p>{f.method}</p>{calculation && <Items list={f.assumptions}/>}<FileLink path={f.output}/>
      {f.receipt && <p>{!confirmed && "Earlier receipt · "}{f.receipt.basis}</p>}<Files paths={f.files}/>
    </Fold>}
    {!calculation && <div className="entry-actions">
      <a href={hitPath(f)}>{f.kind === "theorem" ? "Proof record" : "Execution record"} <ArrowRight size={13}/></a>
    </div>}
  </>;
}

export function FactGroup(selection: Selection & {open?:boolean}) {
  const {facts} = selection;
  const first = facts[0];
  if (!first) return null;
  if (first.kind === "calculation") return facts.map(f =>
    <section className="reading-item" key={f.address}>
      <div className="reading-title"><h3><a href={hitPath(f)}>{f.title}</a></h3><Status value={f.status}/></div>
      <FactDetails f={f} selection={selection}/>
    </section>);
  const lean = first.kind === "theorem";
  return <EvidenceList label={lean ? "Theorem" : "Case"} column={lean ? "Declaration" : undefined}>
    {facts.map(f => <EvidenceRow key={f.address} title={f.title}
      column={f.kind === "theorem" && <code>{f.declaration}</code>}
      result={<Status value={f.status}/>} open={selection.open}>
      <FactDetails f={f} selection={selection}/>
    </EvidenceRow>)}
  </EvidenceList>;
}
