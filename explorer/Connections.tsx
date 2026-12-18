import { useMemo, useState } from "react";
import { Button } from "react-aria-components";
import { ArrowDown, ArrowUpRight, FileText, Network } from "lucide-react";
import { modelPath } from "../src/structure.ts";
import { propositionPath, rulePath, citedRule, ruleStatus } from "../src/propositions.ts";
import type { Relation } from "../src/records.ts";
import { connections, pageSize, useRequest } from "./api.ts";
import { addressOf, hitPath, modelStatus, recordNoun, type Page } from "./reader.ts";
import { Status, useReader } from "./ui.tsx";
import { disposition, stateOf, subjectSelection } from "./reading.ts";
import { viewUrl } from "./views.ts";

const verbs: Record<string, [string,string]> = {
  mathematics:["Mathematical context","Modeled operations"],
  models:["Executable model","Part of"], defines:["Operations","Defined on"],
  environment:["Environment","Checks"], calls:["Static calls","Called by"],
  "compiled-with":["Compiled definitions","Selected by"], step:["Modeled operations","Explained in"],
  verification: ["Implementation verification","Verification for"], requires: ["Prerequisite","Required by"],
  illustrates: ["Illustrated by","Illustrates"], assumes: ["Assumes","Premise for"],
  supports: ["Supported by","Supports"], challenges: ["Challenged by","Challenges"],
  contains: ["Contains","Part of"], baseline: ["Baseline","Baseline for"], uses: ["Uses","Used by"],
  guidance: ["Guidance","Cited by"], input: ["Input","Input to"], source: ["Source","Source for"],
  support: ["Supporting evidence","Used by"], output: ["Output","Output of"],
  deployment: ["Deployment","Deployment for"],
  describes: ["Relationships","Owned by"], proposition: ["Proposition","Related mechanism"],
  cites: ["Evidence","Cited by"],
};

function Neighbor({row, center, page}: {row: Relation; center: string; page: Page}) {
  const {book,params} = useReader();
  const forward = row.from === center;
  const id = forward ? row.to : row.from;
  const file = id.startsWith("file:");
  const model = modelPath(id);
  if (model) {
    const owner = book.pages.get("#/dossiers/" + model.owner);
    if (owner?.kind === "dossier") {
      const selected = subjectSelection(owner,new URLSearchParams(hitPath({address:id}).split("?")[1]));
      if (selected) return <li>
        <div className="edge-record">
          <a href={hitPath({address:id})}>{selected.title}</a>
          <a href={viewUrl(owner,"connections",selected.query)} aria-label={"Connections for " + selected.title}><Network size={14}/></a>
        </div>
        <div className="edge-meta">{selected.kind === "operation" ? model.id + " · " + model.operation : selected.kind}</div>
      </li>;
    }
  }
  const rule = rulePath(id);
  if (rule) {
    const owner = book.pages.get("#/dossiers/" + rule.owner);
    const r = owner?.kind === "dossier" && citedRule(owner.dossier.certora,rule.run + "/" + rule.name);
    if (r) return <li><div className="edge-record">
        <a href={hitPath({address:id})}>{r.rule.title}</a>
        <a href={viewUrl(owner, "connections", {rule:rule.run + "/" + rule.name})} aria-label={"Connections for " + r.rule.title}><Network size={14}/></a>
      </div>
      <div className="edge-meta">Certora · {r.rule.name} <Status value={ruleStatus(r.run,r.rule)}/></div>
    </li>;
  }
  const passage = propositionPath(id);
  if (passage) {
    const owner = book.pages.get(hitPath({address:passage.behavior}));
    const p = owner?.kind === "behavior" && owner.behavior.propositions?.find(p => p.id === passage.id);
    if (p && owner?.kind === "behavior") {
      const state = stateOf(owner.dossier,owner.behavior,book.catalog.evidence ?? [],p);
      return <li>
        <div className="edge-record"><a href={hitPath({address:id})}>{p.statement}</a>
          <a href={viewUrl(owner,"connections",{proposition:p.id})} aria-label={"Connections for " + p.statement}><Network size={14}/></a>
        </div>
        <div className="edge-meta">{owner.title}{disposition(state) && <span className={"disposition " + state}>{disposition(state)}</span>}</div>
      </li>;
    }
  }
  const relationship = book.relationships.get(id);
  if (relationship) return <li>
    <a href={hitPath(relationship)}>{relationship.title}</a>
    <div className="edge-meta">{relationship.from} → {relationship.to} · {relationship.kind}</div>
  </li>;
  const item = file ? undefined : book.pages.get(hitPath({address:id}));
  const status = item?.kind === "check" ? modelStatus(item.check) :
    item?.kind === "evidence" ? item.fact.status : item?.kind === "guidance" ? item.entry.status : item?.kind === "investigation" && item.investigation.conclusionStale ? "withdrawn" : undefined;
  const target = file ? viewUrl(page, "connections", {...subjectSelection(page,params)?.query,file:id}) : item?.path;
  return <li>
    <div className="edge-record">
      {target ? <a href={target}>{file && <FileText size={13}/>} {item?.title ?? id.slice(5)}</a> : <code>{id}</code>}
      {item && <a href={viewUrl(item, "connections")} title="Follow connections"
        aria-label={"Connections for " + item.title}><Network size={14}/></a>}
    </div>
    {item && <div className="edge-meta">
      <code>{id}</code>{status && <Status value={status}/>}
      {book.attention.has(item.path) && status !== "withdrawn" && <span className="warn">Needs attention</span>}
    </div>}
  </li>;
}

export function Connections({page, center}: {page: Page; center: string}) {
  const {book,params} = useReader();
  const selected = subjectSelection(page,params);
  const [offset, set] = useState(0);
  const request = useMemo(() => connections(center, offset), [center, offset, book]);
  const {data, loading, error, refresh} = useRequest(request);
  const inbound = data?.rows.filter(r => r.to === center) ?? [];
  const outbound = data?.rows.filter(r => r.from === center) ?? [];
  const file = center.startsWith("file:");
  const list = (rows: Relation[]) => {
    const groups = new Map<string, Relation[]>();
    for (const row of rows) {
      const name = verbs[row.relation]?.[row.from === center ? 0 : 1] ?? row.relation;
      if (!groups.has(name)) groups.set(name,[]);
      groups.get(name)!.push(row);
    }
    return [...groups].map(([label,items]) => <div className="edge-group" key={label}>
      <div className="edge-label">{label}</div>
      <ul className="branches">{items.map(row => <Neighbor key={JSON.stringify(row)} row={row} center={center} page={page}/>)}</ul>
    </div>);
  };
  return <section className="connections" aria-busy={loading} aria-label="Direct connections">
    {file && <a className="return-record" href={viewUrl(page,"connections",selected?.query)}>Return to {selected?.title ?? addressOf(page)}</a>}
    <div className="focus-node">
      {file ? <FileText size={17}/> : <Network size={17}/>}
      <div><h2>{file ? "File" : selected ? <a href={hitPath({address:center})}>{selected.title}</a> : "Selected " + recordNoun(page.kind)}</h2><code>{file ? center.slice(5) : center}</code></div>
    </div>
    {loading && <p role="status">Reading connections…</p>}
    {error && <p role="alert">{error.message} <Button className="feed-more" onPress={refresh}>Retry</Button></p>}
    {data && <>
      {!data.rows.length && <p className="empty">No direct links.</p>}
      <div className="connection-columns">
        {outbound.length > 0 && <section><h3><ArrowDown size={13}/> Outgoing</h3>{list(outbound)}</section>}
        {inbound.length > 0 && <section><h3><ArrowUpRight size={13}/> Incoming</h3>{list(inbound)}</section>}
      </div>
      {(data.more || offset > 0) && <div className="connection-pager">
        <Button isDisabled={!offset} onPress={() => set(offset - pageSize)}>Previous</Button>
        <span>{offset+1}–{offset+data.rows.length}</span>
        <Button isDisabled={!data.more} onPress={() => set(offset + pageSize)}>Next</Button>
      </div>}
    </>}
  </section>;
}
