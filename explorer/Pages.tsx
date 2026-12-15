import { useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, FileText, Folder, GitCommitHorizontal, Layers, Network, Waypoints } from "lucide-react";
import { Button } from "react-aria-components";
import type { BehaviorView, CheckView, CoverageGoal, DossierView, GuidanceView, ModuleView } from "../src/types.ts";
import { Conditions } from "./Conditions.tsx";
import { Relationships } from "./Relationships.tsx";
import { Connections } from "./Connections.tsx";
import { Model } from "./Model.tsx";
import { alternative, inputBasis, inputLabel, linkedConditions, provenanceOnly, matchingGroups, views, viewUrl } from "./views.ts";
import { CheckDetail, CheckContext, Snapshot, checkpoint } from "./Check.tsx";
import { Changes } from "./Changes.tsx";
import { guidanceEntries } from "./navigation.ts";
import { Investigation } from "./Investigation.tsx";
import { SupportLinks } from "./Support.tsx";
import { addressOf, changed, checkPath, hitPath, modelStatus, recordLabel, recordNoun, type Page } from "./reader.ts";
import { Choice, CopyText, Facts, FileLink, Files, Fold, Items, ListSection, Section, Status, useReader } from "./ui.tsx";

function LinkRow({path, title, children}: {path: string; title: string; children?: ReactNode}) {
  return <a href={path} className="link-row"><span>{title}{children}</span><ChevronRight size={14}/></a>;
}

function Studies({checks}: {checks: CheckView[]}) {
  const {book} = useReader();
  const studies = book.uses(checks);
  return studies.length ? <Section title="Investigations" count={studies.length}>
    {studies.map(i => <LinkRow key={i.id} path={"#/investigations/" + i.id} title={i.title}>
      {i.conclusionStale && <Status value="withdrawn"/>}
    </LinkRow>)}
  </Section> : null;
}

function CheckRow({check}: {check: CheckView}) {
  const op = check.applicability.operation;
  return <a href={checkPath(check)} className="check-row">
    <div><Status value={modelStatus(check)}/><span>{inputLabel(check)} · {check.intent ?? check.mode ?? "check"}</span>
      <span className="applicability">Applicability <Status value={check.applicability.status}/></span>
    </div>
    <strong>{check.title}</strong>
    {check.snapshot && <small>{checkpoint(check)}</small>}
    {op?.status === "linked" && op.basis && <p>Operational basis · {op.basis}</p>}
  </a>;
}

function GuidanceLinks({ids}: {ids: string[]}) {
  const {book} = useReader();
  return ids.length ? <Section title="Guidance">{ids.map(id => {
    const page = book.pages.get("#/guidance/" + id);
    return page?.kind === "guidance" ? <LinkRow key={id} path={page.path} title={page.title}>
      <Status value={page.entry.status}/></LinkRow> : <p key={id} className="warn">Missing record · {id}</p>;
  })}</Section> : null;
}

function Actor({name}: {name: string}) {
  const {find, book} = useReader();
  const dossier = book.pages.get("#/dossiers/" + name);
  return dossier ? <a href={dossier.path}>{dossier.title}</a> :
    <Button className="actor" onPress={() => find(name)}>{name}<ArrowUpRight size={12}/></Button>;
}

function ResultCell({checks, snapshot = false}: {checks: CheckView[]; snapshot?: boolean}) {
  const matching = checks.filter(c => Boolean(c.snapshot) === snapshot);
  return <td>{matching.length ? matching.map(c => {
    const label = [inputLabel(c), recordLabel({type:"Check", record:c}), c.title].join(" · ");
    const review = c.applicability.status === "review" || c.applicability.status === "unassessed";
    return <a key={c.address} href={checkPath(c)} title={label} aria-label={label}>
      <Status value={modelStatus(c)}/>
      {snapshot && <small>{inputBasis(c)}{provenanceOnly(c) && " · provenance only"}</small>}
      {review && <small className="warn">{c.applicability.status === "review" ? "Needs review" : "Unassessed"}</small>}
    </a>;
  }) : <span className="dash" aria-label="No proposition">—</span>}</td>;
}

function Goal({goal}: {goal: CoverageGoal}) {
  const work = <Items list={goal.remaining}/>;
  return <section aria-label="Coverage goal" className="coverage-goal">
    <h2>Coverage goal</h2>
    <p>{goal.target}</p>
    {goal.remaining.length > 2 ? <Fold title={"Still open · " + goal.remaining.length}>{work}</Fold> :
      goal.remaining.length ? <><h3>Still open</h3>{work}</> : <small>No remaining work listed.</small>}
  </section>;
}

function Inventory({page}: {page: Extract<Page,{kind:"dossier" | "section"}>}) {
  const single = page.kind === "section";
  const sections = single ? [page.section] : page.dossier.modules;
  const goal = single ? page.section.coverageGoal : page.dossier.coverageGoal;
  return <>
    {goal && <Goal goal={goal}/>}
    <Behaviors sections={sections} single={single} dossier={page.dossier.id}/>
  </>;
}

function Behaviors({sections, single, dossier}: {sections: ModuleView[]; single: boolean; dossier: string}) {
  const {book} = useReader();
  const [filter, select] = useState("All");
  const all = sections.flatMap(m => m.behaviors);
  const planned = !single && sections.some(m => !m.behaviors.length && m.coverageGoal);
  if (!all.length && !planned) return <p className="empty">No behaviors documented yet.</p>;
  const filters: Record<string, (b: BehaviorView) => boolean> = {
    All: () => true, Unchecked: b => !b.checks.length, "With limits": b => Boolean(b.limitations?.length), Changed: book.affected,
  };
  const options = Object.keys(filters).filter(name => name !== "Changed" || all.some(book.affected));
  return <section className="inventory">
    <div className="inventory-head">
      <span className="coverage-note">{all.filter(b=>b.checks.length).length} of {all.length} behaviors with propositions</span>
      <Choice label="Filter behaviors" value={filter} onChange={select} options={options.map(name =>
        [name, <>{name}<span>{all.filter(filters[name]).length}</span></>])}/>
    </div>
    {!all.some(filters[filter]) && !(planned && filter === "All") ? <p className="empty">No behaviors match this filter.</p> :
    <table aria-label="Behavior propositions by input">
      <thead><tr><th>Behavior</th><th>Model inputs</th><th>Snapshot inputs</th></tr></thead>
      {sections.map(m => {
        const rows = m.behaviors.filter(filters[filter]);
        if (!rows.length && !(filter === "All" && !m.behaviors.length && m.coverageGoal)) return null;
        return <tbody key={m.id}>
          {!single && <tr className="group"><th colSpan={3} scope="rowgroup">
            <a href={"#/dossiers/" + dossier + "/" + m.id}>
              <Layers size={13}/>{m.title}<ChevronRight size={12}/>
              {m.coverageGoal && <small>Coverage goal{m.coverageGoal.remaining.length > 0 && " · " + m.coverageGoal.remaining.length + " open"}</small>}
            </a>
          </th></tr>}
          {!rows.length && <tr><td colSpan={3}>No behaviors documented yet.</td></tr>}
          {rows.map(b => <tr key={b.address}>
            <th scope="row"><a href={"#/dossiers/" + b.address}>{b.title}</a>
              {b.checks.filter(c => ["violated", "diverges"].includes(modelStatus(c))).map(c =>
                <a key={c.address} className="refutation" href={checkPath(c)}>
                  {modelStatus(c) === "violated" ? "Violated" : "Diverges"} · {c.title}
                </a>)}
              {filter === "With limits" && <Items list={b.limitations}/>}
              {book.pending(book.pages.get("#/dossiers/" + b.address)) && <small className="warn">Review guidance</small>}
            </th>
            {!b.checks.length ? <td colSpan={2}><Status value="unchecked"/></td> :
              <><ResultCell checks={b.checks}/><ResultCell checks={b.checks} snapshot/></>}
          </tr>)}
        </tbody>;
      })}
    </table>}
  </section>;
}

function DossierContext({page}: {page: Extract<Page,{kind:"dossier"}>}) {
  const {dossier: d, participation: related} = page;
  const actors = Object.entries(d.actors ?? {});
  const state = Object.entries(d.state ?? {});
  return <>
    {related.length > 0 && <Section title="Participation in other dossiers">
      {related.map(b => <LinkRow key={b.address} title={b.title} path={"#/dossiers/" + b.address}/>)}
    </Section>}
    {actors.length > 0 && <Section title="Actors" count={actors.length}>
      <dl className="facts">{actors.map(([name, role]) =>
        <div key={name}><dt><Actor name={name}/></dt><dd>{role}</dd></div>)}</dl>
    </Section>}
    {state.length > 0 && <Section title="State" count={state.length}><Facts rows={state}/></Section>}
    <ListSection title="Relationships" list={d.relationships}/>
  </>;
}

function Behavior({page}: {page: Extract<Page,{kind:"behavior"}>}) {
  const b = page.behavior;
  const conditions = linkedConditions(page.dossier, b.address);
  const parent = page.parent?.parent;
  return <>
    {b.checks.some(changed) && <p className="notice">Evidence changed. <a href="#/changes">Review affected checks</a></p>}
    <p className="lead">{b.description}</p>
    <Facts rows={[["Refusal", b.refusal], ["Unchanged", !!b.unchanged?.length && <Items list={b.unchanged}/>],
      ["Assumptions", !!b.assumptions?.length && <Items list={b.assumptions}/>]]}/>
    {conditions.length > 0 && parent && <div className="condition-links">
      <Waypoints size={14}/><span>Conditions</span>
      {conditions.map(c => <a key={c.id} href={viewUrl(parent,"conditions",{condition:c.id})}>{c.title}</a>)}
    </div>}
    <Relationships page={page}/>
    <ListSection title="Operational implications" list={b.implications}/>
    <ListSection title="Limits" list={b.limitations}/>
    {!b.checks.length && <Status value="Unchecked"/>}
    {b.checks.length > 0 && <Section title="Propositions" count={b.checks.length}>
      {b.checks.map(c => <CheckRow key={c.address} check={c}/>)}
    </Section>}
    <Studies checks={b.checks}/>
  </>;
}

function Guidance({entry: g}: {entry: GuidanceView}) {
  const {book} = useReader();
  return <>
    {g.status !== "ready" && <div className="notice">Review the entry and its sources.
      {g.changed.map(key => key.startsWith("source:") && g.sources.includes(key.slice(7))
        ? <FileLink path={key.slice(7)} key={key}/> : <p key={key}>{key}</p>)}</div>}
    <p className="lead">{g.summary}</p>
    <ListSection title="Application" list={g.guidance}/>
    <ListSection title="Limits" list={g.limitations}/>
    <Section title="Records citing this guidance" count={g.usedBy.length}>
      {g.usedBy.length === 0 && <p>No direct references.</p>}
      {g.usedBy.map(address => {
        const path = (address.startsWith("investigations/") ? "#/" : "#/dossiers/") + address;
        const page = book.pages.get(path);
        return page ? <LinkRow key={path} path={path} title={page.title}><code>{address}</code>
          {page.kind === "check" && <Status value={modelStatus(page.check)}/>}</LinkRow> : <code key={path}>{address}</code>;
      })}
    </Section>
  </>;
}

function Library({page}: {page: Page}) {
  const entries = guidanceEntries(page);
  return <div className="library">
    {entries.map((p, index) => {
      const path: Page[] = [];
      if (entries[index-1]?.parent !== p.parent) {
        for (let dir = p.parent; dir && dir.path !== page.path; dir = dir.parent) path.unshift(dir);
      }
      const g = p.entry;
      return <div key={p.path}>
        {path.length > 0 && <h2 className="library-folder"><Folder size={14}/>
          {path.map(folder => <a key={folder.path} href={folder.path}>{folder.title}<ChevronRight size={12}/></a>)}
        </h2>}
        <a className="library-entry" href={p.path}>
          <div className="eyebrow">{g.kind}<Status value={g.status}/></div>
          <h3>{g.title}<ChevronRight size={14}/></h3>
          {g.summary && <p>{g.summary}</p>}
          <small>{g.owner || "Unassigned"} · {g.usedBy.length} direct {g.usedBy.length === 1 ? "reference" : "references"}</small>
        </a>
      </div>;
    })}
  </div>;
}

function SupportingEvidence({page}: {page: Page}) {
  const links = page.kind === "check" ? page.check.support : page.kind === "behavior" ? page.behavior.support :
    page.kind === "investigation" ? page.investigation.support : undefined;
  return links?.length ? <Section title="Supporting evidence" count={links.length}>
    <SupportLinks links={links}/>
  </Section> : null;
}

function Evidence({page}: {page: Extract<Page, {kind:"evidence"}>}) {
  const {book} = useReader();
  const f = page.fact;
  const proof = f.receipt?.proof;
  return <>
    <p className="lead">{f.statement}</p>
    <Items list={f.changed}/>
    <ListSection title="Assumptions" list={f.assumptions}/>
    {f.kind === "theorem" ? <Section title="Lean declaration">
      <code>{f.declaration}</code>
      <Files paths={[f.project + "/" + f.module.replaceAll(".", "/") + ".lean"]}/>
      {proof && <>
        {f.status !== "proved" && <p className="warn">Unconfirmed for the current inputs · {proof.module} · {proof.declaration}</p>}
        <pre className="native-type">{proof.type}</pre>
        <Facts rows={[["Toolchain",proof.toolchain],["Axioms",proof.axioms.join(", ") || "None"]]}/>
      </>}
    </Section> : <Section title="Host exercise"><p>{f.method}</p><Files paths={[f.output]}/></Section>}
    {f.receipt && <Section title={f.status === "stale" ? "Previous receipt" : "Receipt"}><p>{f.receipt.basis}</p></Section>}
    <ListSection title="Limits" list={f.limits}/>
    {!!f.usedBy.length && <Section title="Used by" count={f.usedBy.length}>
      {f.usedBy.map(address => {
        const p = book.pages.get(hitPath({address}));
        return p && <LinkRow key={address} path={p.path} title={p.title}>
          {p.kind === "check" && <small>Reasoning <Status value={p.check.applicability.reasoning?.status ?? "unassessed"}/></small>}
          {p.kind === "investigation" && p.investigation.conclusionStale && <Status value="withdrawn"/>}
        </LinkRow>;
      })}
    </Section>}
  </>;
}

function Contents({page, view}: {page: Page; view: string}) {
  const {params} = useReader();
  if (view === "connections") {
    const participant = params.get("participant");
    if (participant) return <Relationships page={page} participant={participant}/>;
    const file = params.get("file");
    const center = file?.startsWith("file:") ? file : addressOf(page);
    return <Connections page={page} center={center} key={center}/>;
  }
  switch (page.kind) {
    case "evidence": return <Evidence page={page}/>;
    case "dossier":
      if (view === "evidence" || !view && !page.dossier.modules.length && page.children.length) {
        return <>{page.children.map(p => p.kind === "evidence" &&
          <LinkRow key={p.path} path={p.path} title={p.title}><Status value={p.fact.status}/></LinkRow>)}</>;
      }
      if (view === "conditions") return <Conditions page={page}/>;
      if (view === "context") return <DossierContext page={page}/>;
      return <Inventory page={page}/>;
    case "section": return <Inventory page={page}/>;
    case "behavior": return <Behavior page={page}/>;
    case "investigation": return <Investigation page={page} view={view}/>;
    case "guidance": return <Guidance entry={page.entry}/>;
    case "check":
      if (view === "model") return <Model check={page.check}/>;
      if (view === "snapshot") return <Snapshot check={page.check}/>;
      return <>
      <CheckDetail check={page.check} assumptions={page.owner.assumptions} limitations={page.owner.limitations}/>
      <Studies checks={[page.check]}/>
    </>;
    case "collection":
      if (page.collection === "Changes") return <Changes/>;
      if (!page.children.length) return <p className="empty">No records to display.</p>;
      if (page.collection === "Guidance") return <Library page={page}/>;
      return <>
      {page.children.map(p => <a className="entry" href={p.path} key={p.path}>
        {p.kind === "dossier" ? (
          p.folders.length > 0 && <div className="eyebrow">{p.folders.join(" / ")}</div>
        ) : <div className="eyebrow">{p.kind}
          {p.kind === "investigation" && p.investigation.conclusionStale && <Status value="withdrawn"/>}
        </div>}
        <h2>{p.title}<ChevronRight size={15}/></h2>
        <p>{p.kind === "dossier" ? p.dossier.summary : p.kind === "investigation" ? p.investigation.objective : ""}</p>
        {p.kind === "dossier" && <InventorySummary page={p}/>}
        {p.kind === "investigation" && <div className="entry-metrics">
          <span>{p.investigation.references.length} referenced</span><span>{p.investigation.checks.length} new {p.investigation.checks.length === 1 ? "proposition" : "propositions"}</span>
          {!p.investigation.conclusionStale && <span>{p.investigation.conclusion ? "Retained finding" : "Open"}</span>}
        </div>}
        <code>{p.manifest}</code>
      </a>)}
    </>;
  }
}

function InventorySummary({page}: {page: Extract<Page,{kind:"dossier"}>}) {
  const evidence = page.children.filter(s => s.kind === "evidence");
  const behaviors = page.children.flatMap(s => s.children);
  const covered = behaviors.filter(b => b.children.length).length;
  const checks = behaviors.flatMap(b => b.children);
  return <div className="entry-metrics">
    {!!behaviors.length && <span>{covered} of {behaviors.length} behaviors with propositions</span>}
    {!!checks.length && <span>{checks.filter(c => c.kind === "check" && !c.check.snapshot).length} with model inputs</span>}
    {!!checks.length && <span>{checks.filter(c => c.kind === "check" && c.check.snapshot).length} with snapshot inputs</span>}
    {!!evidence.length && <span>{evidence.length} evidence records</span>}
  </div>;
}

function Siblings({page}: {page: Page}) {
  const siblings = page.parent?.children.filter(p => p.kind === page.kind) ?? [];
  const index = siblings.findIndex(p => p.path === page.path);
  if (index < 0 || siblings.length < 2 || !["behavior","check","section"].includes(page.kind)) return null;
  const before = siblings[index-1], after = siblings[index+1];
  return <nav aria-label="Adjacent records" className="siblings">
    {before && <a href={before.path}>
      <small><ChevronLeft size={12}/> Previous {recordNoun(page.kind)} {before.kind === "check" && <Status value={modelStatus(before.check)}/>}</small>
      {before.title}
    </a>}
    {after && <a className="sibling-next" href={after.path}>
      <small>Next {recordNoun(page.kind)} {after.kind === "check" && <Status value={modelStatus(after.check)}/>} <ChevronRight size={12}/></small>
      {after.title}
    </a>}
  </nav>;
}

export function Article({page}: {page: Page}) {
  const {book, params} = useReader();
  const tabs = views(page);
  const view = tabs.find(tab => tab[0] === params.get("view"))?.[0] ?? "";
  return <>
    {page.kind !== "collection" && page.kind !== "dossier" && <div className="eyebrow">
      {page.kind === "guidance" ? page.entry.kind + " guidance"
        : page.kind === "check" ? "Proposition · " + inputLabel(page.check)
        : page.kind === "evidence" ? (page.fact.kind === "theorem" ? "Lean theorem" : page.fact.kind) : page.kind}
      {page.kind === "check" && <Status value={modelStatus(page.check)}/>}
      {page.kind === "evidence" && <Status value={page.fact.status}/>}
      {page.kind === "guidance" && <Status value={page.entry.status}/>}
    </div>}
    <h1>{page.title}</h1>
    {book.pending(page) && <p className="notice">This record depends on guidance awaiting review. <a href="#/changes">See changes</a></p>}
    {page.kind === "dossier" && <p className="lead">{page.dossier.summary}</p>}
    {page.kind === "investigation" && <p className="lead">{page.investigation.objective}</p>}
    {tabs.length > 0 && <nav className="record-views" aria-label="Record views">
      {tabs.map(([key, label, count]) => <a key={key} href={viewUrl(page,key)}
        aria-current={view === key ? "page" : undefined}>
        {key === "connections" && <Network size={13}/>}{label}{count != null && <span>{count}</span>}
      </a>)}
    </nav>}
    <Contents page={page} view={view}/>
    {!view && <SupportingEvidence page={page}/>}
    {!view && <Siblings page={page}/>}
  </>;
}

function Deployment({d}: {d: DossierView}) {
  const ids = new Set([...Object.keys(d.deployments ?? {}), ...Object.keys(d.deploymentFiles ?? {}), ...Object.keys(d.deploymentIssues ?? {})]);
  return ids.size ? <Section title="Deployments" count={ids.size}>
    {[...ids].map(id => {
      const value = d.deployments?.[id];
      const path = d.deploymentFiles?.[id];
      return <div className="deployment" key={id}>
        <strong>{value?.name ?? id}</strong>
        {value && <><div className="address"><code>{value.network} · {value.address.slice(0,8)}…{value.address.slice(-6)}</code>
          <CopyText text={value.address} label="Copy deployment address"/></div>
          <Fold title="Installation details"><p>{value.description}</p>
            <Facts rows={[["Address", <code>{value.address}</code>], ["Revision", <code>{value.revision}</code>]]}/>
          </Fold></>}
        {path && <FileLink path={path}/>}
        {d.deploymentIssues?.[id] && <p className="warn">{d.deploymentIssues[id]}</p>}
      </div>;
    })}
  </Section> : null;
}

function Scope({d}: {d: DossierView}) {
  return <Section title="Scope">{d.scope && <p>{d.scope}</p>}
    <div className="address"><GitCommitHorizontal size={15}/> Revision <code title={d.revision}>{d.revision.slice(0,12)}</code>
      <CopyText text={d.revision} label="Copy revision"/></div>
  </Section>;
}

function Context({page}: {page: Page}) {
  const {book} = useReader();
  switch (page.kind) {
    case "collection": {
      if (page.collection === "Guidance") {
        const items = guidanceEntries(page);
        return <Section title="Entries" count={items.length}>
          <Facts rows={[
            ["Ready", items.filter(p => p.entry.status === "ready").length],
            ["Draft", items.filter(p => p.entry.status === "draft").length],
            ["Needs review", items.filter(p => p.entry.status === "review").length],
          ]}/>
        </Section>;
      }
      if (page.collection === "Investigations") {
        const items = page.children.flatMap(p => p.kind === "investigation" ? [p.investigation] : []);
        return <Section title="Findings" count={items.length}><Facts rows={[
          ["Retained", items.filter(i => i.conclusion && !i.conclusionStale).length],
          ["Withdrawn", items.filter(i => i.conclusionStale).length],
          ["Open", items.filter(i => !i.conclusion && !i.conclusionStale).length],
        ]}/></Section>;
      }
      if (page.collection !== "Dossiers") return null;
      const sections = page.children.flatMap(p => p.children).filter(p => p.kind === "section");
      const behaviors = sections.flatMap(p => p.children);
      return <Section title="Inventory"><Facts rows={[
        ["Dossiers", page.children.length], ["Sections", sections.length], ["Behaviors", behaviors.length],
        ["Propositions", behaviors.reduce((n,b) => n + b.children.length, 0)],
      ]}/></Section>;
    }
    case "dossier":
    case "section": {
      const d = page.dossier;
      return <><Scope d={d}/><Deployment d={d}/><ListSection title="Limits" list={d.limitations}/></>;
    }
    case "behavior": {
      const b = page.behavior;
      const snapshots = new Map(b.checks.filter(c => c.snapshot).map(c => [c.snapshot!, c]));
      return <>
        {b.sources?.length ? <Section title="Implementation"><Files paths={b.sources}/></Section> : null}
        {snapshots.size > 0 && <Section title="Checkpoints">{[...snapshots].map(([path, c]) =>
          <div key={path}><p>{checkpoint(c)}</p><FileLink path={path}/></div>)}</Section>}
        {b.participants?.length ? <Section title="Participants">{b.participants.map(name =>
          <p key={name}><Actor name={name}/> {page.dossier.actors?.[name]}</p>)}</Section> : null}
        <Scope d={page.dossier}/>
        {page.parent?.parent && views(page.parent.parent).some(([id]) => id === "context") && <a href={viewUrl(page.parent.parent, "context")}>Dossier context <ArrowUpRight size={13}/></a>}
        <ListSection title="Dossier limits" list={page.dossier.limitations}/>
      </>;
    }
    case "check": {
      const study = "references" in page.owner ? page.owner : undefined;
      const sources = study ? [...new Set(study.references.flatMap(c => book.sourceFor(c) ?? []))] : book.sourceFor(page.check);
      const parent = page.parent;
      const groups = study ? matchingGroups(study,[page.check]) : [];
      return <>
        {study && parent && <Section title="Investigation">
          {groups.map(g => <div key={g.id}>
            <strong>{g.title}</strong>
            {g.alternatives.map(a => {
              const other = alternative(study,a.check);
              if (!other || other.address === page.check.address) return null;
              const [left,right] = g.alternatives[0] === a ? [other,page.check] : [page.check,other];
              return <LinkRow key={a.check} path={viewUrl(parent,"compare",{left:left.address,right:right.address})}
                title={"Compare with " + other.id}/>;
            })}
          </div>)}
          {!groups.length && study.references.length > 0 &&
            <LinkRow path={viewUrl(parent,"compare",{left:study.references[0].address,right:page.check.address})} title="Compare with reference"/>}
          <LinkRow path={viewUrl(parent,"checks")} title={"All propositions · " + (study.checks.length + study.references.length)}/>
        </Section>}
        <CheckContext check={page.check} sources={sources}/>
      </>;
    }
    case "investigation": {
      const i = page.investigation;
      return <>
        <ListSection title="Shared assumptions" list={i.assumptions}/><ListSection title="Limits" list={i.limitations}/>
        {i.question && <Fold title="Original question">{i.question}</Fold>}
        {i.comparison && <Fold title="Comparison digest"><code>{i.comparison}</code></Fold>}
      </>;
    }
    case "evidence": return <>
      <Section title="Record"><Facts rows={[["Kind",page.fact.kind],["Recorded",page.fact.receipt?.recordedAt ?? "Pending"]]}/></Section>
      <Section title="Inputs"><Files paths={page.fact.files}/></Section>
    </>;
    case "guidance": {
      const g = page.entry;
      return <>
        <Section title="Scope">{g.scope}</Section><Section title="Review">
          <Facts rows={[["Owner",g.owner || "Unassigned"],["Last review",g.reviewedAt ?? "None"]]}/>
          <Items list={g.reviewWhen}/>
        </Section>
        {g.sources.length > 0 && <Section title="Sources"><Files paths={g.sources}/></Section>}
        <ListSection title="External references" list={g.references}/>
      </>;
    }
  }
}

export function Inspector({page}: {page: Page}) {
  return <>
    <Context page={page}/>
    <GuidanceLinks ids={page.guidance}/>
    {page.manifest && <Section title="Record"><div className="manifest"><FileText size={13}/><code>{page.manifest}</code></div></Section>}
  </>;
}
