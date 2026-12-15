import { useState } from "react";
import { Button } from "react-aria-components";
import { ArrowUpRight, BookOpen, CheckCheck, CircleDashed, FileText, GitCompareArrows, History, SquareCheck } from "lucide-react";
import type { CheckView } from "../src/types.ts";
import { inputLabel } from "./views.ts";
import { feed } from "./activity.ts";
import { addressOf, changed, checkPath, modelStatus, type Page } from "./reader.ts";
import { checkpoint, NextAction } from "./Check.tsx";
import { Choice, FilterField, Fold, Items, Status, useReader } from "./ui.tsx";

type Row = ReturnType<typeof feed>[number];

function Stamp({at}: {at: number}) {
  const iso = new Date(at).toISOString();
  return <time dateTime={iso} title={iso}>{iso.slice(0,10)} · {iso.slice(11,19)} UTC</time>;
}

function CheckSummary({check, attention, event}: {check: CheckView} & Pick<Row, "attention" | "event">) {
  const {book} = useReader();
  const {implementation, operation, reasoning} = check.applicability;
  const studies = book.uses([check]);
  const basis = event?.label === "Implementation assessed" ? implementation?.basis :
    event?.label === "Operation assessed" ? operation?.basis :
    event?.label === "Reasoning assessed" ? reasoning?.basis : undefined;
  return <>
    <div className="feed-facts">
      <span>Model {event?.previous && <span>{event.previous} →</span>}<Status value={modelStatus(check)}/></span>
      {implementation && <span>Implementation <Status value={implementation.status}/></span>}
      {operation && <span>Operation <Status value={operation.status}/></span>}
      {reasoning && <span>Reasoning <Status value={reasoning.status}/></span>}
      {!implementation && !operation && !reasoning && <span>Applicability <Status value={check.applicability.status}/></span>}
    </div>
    {check.freshness === "stale" && check.result && event?.previous !== check.result.status && <p>Previous result · <code>{check.result.status}</code></p>}
    {check.freshness === "current" && check.snapshot && <p>{checkpoint(check)}</p>}
    {attention ? <NextAction compact check={check}/> : <p>{basis ?? check.boundary ?? check.result?.detail}</p>}
    {studies.length > 0 && <div className="feed-related">Used in {studies.map(i =>
      <a key={i.id} href={"#/investigations/" + i.id}>{i.title}</a>)}</div>}
  </>;
}

function Details({page, attention, event}: Row) {
  switch (page.kind) {
    case "check": return <CheckSummary check={page.check} attention={attention} event={event}/>;
    case "investigation": {
      const study = page.investigation;
      const affected = [...study.references, ...study.checks].filter(changed);
      return <>
        <p>{study.objective}</p>
        {attention && <p className="warn">{study.conclusionStale ? "Finding withdrawn. " : ""}
          Review the comparison and its evidence.</p>}
        <Items list={study.groupIssues}/>
        {affected.length > 0 && <div className="feed-related">Affected checks {affected.map(c =>
          <a key={c.address} href={checkPath(c)}>{c.address}</a>)}</div>}
      </>;
    }
    case "guidance": {
      const g = page.entry;
      return <>
        <div className="feed-facts"><Status value={g.status}/><span>{g.owner || "Unassigned"}</span>
          <span>{g.usedBy.length} direct {g.usedBy.length === 1 ? "reference" : "references"}</span></div>
        <p>{g.summary}</p>
        {attention && <><Items list={g.changed}/><p className="warn">Review the entry and its sources.</p></>}
      </>;
    }
    case "evidence": return <><Status value={page.fact.status}/><p>{page.fact.statement}</p><Items list={page.fact.changed}/></>;
    case "behavior": return <p>{page.behavior.description}</p>;
    case "section": return <p>{page.dossier.title} · {page.section.behaviors.length} behaviors</p>;
    case "dossier": return <p>{page.dossier.summary}</p>;
    default: return null;
  }
}

function reason(page: Page) {
  if (page.kind === "investigation") return page.investigation.conclusionStale ? "Finding withdrawn" : "Comparison affected";
  if (page.kind === "evidence") return "Evidence needs review";
  if (page.kind === "guidance") return "Guidance needs review";
  if (page.kind === "check") {
    const c = page.check;
    if (c.freshness === "stale") return "Stale check";
    if (c.freshness === "unrun") return "Run needed";
    if (c.applicability.status === "review") return "Evidence needs review";
    if (c.result?.status === "error" || c.result?.status === "inconclusive") return "Unresolved check";
    return "Assessment needed";
  }
  return "Review needed";
}

function Card({row}: {row: Row}) {
  const {recent} = useReader();
  const {page, event, attention} = row;
  const Icon = page.kind === "check" ? SquareCheck : page.kind === "investigation" ? GitCompareArrows
    : page.kind === "guidance" ? BookOpen : FileText;
  const type = page.kind === "check" ? "Check · " + inputLabel(page.check) : page.kind;
  return <li className={"feed-card" + (attention ? " pending" : "")}>
    <div className="feed-header">
      <strong><Icon size={14}/>{recent && event ? event.label : reason(page)}</strong>
      {event && <span>{event.detected ? "Detected " : recent ? "" : event.label + " "}<Stamp at={event.at}/></span>}
    </div>
    <div className="feed-address">
      {type.charAt(0).toUpperCase() + type.slice(1)}
      {recent && attention && reason(page) !== event?.label && <strong className="warn"> · {reason(page)}</strong>}
      <code>{addressOf(page)}</code>
    </div>
    <h2><a href={page.path}>{page.title}<ArrowUpRight size={14}/></a></h2>
    <Details {...row}/>
    <a className="card-links" href={page.path + "?view=connections"}>Connections <ArrowUpRight size={12}/></a>
  </li>;
}

export function Changes() {
  const {book, activity, recent} = useReader();
  const [allDates, setAll] = useState(false);
  const [limit, show] = useState(20);
  const [kind, filter] = useState("");
  const [text, query] = useState("");
  const entries = feed(book, activity, recent, allDates);
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = entries.filter(({page, event}) => {
    if (kind && page.kind !== kind) return false;
    if (!words.length) return true;
    const line = [page.title, addressOf(page), page.manifest, event?.label].join(" ").toLowerCase();
    return words.every(word => line.includes(word));
  });
  const kinds = [...new Set(entries.map(r => r.page.kind))].sort();
  const older = recent && [...activity.records.values()].some(r => r.event && r.event.at < activity.cutoff);
  return <div className="changes">
    <div className="feed-tools">
      <Choice label="Changes feed" value={recent ? "Recent changes" : "Needs attention"}
        onChange={key => {
          show(20);
          setAll(false);
          filter("");
          query("");
          location.hash = key === "Recent changes" ? "#/changes/recent" : "#/changes";
        }}
        options={[["Needs attention", <>Needs attention<span>{book.alerts}</span></>],
          ["Recent changes", "Recent changes"]]}/>
      {older && <Button className="feed-more" onPress={() => { setAll(!allDates); filter(""); show(20); }}>
        {allDates ? "Last 30 days" : "Include older records"}
      </Button>}
      {!!entries.length && <FilterField label="Filter changes" value={text} change={value => {query(value); show(20);}}/>}
      {(kinds.length > 1 || kind) && <select className="feed-kind" aria-label="Filter changes by record type" value={kind}
        onChange={e => {filter(e.target.value); show(20);}}>
        <option value="">All records ({entries.length})</option>
        {kinds.map(k => <option key={k} value={k}>
          {k.charAt(0).toUpperCase() + k.slice(1) + (k === "guidance" || k === "evidence" ? "" : "s")} ({entries.filter(row => row.page.kind === k).length})
        </option>)}
      </select>}
    </div>
    {!rows.length && entries.length ? <div className="feed-empty" role="status">
      No matching records. <Button className="feed-more" onPress={() => {filter(""); query("");}}>Reset filters</Button>
    </div> : rows.length ? <>
      <ol className="feed">{rows.slice(0,limit).map(row => <Card key={row.page.path} row={row}/>)}</ol>
      {limit < rows.length && <Button className="feed-more" onPress={() => show(limit + 20)}>
        Show more · {rows.length - limit} remaining
      </Button>}
    </> : <div className="feed-empty" role="status">
      {recent ? <History size={22}/> : <CheckCheck size={22}/>}
      <h2>{recent ? "No recent activity" : "No changes requiring review"}</h2>
    </div>}
    <CoverageGaps/>
    <div className="feed-read">
      {recent && (allDates ? "All dates · " : "Last 30 days · ")}Catalog read <Stamp at={activity.readAt}/>
    </div>
  </div>;
}

function CoverageGaps() {
  const {book} = useReader();
  const gaps = [...book.pages.values()].filter(p =>
    (p.kind === "behavior" || p.kind === "section" || p.kind === "dossier") && !p.children.length ||
    p.kind === "investigation" && !p.investigation.references.length && !p.children.length);
  if (!gaps.length) return null;
  return <div className="feed-notes">
    <Fold title={"Coverage gaps · " + gaps.length}>
      {gaps.map(p => <a className="gap-link" href={p.path} key={p.path}>
        <CircleDashed size={12}/><span>{p.title}<code>{addressOf(p)}</code></span>
      </a>)}
    </Fold>
  </div>;
}
