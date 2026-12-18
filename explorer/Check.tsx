import type { ReactNode } from "react";
import { Link } from "react-aria-components";
import { CircleAlert, Database } from "lucide-react";
import type { CheckView, Layer, Result } from "../src/types.ts";
import { assessment, changedInputs, fields, modelPaths, reviewNames, reviewStatus, supportingFiles } from "./evidence.ts";
import { PathView } from "./PathView.tsx";
import { changed, checkPath, modelStatus } from "./reader.ts";
import { currentModel, inputLabel, provenanceOnly } from "./views.ts";
import { Facts, FileLink, Files, Fold, Items, ListSection, Section, Status } from "./ui.tsx";

type Props = { check: CheckView };
export const date = (stamp: string) => stamp.replace(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(\.\d+)?Z$/, "$1 $2 UTC");

export function checkpoint(check: CheckView) {
  const s = check.observation;
  if (!s) return check.snapshot ? "Snapshot unavailable" : "No snapshot";
  const when = s.block ? s.block.network + " block " + s.block.number.toLocaleString("en-US") : date(s.asOf);
  return [s.kind, s.deployment, when].filter(Boolean).join(" · ");
}

function Notice({children}: {children: ReactNode}) {
  return <div className="check-notice"><CircleAlert size={15}/><div>{children}</div></div>;
}

export function NextAction({check, compact}: Props & {compact?: boolean}) {
  const {applicability, freshness, result} = check;
  if (!changed(check)) {
    const reason = freshness === "unrun" ? "Run the model." :
      result && ["inconclusive", "error"].includes(result.status) ? result.detail : undefined;
    const advice = applicability.status === "unassessed" ? "Assess how the model corresponds to the cited evidence." : undefined;
    return reason || advice ? <Notice>{[reason, advice].filter(Boolean).join(" ")}</Notice> : null;
  }
  const inputs = changedInputs([...check.changed, ...applicability.changed]);
  const list = inputs.map(({name, path, problem}) => <div key={name}>
    {path ? <FileLink path={path}/> : <code>{name}</code>}{problem && " · " + problem}
  </div>);
  const names = inputs.map(item => item.name);
  const sourceMissing = inputs.some(item => item.name.startsWith("source:") && item.problem);
  const pending = [];
  if (applicability.implementation?.status === "review") pending.push("implementation");
  if (applicability.reasoning?.status === "review") pending.push("reasoning");
  if (applicability.operation?.status === "review") pending.push("operational");
  return <Notice>
    {applicability.status === "review" && freshness === "current" && "The model result is current. "}
    {pending.length > 0 && "Review the " + pending.join(" and ") + " evidence. "}
    {sourceMissing ? "Restore the cited source and verify its identity before assessing the implementation. " :
      names.some(name => name.startsWith("source:")) && "Compare the revised source with the model and the implementation tests. "}
    {names.some(name => /^(deployment|@snapshot):/.test(name) || name.includes("different deployment")) &&
      "Verify the deployment and collect evidence for the selected checkpoint. "}
    {names.some(name => name.startsWith("evidence:")) && "Reproduce the cited evidence from its original inputs. "}
    {names.some(name => name.includes("guidance:")) && <>Revisit the <Link href="#/guidance">guidance</Link> for this check. </>}
    {freshness === "stale" && "Restore any missing inputs and rerun this check. "}
    {applicability.status === "review" && !pending.length && "Reassess the affected evidence."}
    {compact && list.length > 2 ? <Fold title={"Changed inputs · " + list.length}>{list}</Fold> : list}
  </Notice>;
}

// Fold mounts this only when opened. Do not serialize a large report for a collapsed panel.
function NativeJSON({value}: {value: unknown}) {
  return <pre className="check-json">{JSON.stringify(value, null, 2)}</pre>;
}

const metrics = [
  ["distinct", "Distinct states"], ["depth", "Depth"], ["generated", "Generated"],
  ["states", "States"], ["matched", "Matched"], ["proved", "Proved"], ["obligations", "Obligations"],
  ["failed", "Failed"], ["unknown", "Unknown"],
];

function Run({check}: Props) {
  const {result, freshness} = check;
  const reasoning = reviewStatus(check, "reasoning");
  const stale = freshness === "stale" ? result : undefined;
  const stats = metrics.flatMap(([name, label]) => {
    const value = result?.report[name];
    return typeof value === "number" ? [{label, value}] : [];
  });
  const unchecked = result?.report.unchecked;
  return <Section title={stale ? "Previous model result" : "Model result"}>
    <div className="check-outcome">
      <Status value={modelStatus(check)}/>
      {stale && <span>Previously <code>{stale.status}</code></span>}
      <span>{result?.detail ?? (freshness === "unrun" ? "No run recorded." : "No usable result.")}</span>
    </div>
    {reasoning && <div className="check-outcome check-reviews">
      <span>Reasoning <Status value={reasoning}/></span>
      {check.applicability.implementation ? <span>Implementation <Status value={check.applicability.implementation.status}/></span>
        : <span className="warn">{reviewStatus(check,"implementation")}</span>}
      {check.support?.some(s => s.relation === "assumed") && <span className="warn">Assumed link</span>}
    </div>}
    {stats.length > 0 && <div className="check-metrics">
      {stats.map(({label, value}) => <span key={label}>{label}<b>{value.toLocaleString("en-US")}</b></span>)}
    </div>}
    {result && <div className="check-meta">Spock {result.engine} · <time dateTime={result.checkedAt}>{date(result.checkedAt)}</time></div>}
    {Array.isArray(unchecked) && unchecked.length > 0 && <Notice>Unchecked <code>{JSON.stringify(unchecked)}</code></Notice>}
  </Section>;
}

function Evidence({result, trace}: {result: Result; trace?: string}) {
  const {coverage, outcome} = result.report;
  const terms = (list: unknown) => Array.isArray(list) && list.length ? <code>{list.join(", ")}</code> : "None";
  return <>
    {fields(coverage) && <Section title="Trace coverage">
      <Facts rows={[
        ["Observed fields", terms(coverage.observed_fields)], ["Missing fields", terms(coverage.missing_fields)],
        ["Actions", terms(coverage.actions)], ["Missing actions", terms(coverage.missing_actions)],
      ]}/>
      {trace && <FileLink path={trace}>Inspect trace input</FileLink>}
    </Section>}
    <PathView paths={modelPaths(result)}/>
    {fields(outcome) && outcome.kind === "diverges" && <Section title={"Divergence at line " + outcome.line}>
      <NativeJSON value={outcome.misses}/>
    </Section>}
    <Fold title="Native Spock report">
      {result.integerPaths && <><p>These integers retain their exact decimal digits as strings.</p>
        <NativeJSON value={result.integerPaths}/></>}
      <NativeJSON value={result.report}/>
    </Fold>
    <Fold title="Run inputs"><Facts rows={[
      ["Digest", <code>{result.digest}</code>],
      ...Object.entries(result.inputs).map(([key, value]): [string, ReactNode] => [key, <code>{value}</code>]),
    ]}/></Fold>
  </>;
}

function StartEvidence({check}: Props) {
  const {start, mapping, startTrace, result} = check;
  const current = check.freshness === "current";
  const native = currentModel(check);
  const replay = current && start?.compatibility && result?.startReplay;
  return <Section title="Initialization">
    {!!start?.issues.length && <Notice><Items list={start.issues}/></Notice>}
    <Facts rows={[
      ["Inputs", inputLabel(check)],
      ["Mapping", mapping && <FileLink path={mapping}/>],
      ["Expected initializer", start?.expectedInit && <code>{start.expectedInit}</code>],
      ["Saved initializer", native ? <code>{native.init}</code> : "Unavailable for current inputs"],
      ["Start trace", startTrace && <FileLink path={startTrace}/>],
      ["Start replay", startTrace && (current && start?.compatibility ? <Status value={start.compatibility}/> : "No current result")],
      ["Unbound constants", current && !!start?.defaults.length && <code>{start.defaults.join(", ")}</code>],
      ["Assumptions", !!start?.assumptions.length && <Items list={start.assumptions}/>],
      ["Unknowns", !!start?.unknowns.length && <Items list={start.unknowns}/>],
    ]}/>
    {replay && <Fold title="Start replay report" open={start.compatibility !== "matches"}>
      <p>{replay.detail}</p>
      {replay.integerPaths && <><p>These integers retain their exact decimal digits as strings.</p>
        <NativeJSON value={replay.integerPaths}/></>}
      <NativeJSON value={replay.report}/>
    </Fold>}
  </Section>;
}

export function Snapshot({check}: Props) {
  const {snapshot, observation, deploymentOwners} = check;
  if (!snapshot) return null;
  const owners = deploymentOwners?.map(owner =>
    <div key={owner.dossier + "/" + owner.id}><Link href={"#/dossiers/" + owner.dossier}>
      {owner.id} · {owner.revision ?? "unavailable"} · {owner.manifest}
    </Link></div>);
  if (!observation) return <>
    <Notice>Snapshot unavailable. <FileLink path={snapshot}/>{owners}</Notice>
    <StartEvidence check={check}/>
  </>;
  const {block} = observation;
  const peers = Object.entries(block?.peers ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const bindings = Object.entries(check.bind ?? {});
  return <>
    <StartEvidence check={check}/>
    <Section title={observation.kind === "recorded" ? "Recorded snapshot" : "Illustrative snapshot"}>
      {check.freshness === "stale" && <Notice>This is the current snapshot. The previous run may have used different inputs.</Notice>}
      <Facts rows={[
        ["Deployment", observation.deployment], ["As of", date(observation.asOf)],
        ["Block", block && block.network + " · " + block.number.toLocaleString("en-US")],
        ["Hash", block && <code>{block.hash}</code>], ["Address", block && <code>{block.address}</code>],
        ["Peer deployments", peers.length > 0 && peers.map(([id, address]) => <div key={id}><code>{id} · {address}</code></div>)],
        ["Deployment owners", owners?.length ? owners : null], ["Source", observation.source], ["File", <FileLink path={snapshot}/>],
      ]}/>
      <table className="check-values" aria-label="Snapshot values">
        <thead><tr><th>Field</th><th>Value</th>{bindings.length > 0 && <th>Model constant</th>}</tr></thead>
        <tbody>{Object.entries(observation.values).map(([key, value]) =>
          <tr key={key}><th scope="row">{key}</th><td>{JSON.stringify(value)}</td>
            {bindings.length > 0 && <td>{bindings.filter(([, field]) => field === key).map(([name]) => name).join(", ")}</td>}
          </tr>)}</tbody>
      </table>
    </Section>
  </>;
}

export function CheckDetail({check, assumptions, limitations}: Props & {assumptions?: string[]; limitations?: string[]}) {
  return <>
    {changed(check) && <NextAction check={check}/>}
    {check.boundary && <p className="lead">{check.boundary}</p>}
    {check.snapshot && check.freshness !== "stale" && <div className="check-checkpoint"><Database size={14}/><div>
      <strong><a href={checkPath(check) + "?view=snapshot"}>{checkpoint(check)}</a></strong>
      <div className="check-outcome">
        <span>{provenanceOnly(check) ? "Provenance only" : check.mode === "trace" ? "Trace reconstruction" : "Hypothetical actions"}</span>
        {check.freshness === "current" && check.start?.compatibility &&
          <span>Start trace <Status value={check.start.compatibility}/></span>}
        {check.applicability.operation && <span>Operation <Status value={check.applicability.operation.status}/></span>}
      </div>
    </div></div>}
    {!!check.start?.issues.length && !changed(check) && <Notice><Items list={check.start.issues}/></Notice>}
    <Run check={check}/>
    {check.result && <Evidence key={check.address + check.result.checkedAt} result={check.result}
      trace={check.freshness === "current" ? check.trace : undefined}/>}
    <ListSection title="Assumptions" list={[...assumptions ?? [], ...check.assumptions ?? [], ...check.start?.assumptions ?? []]}/>
    <ListSection title="Unknowns" list={check.start?.unknowns}/>
    <ListSection title="Limits" list={limitations}/>
  </>;
}

function Review({check, layer, sources}: Props & {layer: Layer; sources?: string[]}) {
  const review = assessment(check, layer);
  const files = supportingFiles(check, layer);
  if (!review && !sources?.length && !files?.length) return null;
  return <Section title={reviewNames[layer]}>
    {review && <>
      <div className="check-assessment"><Status value={review.status}/>
        {review.assessedAt && <time dateTime={review.assessedAt}>{date(review.assessedAt)}</time>}
      </div>
      {review.basis && <p className="check-basis"><strong>{review.basisLabel}</strong>{review.basis}</p>}
    </>}
    {sources && sources.length > 0 && <div className="check-files"><strong>Sources</strong><Files paths={sources}/></div>}
    {files && files.length > 0 && <div className="check-files"><strong>Evidence</strong><Files paths={files}/></div>}
  </Section>;
}

export function CheckContext({check, sources}: Props & {sources?: string[]}) {
  const {status, implementation, operation, reasoning} = check.applicability;
  return <>
    {!implementation && !operation && !reasoning && <Section title="Applicability">
      <Status value={status}/>
    </Section>}
    <Review check={check} layer="implementation" sources={sources}/>
    <Review check={check} layer="operation"/>
    <Review check={check} layer="reasoning"/>
    <Section title="Current inputs">
      <Facts rows={[
        ["Inputs", inputLabel(check)], ["Intent", check.intent], ["Mode", <code>spock {check.mode ?? "check"}</code>],
        ["Model", <code>{check.model}</code>], ["Spec", <FileLink path={check.spec}/>],
        ["Extension", check.extension && <FileLink path={check.extension}/>],
        ["Trace", check.trace && <FileLink path={check.trace}/>], ["State limit", check.maxStates],
        ["Mapping", check.mapping && <FileLink path={check.mapping}/>],
        ["Start trace", check.startTrace && <FileLink path={check.startTrace}/>],
        ["Snapshot", check.snapshot && <><a href={checkPath(check)+"?view=snapshot"}>View snapshot</a><FileLink path={check.snapshot}/></>],
      ]}/>
    </Section>
  </>;
}
