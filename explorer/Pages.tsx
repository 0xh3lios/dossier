import { modelPath, operationAt } from "../src/structure.ts";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, FileText, Folder, GitCommitHorizontal, Layers, Network } from "lucide-react";
import { Button } from "react-aria-components";
import type { BehaviorView, CheckView, CoverageGoal, DossierView, GuidanceView } from "../src/types.ts";
import { readerTitle, widerScope } from "./evidenceLists.ts";
import { Area } from "./Areas.tsx";
import { Passages, PassageList, RecordUses } from "./Passages.tsx";
import { propositionPath } from "../src/propositions.ts";
import { inventoryLabel, localAreas, passageLink, passages, readingScope, revisionName, stateOf, subjectSelection, usedChecks, type Subject } from "./reading.ts";
import { Conditions } from "./Conditions.tsx";
import { Relationships } from "./Relationships.tsx";
import { Connections } from "./Connections.tsx";
import { Model } from "./Model.tsx";
import { alternative, inputLabel, linkedConditions, matchingGroups, views, viewUrl } from "./views.ts";
import { CheckDetail, CheckContext, Snapshot } from "./Check.tsx";
import { Changes } from "./Changes.tsx";
import { guidanceEntries } from "./navigation.ts";
import { Investigation } from "./Investigation.tsx";
import { SupportLinks } from "./Support.tsx";
import { addressOf, changed, hitPath, modelStatus, recordNoun, type Page } from "./reader.ts";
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

function Goal({goal}: {goal: CoverageGoal}) {
  const work = <Items list={goal.remaining}/>;
  return <section aria-label="Coverage goal" className="coverage-goal">
    <h2>Coverage goal</h2>
    <p>{goal.target}</p>
    {goal.remaining.length > 2 ? <Fold title={"Still open · " + goal.remaining.length}>{work}</Fold> :
      goal.remaining.length ? <><h3>Still open</h3>{work}</> : <small>No remaining work listed.</small>}
  </section>;
}

function Inventory({page}: {page: Extract<Page,{kind:"dossier"|"section"}>}) {
  const {book} = useReader();
  const [filter, select] = useState("All");
  const single = page.kind === "section";
  const d = page.dossier;
  const sections = single ? [page.section] : d.modules;
  const goal = single ? page.section.coverageGoal : d.coverageGoal;
  const all = sections.flatMap(m => m.behaviors);
  const states = new Map(all.map(b => [b, passages(b).map(p => stateOf(d,b,book.catalog.evidence ?? [],p))]));
  const mixed = all.some(b => b.propositions) && all.some(b => !b.propositions && b.checks.length);
  const filters: Record<string,(b:BehaviorView) => boolean> = {
    All: () => true,
    Open: b => !states.get(b)?.length || states.get(b)!.some(s => ["review","open","model-only"].includes(s)),
    Challenged: b => states.get(b)!.includes("challenged"),
    "With limits": b => !!b.limitations?.length || !!b.propositions?.some(p => p.exception),
    Changed: book.affected,
  };
  const visible = filters[filter];
  return <>
    {page.kind === "dossier" && <div className="utility-links">
      {views(page).filter(([id]) => ["conditions","context"].includes(id)).map(([id,label]) =>
        <a key={id} href={viewUrl(page,id)}>{label}<ArrowUpRight size={13}/></a>)}
    </div>}
    {all.length > 0 && <div className="inventory-head">
      <span>{inventoryLabel(all)}</span>
      <Choice label="Filter behaviors" value={filter} onChange={select}
        options={Object.keys(filters).filter(name => !["Challenged","Changed"].includes(name) || all.some(filters[name]) || name === filter).map(name =>
          [name, <>{name}<span>{all.filter(filters[name]).length}</span></>])}/>
    </div>}
    {!all.some(visible) && <p className="empty">{all.length ? "No behaviors match this filter." : "No behaviors documented yet."}</p>}
    {sections.map(m => {
      const rows = m.behaviors.filter(visible);
      if (!rows.length && !(filter === "All" && m.coverageGoal)) return null;
      return <section className="contents-group" key={m.id}>
        {!single && <h2><a href={"#/dossiers/" + d.id + "/" + m.id}><Layers size={14}/>{m.title}<ChevronRight size={13}/></a></h2>}
        {!!rows.length && <div className="contents-table">
          {rows.map(b => <div className="contents-item" key={b.address}>
            <h3><a href={hitPath(b)}>{b.title}</a></h3>
            <div className="contents-claims">
              <PassageList b={b} d={d} mixed={mixed}/>
              {filter === "With limits" && <Items list={b.limitations}/>}
              {book.pending(book.pages.get(hitPath(b))) && <small className="warn">Review guidance</small>}
            </div>
          </div>)}
        </div>}
        {!single && m.coverageGoal && <Fold title="Module coverage"><Goal goal={m.coverageGoal}/></Fold>}
      </section>;
    })}
    {goal && <Goal goal={goal}/>}
  </>;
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
  const {book} = useReader();
  const b = page.behavior, d = page.dossier;
  const conditions = linkedConditions(d,b.address);
  const participants = (b.participants ?? []).filter(n => !!d.actors?.[n]);
  const needsReview = book.reviews.has(page.path) || b.checks.some(changed);
  return <div className="behavior-page">
    {needsReview && <p className="notice">Review the affected evidence before using this behavior. <a href="#/changes">See changes</a></p>}
    <p className="lead">{b.description}</p>
    <Facts rows={[["Refusal", b.refusal], ["Unchanged", !!b.unchanged?.length && <Items list={b.unchanged}/>],
      ["Assumptions", !!b.assumptions?.length && <Items list={b.assumptions}/>]]}/>
    <Passages b={b} d={d}/>
    {needsReview && b.implications?.length ? <Fold title="Earlier operational implications · review required"><Items list={b.implications}/></Fold> :
      <ListSection title="Operational implications" list={b.implications}/>}
    <ListSection title="Limits" list={b.limitations}/>
    {!!conditions.length && <Section title="Conditions">{conditions.map(c => <div className="short-item" key={c.id}>
      <strong>{c.title}</strong><p>{c.meaning}</p><Items list={c.limits}/>
    </div>)}</Section>}
    <Relationships page={page}/>
    {!!participants.length && <Section title="Participants">
      {participants.map(n => <p key={n}><Actor name={n}/> {d.actors?.[n]}</p>)}
    </Section>}
    <Studies checks={b.checks}/>
  </div>;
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
    {f.status === "stale" ? <Fold title="Earlier statement">{f.statement}</Fold> : <p className="lead">{f.statement}</p>}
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
    </Section> : <Section title={f.kind === "execution" ? "Execution test" : "Calculation"}><p>{f.method}</p><Files paths={[f.output]}/></Section>}
    {f.receipt && <Section title={f.status === "stale" ? "Previous receipt" : "Receipt"}><p>{f.receipt.basis}</p></Section>}
    <ListSection title="Limits" list={f.limits}/>
    {!!f.usedBy.length && <Section title="Used by" count={f.usedBy.length}>
      {f.usedBy.map(address => {
        const model = modelPath(address);
        if (model?.operation) {
          const guide = book.catalog.dossiers.find(d=>d.id===model.owner)?.models;
          const step = guide && operationAt(guide,model.id + "/" + model.operation);
          return step && <LinkRow key={address} path={hitPath({address})} title={step.operation.title}>
            <small>{step.component.title} · Model operation</small>
          </LinkRow>;
        }
        const at = propositionPath(address);
        if (at) {
          const owner = book.pages.get(hitPath({address:at.behavior}));
          const item = owner?.kind === "behavior" && owner.behavior.propositions?.find(p => p.id === at.id);
          if (!item || owner.kind !== "behavior") return null;
          const state = stateOf(owner.dossier,owner.behavior,book.catalog.evidence ?? [],item);
          return <LinkRow key={address} path={hitPath({address})} title={item.statement}>
            {state !== "documented" && <Status value={state}/>}
          </LinkRow>;
        }
        const p = book.pages.get(hitPath({address}));
        return p && <LinkRow key={address} path={p.path} title={p.title}>
          {p.kind === "check" && <small className="consumer-check">
            <span>Spock check <Status value={modelStatus(p.check)}/></span>
            <span>Reasoning <Status value={p.check.applicability.reasoning?.status ?? "unassessed"}/></span>
          </small>}
          {p.kind === "investigation" && p.investigation.conclusionStale && <Status value="withdrawn"/>}
        </LinkRow>;
      })}
    </Section>}
  </>;
}

function Contents({page, view}: {page: Page; view: string}) {
  const {params} = useReader();
  if ((page.kind === "dossier" || page.kind === "section" || page.kind === "behavior") &&
      ["implementation","models","operations"].includes(view)) return <Area page={page} view={view}/>;
  if (view === "connections") {
    const participant = params.get("participant");
    if (participant) return <Relationships page={page} participant={participant}/>;
    const file = params.get("file");
    const center = file?.startsWith("file:") ? file : subjectSelection(page,params)?.address ?? addressOf(page);
    return <Connections page={page} center={center} key={center}/>;
  }
  switch (page.kind) {
    case "evidence": return <Evidence page={page}/>;
    case "dossier":
      if (view === "evidence") {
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
          <span>{p.investigation.references.length} referenced</span><span>{p.investigation.checks.length} local {p.investigation.checks.length === 1 ? "check" : "checks"}</span>
          {!p.investigation.conclusionStale && <span>{p.investigation.conclusion ? "Retained finding" : "Open"}</span>}
        </div>}
        <code>{p.manifest}</code>
      </a>)}
    </>;
  }
}

function InventorySummary({page}: {page: Extract<Page,{kind:"dossier"}>}) {
  const evidence = page.children.filter(s => s.kind === "evidence");
  const behaviors = page.children.flatMap(s => s.children.flatMap(b => b.kind === "behavior" ? [b.behavior] : []));
  return <div className="entry-metrics">
    {!!behaviors.length && <span>{inventoryLabel(behaviors)}</span>}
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
  const subject = page.kind === "dossier" || page.kind === "section" || page.kind === "behavior";
  const behavior = page.kind === "check" && page.parent?.kind === "behavior" ? page.parent.behavior : undefined;
  const view = tabs.find(tab => tab[0] === params.get("view"))?.[0] ?? "";
  return <>
    {!subject && page.kind !== "collection" && <div className="eyebrow">
      {page.kind === "guidance" ? page.entry.kind + " guidance"
        : page.kind === "check" ? "Spock result · " + inputLabel(page.check)
        : page.kind === "evidence" ? (page.fact.kind === "theorem" ? "Lean theorem" : page.fact.kind) : page.kind}
      {page.kind === "check" && <Status value={modelStatus(page.check)}/>}
      {page.kind === "evidence" && <Status value={page.fact.status}/>}
      {page.kind === "guidance" && <Status value={page.entry.status}/>}
    </div>}
    {subject ? <>
      <div className="reading-head">
        <h1>{readerTitle(page,params)}</h1>
        {(page.kind === "dossier" || widerScope(page,params)) &&
          <code title={"Dossier revision · " + page.dossier.revision}><GitCommitHorizontal size={14}/> {revisionName(page.dossier.revision)}</code>}
      </div>
      <AreaNav page={page} params={params}/>
    </> : <h1>{page.title}</h1>}
    {behavior && page.kind === "check" && page.parent?.kind === "behavior" && <RecordUses b={behavior} d={page.parent.dossier}
      items={passages(behavior).filter(p => usedChecks(behavior,p).includes(page.check))}/>}
    {subject && ["context","conditions","evidence","connections"].includes(view) && <h2 className="other-title">
      {tabs.find(([key]) => key === view)?.[1]}</h2>}
    {book.pending(page) && <p className="notice">This record depends on guidance awaiting review. <a href="#/changes">See changes</a></p>}
    {page.kind === "dossier" && !view && <p className="lead">{page.dossier.summary}</p>}
    {page.kind === "investigation" && <p className="lead">{page.investigation.objective}</p>}
    {!subject && tabs.length > 0 && <nav className="record-views" aria-label="Record views">
      {tabs.map(([key, label, count]) => <a key={key} href={viewUrl(page,key)}
        aria-current={view === key ? "page" : undefined}>
        {key === "connections" && <Network size={13}/>}{label}{count != null && <span>{count}</span>}
      </a>)}
    </nav>}
    <Contents page={page} view={view}/>
    {!view && <SupportingEvidence page={page}/>}
    {subject && !view && <>
      {page.kind !== "behavior" && <Scope d={page.dossier}/>}
      <ListSection title="Dossier limits" list={page.dossier.limitations}/>
    </>}
    {!view && <Siblings page={page}/>}
    {!subject && page.kind !== "collection" && <Context page={page}/>}
    {(page.kind !== "collection" && !view) && <div className="reference-end">
      <GuidanceLinks ids={page.guidance}/>
      {page.manifest && <div className="manifest"><FileText size={13}/><code>{page.manifest}</code></div>}
    </div>}
  </>;
}

function Scope({d}: {d: DossierView}) {
  return <Section title="Scope">{d.scope && <p>{d.scope}</p>}
    <div className="address"><GitCommitHorizontal size={15}/> Revision <code title={d.revision}>{revisionName(d.revision)}</code>
      <CopyText text={d.revision} label="Copy revision"/></div>
  </Section>;
}

function Context({page}: {page: Page}) {
  const {book} = useReader();
  switch (page.kind) {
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
          <LinkRow path={viewUrl(parent,"checks")} title={"All Spock checks · " + (study.checks.length + study.references.length)}/>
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

function AreaNav({page,params}: {page:Subject;params:URLSearchParams}) {
  const view = params.get("view") ?? "";
  const scope = readingScope(page,params);
  const selected = subjectSelection(page,scope);
  const options = localAreas(page,scope,useReader().book.catalog.evidence ?? []);
  const whole = page.kind === "dossier" || widerScope(page,params);
  const subject = whole ? "Dossier" : page.kind === "section" ? "Module" : "Behavior";
  if (options.length === 1 && !view) return null;
  return <nav className={"areas " + (whole ? "dossier-areas" : "local-areas")} aria-label={subject + " views"}>
    {options.map(([id,title]) => {
      const href = whole && page.kind !== "dossier" && !id ? "#/dossiers/" + page.dossier.id :
        selected && page.kind === "behavior" && !whole && scope.get("scope") !== "behavior" ?
          passageLink(page.behavior,selected.query.proposition,id) :
          viewUrl(page,id,whole && page.kind !== "dossier" ? {scope:"all"} :
            id === "implementation" && selected?.kind === "rule" ||
            id === "models" && selected && ["component","environment","operation"].includes(selected.kind) ? selected?.query : undefined);
      return <a key={id} href={href} aria-current={view === id ? "page" : undefined}>{!id && subject === "Behavior" ? "Behavior" : title}</a>;
    })}
  </nav>;
}
