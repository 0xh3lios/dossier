import { useMemo, useState } from "react";
import type { CertoraView, EvidenceView } from "../src/types.ts";
import { methodLine } from "../src/certoraDetail.ts";
import { ruleStatus } from "../src/propositions.ts";
import { Uses, type Selection } from "./Applications.tsx";
import { CodeSource } from "./CodeSource.tsx";
import { Detail, EvidenceList, EvidenceRow, NoMatches } from "./EvidenceList.tsx";
import { filterFor, verificationRows, type RuleEntry } from "./evidenceLists.ts";
import { loadTests, useRequest } from "./api.ts";
import { executionUses, fileName, methodLabel, sourceInventory, verificationLabel } from "./code.ts";
import { supportingFiles } from "./evidence.ts";
import { codeComparisons, firstCited, revisionName, useRole, type Passage } from "./reading.ts";
import { Facts, FileLink, Files, FilterField, Fold, Items, Section, Status } from "./ui.tsx";

type Execution = EvidenceView & {kind:"execution"};

function RunScope({run,d}: {run:CertoraView;d:Selection["d"]}) {
  return <div className="run-scope">
    <div className="run-meta">
      <strong title={run.source}>{fileName(run.source)}</strong>
      {run.revision && <code title={run.revision}>{revisionName(run.revision)}</code>}
      <span>Certora {run.version}</span><span>{run.compiler}</span>{run.recorded && <time>{run.recorded}</time>}
    </div>
    {run.changed.length > 0 && <div className="notice">Review the saved verification before relying on it.<Items list={run.changed}/></div>}
    <div className="run-controls">
      <Fold title="Assumptions and limits">
        <div className="qualifications">
          <div><strong>Assumptions</strong><Items list={run.assumptions}/></div>
          <div><strong>Limits</strong><Items list={run.limits}/></div>
        </div>
      </Fold>
      <Fold title="Build and saved inputs">
        <p>{run.title}</p>
        <p><strong>Dossier specification</strong> · {run.provenance}</p>
        <Facts rows={[["Source",<FileLink path={run.source}/>],["Dossier revision",<code>{d.revision}</code>],
          ["Recorded revision",<code>{run.revision ?? "Unrecorded"}</code>]]}/>
        {run.build && <Facts rows={[
          ["Prover build",<code>{run.build.prover}</code>],["Compiler",<code>{run.build.compiler}</code>],
          ["Optimizer",run.build.optimizerRuns == null ? "Disabled" : run.build.optimizerRuns+" runs"],
          ["Prover runtime SHA-256",<code>{run.build.runtimeHash}</code>],
        ]}/>}
        {run.recorded && <Facts rows={[["Report digest",<code>{run.reportHash}</code>],
          ["Inputs digest",<code>{run.inputsHash}</code>]]}/>}
        <Files paths={[...new Set([...(run.recorded ? [run.report,run.inputs] : []),run.config,run.spec,...run.files])].filter(f => f !== run.source)}/>
      </Fold>
    </div>
  </div>;
}

// Keep a citation's assertion and basis next to the outcome. At behavior
// depth the outline already offers every proposition in this list.
function Implications({items,selection}: {items:Passage[];selection:Selection}) {
  if (!items.length) return null;
  const inline = selection.level === "behavior" && (!selection.focused || items.length === 1);
  const uses = (list:Passage[]) => <Uses items={list} d={selection.d} inline={inline}/>;
  if (selection.focused && items.length === 1) {
    return <Detail label={useRole[items[0].use.role]}>{uses(items)}</Detail>;
  }
  const visible = selection.rule || items.length <= 4 ? items.length : 3;
  return <Detail label={selection.focused ? "Use here" : items.length === 1 ? "Proposition" : "Propositions"}>
    {uses(items.slice(0,visible))}
    {items.length > visible && <Fold title={"More citations · " + (items.length-visible)}>{uses(items.slice(visible))}</Fold>}
  </Detail>;
}

function Verification({run,entries,selection}: {run:CertoraView;entries:RuleEntry[];selection:Selection}) {
  const {d,rule:target,focused} = selection;
  const [query,search] = useState("");
  const match = filterFor(query);
  const shown = entries.filter(({rule:r,uses}) => match(r.title,r.name,r.kind,...r.methods ?? [],ruleStatus(run,r),
    ...uses.flatMap(({p,use}) => [p.statement,use.location])));
  // A single dependency is already the next row. Preserve the explicit
  // edges for larger sets and when filtering has hidden a prerequisite.
  const adjacent = shown.length === 2 && !shown[0].prerequisite && shown[1].prerequisite ? shown[1].rule.name : undefined;
  return <div className="verified-build">
    <RunScope run={run} d={d}/>
    {entries.length > 8 && <FilterField label="Filter rules and invariants" value={query} change={search}/>}
    {!shown.length ? <NoMatches clear={() => search("")}/> :
      <EvidenceList label={verificationLabel(shown)} column="CVL declaration">
        {shown.map(({rule:r,uses,prerequisite}) => {
          const status = ruleStatus(run,r);
          const required = r.requires?.filter(name => name !== adjacent);
          const direct = target === run.id + "/" + r.name;
          return <EvidenceRow key={r.name} title={r.title} column={<code>{r.name}</code>}
            tag={r.kind === "invariant" ? "Invariant" : undefined}
            note={prerequisite ? "Prerequisite" : undefined}
            result={<Status value={status}/>} open={direct || (!prerequisite && focused)}>
            {status === "review" && <div className="notice">Earlier outcome · {r.outcome}<Items list={r.issues}/></div>}
            <Implications items={prerequisite ? [] : uses} selection={selection}/>
            {!uses.length && !prerequisite && <p className="muted">No proposition cites this declaration.</p>}
            {!!required?.length && <Detail label="Requires">
              {required.map(name => {
                const dep = run.rules.find(item => item.name === name);
                return <div key={name}>{dep?.title ?? name} <Status value={dep ? ruleStatus(run,dep) : "missing"}/></div>;
              })}
            </Detail>}
            {!!r.detail?.reasons.length && <div className="notice"><Items list={r.detail.reasons}/></div>}
            {r.methods && <Fold title={methodLabel(r)}>
              {r.detail?.base && <p>Constructor · {r.detail.base}</p>}
              <ul className="method-list">{r.detail?.methods?.map(row => <li key={row.method}><code>{row.method}</code> · {methodLine(row)}</li>) ??
                r.methods.map(method => <li key={method}><code>{method}</code></li>)}</ul>
            </Fold>}
            <FileLink path={run.spec + "#" + r.lines}>{fileName(run.spec)} · {r.lines}</FileLink>
          </EvidenceRow>;
        })}
      </EvidenceList>}
  </div>;
}

function RecordedTests({path,digest}: {path:string;digest:string}) {
  const request = useMemo(() => loadTests(path,digest),[path,digest]);
  const {data,loading,error} = useRequest(request);
  if (loading) return <p role="status">Reading test output…</p>;
  if (error || !data) return <p className="warn">Saved test names unavailable. Review the output and receipt.</p>;
  if (!data.length) return null;
  return <Fold title={"Passing tests in the full run · " + data.length}>
    <ul className="method-list">{data.map(({suite,name},i) => <li key={i}><code>{suite} · {name}</code></li>)}</ul>
  </Fold>;
}

function ExecutionTest({f,selection}: {f:Execution;selection:Selection}) {
  const {level,focused} = selection;
  const {linked,comparisons:support} = executionUses(selection,f.address);
  const confirmed = f.status === "executed" && !f.changed.length;
  const digest = f.receipt?.inputs[f.output];
  const narrow = level === "behavior";
  const comparisons = support.map(({titles,support:u,reviewed},i) => <div className="mini-review" key={i}>
    {titles.size > 0 && <strong>{[...titles].join(" · ")}</strong>}
    {confirmed && reviewed ?
      <p>{u.relation === "assumed" && <b>Assumed </b>}{u.basis}</p> : <p className="warn">Review how the test applies.</p>}
  </div>);
  const detail = <>
    {!confirmed && <div className="notice">Review this execution before relying on it.<Items list={f.changed}/></div>}
    {!focused && <Implications items={linked} selection={selection}/>}
    {!!support.length && (!focused || !!linked.length) && <Fold title={linked.length ? "Other uses of this run" : "What the execution covers"} open={!linked.length && support.length <= 2 && narrow}>
      {comparisons}
    </Fold>}
    {!narrow && <Detail label="Run scope">{f.statement}</Detail>}
    {!!f.limits.length && <Detail label="Limits"><Items list={f.limits}/></Detail>}
    {!!f.assumptions.length && <Detail label="Assumptions"><Items list={f.assumptions}/></Detail>}
    {confirmed && digest && f.output.endsWith(".json") && <RecordedTests path={f.output} digest={digest}/>}
    <Fold title="Method and recorded output">
      {narrow && <p>{f.statement}</p>}
      <p>{f.method}</p>
      {f.receipt && <p>{!confirmed && "Earlier receipt · "}{f.receipt.basis}</p>}
      <FileLink path={f.output}>Recorded output</FileLink>
      <Fold title="Input files"><Files paths={f.files}/></Fold>
    </Fold>
  </>;
  if (focused) return <div className="focused-execution">
    {linked.length ? <Implications items={linked} selection={selection}/> :
      <Detail label="Model comparison">{comparisons}</Detail>}
    <div className="execution-receipt"><span>Recorded run</span> {f.title}<Status value={f.status}/></div>
    {detail}
  </div>;
  return <EvidenceRow title={f.title} result={<Status value={f.status}/>} open={narrow && linked.length <= 2}>
    {detail}
  </EvidenceRow>;
}

function Correspondence({rows}:Selection) {
  const checks = codeComparisons(rows);
  if (!checks.length) return null;
  return <Fold title={"Model correspondence · " + checks.length}>
    {checks.map(c => {
      const link = c.applicability.implementation;
      return <div className="mini-review" key={c.address}><strong>{c.title}</strong> <Status value={link?.status ?? "model-only"}/>
        {link?.status === "linked" && <p>{link.basis}</p>}<Items list={link?.changed}/>
        <Files paths={supportingFiles(c,"implementation")}/>
      </div>;
    })}
  </Fold>;
}

export function Implementation(selection:Selection) {
  const {d,rows,uses,whole,facts,rule,focused,level} = selection;
  const cited = selection.citation;
  const preferred = cited && "rule" in cited ? cited.rule : undefined;
  const runs = firstCited(d.certora ?? [], r=>preferred?.startsWith(r.id + "/") ?? false).flatMap(run => {
    const entries = firstCited(verificationRows(run,uses,whole,rule), e=>run.id + "/" + e.rule.name === preferred);
    return entries.length ? [{run,entries}] : [];
  });
  const tests = rule ? [] : facts.filter((f): f is Execution => f.kind === "execution");
  const sources = sourceInventory(rule ? [] : rows,rule ? [] : runs.map(r => r.run));
  const source = <CodeSource {...sources} behavior={level === "behavior"} focused={focused}/>;
  const count = runs.reduce((n,r) => n + r.entries.length,0);
  if (!sources.files.length && !sources.records.length && !count && !tests.length)
    return codeComparisons(rows).length ? <Correspondence {...selection}/> : <p className="empty">No source, Certora result or execution test recorded here.</p>;
  const testFirst = cited && "fact" in cited;
  const executions = !!tests.length && <Section title="Execution tests">
    {focused ? tests.map(f => <ExecutionTest key={f.address} f={f} selection={selection}/>) :
      <EvidenceList label="Recorded run">{tests.map(f => <ExecutionTest key={f.address} f={f} selection={selection}/>)}</EvidenceList>}
  </Section>;
  return <div className="evidence-index code-index">
    {testFirst && executions}
    {!focused && source}
    {count > 0 ? <Section title="Certora verification">
      {runs.map(({run,entries}) => <Verification key={run.id} run={run} entries={entries} selection={selection}/>)}
    </Section> : !!d.certora?.length && <p className="no-verification">No Certora rule or invariant is attached to this {focused ? rows[0]?.propositions ? "proposition" : "check" : level === "section" ? "module" : "behavior"}.</p>}
    {!testFirst && executions}
    {focused && source}
    {level === "behavior" && <Correspondence {...selection}/>}
    {whole && !rule && !!d.coverageGoal?.remaining.length && <Fold title={"Open coverage · " + d.coverageGoal.remaining.length}>
      <Items list={d.coverageGoal.remaining}/>
    </Fold>}
  </div>;
}
