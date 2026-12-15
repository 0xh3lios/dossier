import { useMemo, useState } from "react";
import { Button } from "react-aria-components";
import { ArrowDown, ArrowUpRight, FileText, Network } from "lucide-react";
import type { Relation } from "../src/records.ts";
import { connections, pageSize, useRequest } from "./api.ts";
import { addressOf, hitPath, modelStatus, recordNoun, type Page } from "./reader.ts";
import { Status, useReader } from "./ui.tsx";
import { viewUrl } from "./views.ts";

const verbs: Record<string, [string,string]> = {
  contains: ["Contains","Part of"], baseline: ["Baseline","Baseline for"], uses: ["Uses","Used by"],
  guidance: ["Guidance","Cited by"], input: ["Input","Input to"], source: ["Source","Source for"],
  support: ["Supporting evidence","Used by"], output: ["Output","Output of"],
  deployment: ["Deployment","Deployment for"],
  describes: ["Relationships","Owned by"], proposition: ["Proposition","Related mechanism"],
  cites: ["Evidence","Cited by"],
};

function Neighbor({row, center, page}: {row: Relation; center: string; page: Page}) {
  const {book} = useReader();
  const forward = row.from === center;
  const id = forward ? row.to : row.from;
  const file = id.startsWith("file:");
  const relationship = book.relationships.get(id);
  if (relationship) return <li>
    <a href={hitPath(relationship)}>{relationship.title}</a>
    <div className="edge-meta">{relationship.from} → {relationship.to} · {relationship.kind}</div>
  </li>;
  const item = file ? undefined : book.pages.get(hitPath({address:id}));
  const status = item?.kind === "check" ? modelStatus(item.check) :
    item?.kind === "evidence" ? item.fact.status : item?.kind === "guidance" ? item.entry.status : item?.kind === "investigation" && item.investigation.conclusionStale ? "withdrawn" : undefined;
  const target = file ? viewUrl(page, "connections", {file:id}) : item?.path;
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
  const {book} = useReader();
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
    {file && <a className="return-record" href={viewUrl(page,"connections")}>Return to {addressOf(page)}</a>}
    <div className="focus-node">
      {file ? <FileText size={17}/> : <Network size={17}/>}
      <div><h2>{file ? "File" : "Selected " + recordNoun(page.kind)}</h2><code>{file ? center.slice(5) : center}</code></div>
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
