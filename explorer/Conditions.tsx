import { ChevronRight, Waypoints } from "lucide-react";
import { checkPath, modelStatus, type Page } from "./reader.ts";
import { Items, Status, useReader } from "./ui.tsx";
import { viewUrl } from "./views.ts";

export function Conditions({page}: {page: Extract<Page,{kind:"dossier"}>}) {
  const {book,params} = useReader();
  const conditions = page.dossier.conditions ?? [];
  const c = conditions.find(item => item.id === params.get("condition")) ?? conditions[0];
  if (!c) return null;
  const links = c.behaviors.flatMap(ref => {
    const target = book.pages.get(page.path + "/" + ref);
    return target?.kind === "behavior" ? [target] : [];
  });
  return <div className="conditions">
    <nav aria-label="Conditions" className="condition-index">
      {conditions.map(item => <a key={item.id} href={viewUrl(page,"conditions",{condition:item.id})}
        aria-current={item === c ? "true" : undefined}><Waypoints size={14}/>{item.title}</a>)}
    </nav>
    <div className="condition-body">
      <div className="focus-node">
        <div><h2>{c.title}</h2><p>{c.meaning}</p></div>
      </div>
      <ul className="branches">{links.map(b => <li key={b.path}>
        <div className="edge-label">{b.section.title}</div>
        <a href={b.path}>{b.title} <ChevronRight size={13}/></a>
        <div className="edge-meta">
          {b.behavior.checks.length ? b.behavior.checks.map(check => <a key={check.address} href={checkPath(check)} title={check.title}>
            <code>{check.id}</code> <Status value={modelStatus(check)}/></a>) : <Status value="unchecked"/>}
        </div>
      </li>)}</ul>
      {!!c.predicates?.length && <div className="condition-refs"><h3>Spock references</h3>
        {c.predicates.map(name => {
          const check = links.flatMap(b => b.behavior.checks).find(check => {
            const n = check.result?.native;
            return check.freshness === "current" && n && (n.predicates.includes(name) || n.properties.some(p=>p.name === name));
          });
          return check ? <a key={name} href={checkPath(check)+"?view=model"}><code>{name}</code></a> : <code key={name}>{name}</code>;
        })}
      </div>}
      {!!c.limits?.length && <div className="condition-limits"><h3>Limits</h3><Items list={c.limits}/></div>}
    </div>
  </div>;
}
