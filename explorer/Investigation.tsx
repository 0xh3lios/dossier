import { useState, type ReactNode } from "react";
import { Checkbox } from "react-aria-components";
import { ArrowRight, Check, GitBranch, GitCompareArrows } from "lucide-react";
import type { CheckView, ComparisonGroup, InvestigationView, Layer } from "../src/types.ts";
import { assessment, reviewNames, reviewStatus, supportingFiles } from "./evidence.ts";
import { SupportLinks } from "./Support.tsx";
import { checkpoint } from "./Check.tsx";
import { alternative, comparisonChecks, comparisonHeadings, currentModel, executionSettings, inputLabel, matchingGroups, modelDetailsLabel, pair, viewUrl } from "./views.ts";
import { checkPath, modelStatus, type Book, type Page } from "./reader.ts";
import { Files, FileLink, Fold, Items, Status, useReader } from "./ui.tsx";

type Field = { title: string; value: (c: CheckView) => unknown; render?: (c: CheckView) => ReactNode };
function review(layer: Layer, shared = false): Field {
  return {
    title: reviewNames[layer],
    value: c => c.applicability[layer] ?? reviewStatus(c, layer, shared),
    render: c => {
      const a = assessment(c, layer);
      if (!a) return <span className="warn">{reviewStatus(c,layer,shared)}</span>;
      return <><Status value={a.status}/>{a.basis && <p>{a.basisLabel} · {a.basis}</p>}
        {a.assessedAt && <small>{a.assessedAt}</small>}<Items list={c.applicability[layer]?.changed}/></>;
    },
  };
}
function files(title: string, paths: (c: CheckView) => string[] | undefined): Field {
  return {title, value: paths, render: c => <Files paths={paths(c)}/>};
}

function comparisonFields(book: Book, selected: CheckView[], study: InvestigationView, heading?: ComparisonGroup): Field[] {
  function assumptions(c: CheckView) {
    const parent = book.pages.get(checkPath(c))?.parent;
    const inherited = parent?.kind === "behavior" ? parent.behavior.assumptions : undefined;
    return [...(inherited ?? []), ...(c.assumptions ?? [])];
  }
  const guidance = (c: CheckView) => book.pages.get(checkPath(c))?.guidance ?? [];
  const inheritedSources = [...new Set(study.references.flatMap(ref => book.sourceFor(ref) ?? []))];
  const rows: Field[] = [
    {title:"Inputs", value:inputLabel},
    {title:"Result", value:modelStatus, render:c => <Status value={modelStatus(c)}/>},
    {title:"Applicability", value:c => c.applicability.status, render:c => <Status value={c.applicability.status}/>},
    {title:"Intent", value:c => c.intent},
    {title:"Boundary", value:c => c.boundary},
    {title:"Assumptions", value:assumptions, render:c => <Items list={assumptions(c)}/>},
    {title:"Checkpoint", value:c => c.snapshot && [checkpoint(c), c.observation?.asOf, c.snapshot],
      render:c => <>{checkpoint(c)}<small>{c.observation?.asOf}</small>{c.snapshot && <FileLink path={c.snapshot}/>}</>},
    {title:"Block hash", value:c => c.observation?.block?.hash},
    {title:"Limits", value:c => {
      const parent = book.pages.get(checkPath(c))?.parent;
      return parent?.kind === "behavior" ? [...parent.dossier.limitations ?? [], ...parent.behavior.limitations ?? []].join("\n") : undefined;
    }},
    {title:"Snapshot source", value:c => c.observation?.source},
    {title:"Address", value:c => c.observation?.block?.address},
    {title:"Peer deployments", value:c => Object.entries(c.observation?.block?.peers ?? {}).sort().map(pair => pair.join(" · ")).join("\n")},
    {title:"Model", value:c => c.model},
    {title:"Method", value:c => "spock " + (c.mode ?? "check") + (c.maxStates ? " · " + c.maxStates + " states" : "")},
    files("Specification", c => c.extension ? [c.spec,c.extension] : [c.spec]),
    files("Trace", c => c.trace ? [c.trace] : undefined),
    files("Mapping", c => c.mapping ? [c.mapping] : undefined),
    files("Start trace", c => c.startTrace ? [c.startTrace] : undefined),
    {title:"Mapping assumptions", value:c => c.start?.assumptions, render:c => <Items list={c.start?.assumptions}/>},
    {title:"Unknowns", value:c => c.start?.unknowns, render:c => <Items list={c.start?.unknowns}/>},
    review("implementation", !!study.support?.length), review("operation"), review("reasoning"),
    {title:"Supporting evidence", value:c => c.support,
      render:c => c.support && <SupportLinks links={c.support} compact/>},
    files("Sources", c => study.checks.includes(c) ? inheritedSources : book.sourceFor(c)),
    files("Implementation evidence", c => supportingFiles(c,"implementation")),
    files("Operational evidence", c => supportingFiles(c,"operation")),
    {title:"Guidance", value:guidance, render:c => guidance(c).map(id => {
      const page = book.pages.get("#/guidance/" + id);
      return page?.kind === "guidance" ? <a key={id} href={page.path}>{page.title} <Status value={page.entry.status}/></a>
        : <span key={id}>Missing · {id}</span>;
    })},
  ];
  const constants = new Set(selected.flatMap(c => currentModel(c)?.constants.map(k=>k.name) ?? []));
  const highlights: Field[] = [];
  for (const group of matchingGroups(study, selected)) {
    if (group === heading) continue;
    const changes = new Map(group.alternatives.map(a=>[alternative(study,a.check)?.address,a.change]));
    highlights.push({title:group.title,value:c=>changes.get(c.address)});
  }
  highlights.push({
    title:"Saved model details",
    value:modelDetailsLabel,
    render:c => c.result?.native ? <a href={checkPath(c)+"?view=model"}>{modelDetailsLabel(c)}</a> : modelDetailsLabel(c),
  });
  const labels = (xs?: {name:string; kind?:string}[]) => xs?.map(p=>p.name + (p.kind ? " · " + p.kind : "")).join("\n");
  highlights.push(
    {title:"Initializer", value:c => executionSettings(c)?.initializer},
    {title:"Expected initializer", value:c => c.start?.expectedInit},
    {title:"Start replay", value:c => c.startTrace && (c.freshness === "current" && c.start?.compatibility || "No current result")},
    {title:"Initialization issues", value:c => c.start?.issues, render:c => <Items list={c.start?.issues}/>},
    {title:"Unbound constants", value:c => c.freshness === "current" ? c.start?.defaults.join(", ") : undefined},
    {title:"Next step", value:c => executionSettings(c)?.next},
    {title:"Terminal", value:c => executionSettings(c)?.terminal},
    {title:"Deadlock check", value:c => executionSettings(c)?.deadlock},
    {title:"Properties", value:c => labels(currentModel(c)?.properties)},
    {title:"State predicates", value:c => currentModel(c)?.predicates.join("\n")},
    {title:"Actions", value:c => currentModel(c)?.actions.map(a =>
      a.name + "(" + a.parameters.map(p=>p.name + ": " + p.type).join(", ") + ")").join("\n")},
    {title:"Model assumptions", value:c => currentModel(c)?.assumptions.join("\n")},
  );
  rows.push(
    {title:"Guards", value:c => currentModel(c)?.actions.flatMap(a => a.guards.map(g => a.name + " · " + g)).join("\n")},
    {title:"State fields", value:c => currentModel(c)?.fields.map(f => f.name + " · " + f.type).join("\n")},
  );
  for (const name of constants) {
    const field: Field = {title:"Constant · " + name, value:c => {
      const constant = currentModel(c)?.constants.find(k => k.name === name);
      return constant && [constant.type,constant.value ?? "Value unavailable"].join(" · ");
    }};
    (new Set(selected.map(field.value)).size > 1 ? highlights : rows).push(field);
  }
  rows.splice(3,0,...highlights);
  const keys = new Set(selected.flatMap(c => Object.keys(c.observation?.values ?? {})));
  for (const key of keys) rows.push({title:key, value:c => {
    if (!c.observation || !Object.hasOwn(c.observation.values,key)) return;
    const bindings = Object.entries(c.bind ?? {}).filter(([,k]) => k === key).map(([id]) => id).sort();
    return JSON.stringify(c.observation.values[key]) + (bindings.length ? " → " + bindings.join(", ") : "");
  }});
  return rows;
}

type StudyPage = Extract<Page,{kind:"investigation"}>;

const role = (study: InvestigationView, c: CheckView) =>
  c.address === study.baseline ? "Baseline" : study.checks.includes(c) ? "Local check" : "Reference";

function Basis({group}: {group: ComparisonGroup}) {
  return <div className="option-basis">
    <div><h3>Shared premises</h3><Items list={group.premises}/>
      {group.sameBindings && <small>Matching bindings required</small>}
    </div>
    <div><h3>Outcomes</h3><Items list={group.outcomes}/></div>
  </div>;
}

function Comparison({page}: {page: StudyPage}) {
  const {book,params} = useReader();
  const study = page.investigation;
  const checks = comparisonChecks(study);
  const selected = pair(study, params);
  const [onlyDifferences, filter] = useState(false);
  const {group, common, columns} = comparisonHeadings(study,selected);
  const fields = comparisonFields(book,selected,study,group);
  const compared = fields.map(field => {
    const values = selected.map(field.value);
    const present = values.map(v => Array.isArray(v) ? v.length > 0 : v != null && v !== "");
    const differs = new Set(values.map(v => JSON.stringify(v))).size > 1;
    return {field, values, present, differs};
  }).filter(row => row.present.some(Boolean));
  const rows = onlyDifferences ? compared.filter(row => row.differs) : compared;
  return <section className="comparison">
    <div className="inventory-head"><h2>Comparison {selected.length > 1 && <span className="count">{compared.filter(row=>row.differs).length} differing rows</span>}</h2>
      {selected.length > 1 && <Checkbox isSelected={onlyDifferences} onChange={filter}>
        <span>{onlyDifferences && <Check size={12}/>}</span>Differences only
      </Checkbox>}
    </div>
    {checks.length > 2 && <div className="pair">
      {selected.map((check,i) =>
        <label key={i}>Check {i + 1}
          <select value={check.address} onChange={e => {
            const ids = selected.map(c=>c.address);
            ids[i] = e.target.value;
            location.hash = viewUrl(page,"compare",{left:ids[0],right:ids[1]});
          }}>
            {checks.map(c => <option key={c.address} value={c.address} disabled={c === selected[1-i]}>
              {role(study,c)} · {c.id} · {modelStatus(c)} · {c.title}
            </option>)}
          </select>
        </label>)}
    </div>}
    {!!study.assumptions?.length && <div className="study-premises">
      <h3>Investigation assumptions</h3><Items list={study.assumptions}/>
    </div>}
    {!!study.support?.length && <div className="study-premises">
      <h3>Shared evidence</h3><SupportLinks links={study.support} compact/>
    </div>}
    {matchingGroups(study,selected).map(g => <Fold key={g.id} title={g.title + " · Shared premises and outcomes"}>
      <Basis group={g}/>
    </Fold>)}
    {common && <h3 className="comparison-question">{common}</h3>}
    <table aria-label={common ?? "Spock check comparison"}>
      <thead><tr><th scope="col">{group ? group.title : "Spock check"}</th>{columns.map(({check:c,change,title}) =>
        <th key={c.address} scope="col"><a href={checkPath(c)}>
          <span>{role(study,c)} <Status value={modelStatus(c)}/></span>
          {change ? <><strong>{change}</strong>{title && <small>{title}</small>}</> : title}
        </a></th>)}</tr></thead>
      <tbody>{rows.map(({field, values, present, differs}, n) =>
        <tr key={n} className={differs ? "differs" : ""}>
          <th scope="row">{field.title}</th>
          {selected.map((c, i) => <td key={c.address}>
            {!present[i] ? "—" : field.render ? field.render(c) : String(values[i])}
          </td>)}
        </tr>)}</tbody>
    </table>
    {!rows.length && <p>No differing fields.</p>}
  </section>;
}

function Alternatives({page}: {page: StudyPage}) {
  const study = page.investigation;
  return study.groups?.map(g => {
    const branches = g.alternatives.flatMap(a => {
      const c = alternative(study,a.check);
      return c ? [{c,change:a.change}] : [];
    });
    const first = branches[0]?.c;
    return <section className="option-group" key={g.id}>
      <h2><GitBranch size={15}/>{g.title}</h2>
      <Basis group={g}/>
      <ul className="branches">
        {branches.map(({c, change},i) => <li key={c.address}>
          <div className="branch-head">
            <strong>{change}</strong>
            {i > 0 && <a className="compare-pair" href={viewUrl(page,"compare",{left:first.address,right:c.address})}
              aria-label={"Compare " + first.id + " and " + c.id}>
              <GitCompareArrows size={13}/> Compare{branches.length > 2 && " with " + first.id}
            </a>}
          </div>
          <a className="branch-result" href={checkPath(c)}>
            <code>{c.id}</code><Status value={modelStatus(c)}/>{c.title}
          </a>
        </li>)}
      </ul>
    </section>;
  });
}

function CheckList({study}: {study: InvestigationView}) {
  return <div className="study-list">{comparisonChecks(study).map(c =>
    <a className="check-row" key={c.address} href={checkPath(c)}>
      <div><Status value={modelStatus(c)}/>{role(study,c)} · {inputLabel(c)}<code>{c.address}</code></div>
      <strong>{c.title}</strong>
    </a>)}</div>;
}

export function Investigation({page,view}: {page: StudyPage;view:string}) {
  const study = page.investigation;
  const count = study.references.length + study.checks.length;
  return <>
    {(study.conclusionStale || (count > 0 && !study.comparison)) &&
      <div className="notice">{study.conclusionStale && "Finding withdrawn. "}{!study.comparison && "Comparison incomplete. "}
        <a href="#/changes">Review changes</a><Items list={study.groupIssues}/></div>}
    {view === "compare" ? <Comparison page={page}/> : view === "checks" ? <CheckList study={study}/> : <>
      {study.conclusion && !study.conclusionStale && study.comparison &&
        <div className="finding"><h2>Finding</h2><p>{study.conclusion}</p></div>}
      {!count ? <p>Draft investigation. No Spock checks selected.</p> : study.groups?.length ?
        <Alternatives page={page}/> : <>
          <a className="study-compare" href={viewUrl(page,"compare")}>Inspect comparison <ArrowRight size={14}/></a>
          <CheckList study={study}/>
        </>}
    </>}
  </>;
}
