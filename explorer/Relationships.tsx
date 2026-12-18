import { useLayoutEffect, useRef } from "react";
import type { RelationshipView } from "../src/relationships.ts";
import { hitPath, type Page } from "./reader.ts";
import { CopyText, Section, Status, useReader } from "./ui.tsx";
import { viewUrl } from "./views.ts";

function Row({page, link, selected}: {page: Page; link: RelationshipView; selected?: boolean}) {
  const {book} = useReader();
  const ref = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    if (selected) ref.current?.scrollIntoView({block:"nearest"});
  }, [selected]);
  const c = link.proposition;
  const endpoint = (participant:string) =>
    <a href={viewUrl(page,"connections",{participant})}>{participant}</a>;
  const owner = book.pages.get(hitPath({address:link.behavior}));
  return <li className="domain-link" aria-current={selected ? "true" : undefined} ref={ref}>
    <div className="domain-direction">{endpoint(link.from)} <span>→</span> {endpoint(link.to)}
      <span className="domain-kind">{link.kind}</span>
      <CopyText label="Copy relationship address" text={link.address}/>
    </div>
    <a className="domain-title" href={hitPath(link)}>{link.title}</a>
    {link.when && <p>{link.when}</p>}
    {owner && page.path !== owner.path && <small>{owner.title} · {link.revision}</small>}
    {c && <div className="domain-proposition">
      <a href={hitPath(c)}>Spock check · {c.title}</a>
      <Status value={c.freshness === "current" ? c.status ?? "unrun" : c.freshness}/>
      {c.applicability !== "linked" && <Status value={c.applicability}/>}
      {c.checkpoint && <small>{c.checkpoint.kind} · {c.checkpoint.asOf}</small>}
    </div>}
  </li>;
}

export function Relationships({page, participant}: {page:Page; participant?:string}) {
  const {book, params} = useReader();
  const selected = params.get("relationship");
  const section = (title:string, rows:RelationshipView[]) => rows.length > 0 &&
    <Section title={title} count={rows.length}><ul className="domain-list">
      {rows.map(link => <Row key={link.address} page={page} link={link} selected={!participant && selected === link.id}/>)}
    </ul></Section>;
  if (participant) {
    const rows = [...book.relationships.values()];
    const from = rows.filter(r => r.from === participant);
    const to = rows.filter(r => r.to === participant);
    return <>
      <a href={page.path}>Return to {page.title}</a>
      <h2 className="domain-participant">{participant}</h2>
      {section("Outgoing",from)}{section("Incoming",to)}
      {!from.length && !to.length && <p>No relationships recorded for this participant.</p>}
    </>;
  }
  if (page.kind !== "behavior") return null;
  const rows = (page.behavior.relationships ?? []).map(r =>
    book.relationships.get(page.behavior.address + "/relationships/" + r.id)!);
  return <>
    {selected && !rows.some(r => r.id === selected) &&
      <p className="warn">This relationship is no longer in the behavior.</p>}
    {section("Relationships", rows)}
  </>;
}
