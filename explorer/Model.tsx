import { ArrowRight, Braces, CircleDot, FunctionSquare } from "lucide-react";
import type { CheckView } from "../src/types.ts";
import { checkPath, modelStatus } from "./reader.ts";
import { inputLabel, sharedSpecification } from "./views.ts";
import { Facts, FileLink, Fold, Section, Status, useReader } from "./ui.tsx";

function OtherUses({check}: {check: CheckView}) {
  const {book} = useReader();
  const {same, others} = sharedSpecification(check, book.checks);
  function links(items: CheckView[]) {
    return items.map(c => <a key={c.address} href={checkPath(c) + "?view=model"} className="check-row">
      <div><Status value={modelStatus(c)}/><code>{c.model}</code><span>{inputLabel(c)}</span><code>{c.address}</code></div>
      <strong>{c.title}</strong>
    </a>);
  }
  return <>
    {!!same.length && <Fold title={"Other propositions using this model · " + same.length} open={same.length <= 3}>
      {links(same)}
    </Fold>}
    {!!others.length && <Fold title={"Other propositions in this specification · " + others.length}>
      {links(others)}
    </Fold>}
  </>;
}

export function Model({check}: {check: CheckView}) {
  const n = check.result?.native;
  const stale = check.freshness === "stale";
  const spec = <div className="spec-links"><FileLink path={check.spec}/>{check.extension && <FileLink path={check.extension}/>}</div>;
  if (!n) return <>
    <Section title="Selected model"><code>{check.model}</code>{spec}</Section>
    <p className="empty">No model details saved for this run.</p>
    <OtherUses check={check}/>
  </>;
  return <>
    {stale && <p className="notice">Previous run · these declarations may differ from the current specification.</p>}
    <div className="model-flow">
      <div><span>Initializer</span><code>{n.init}</code></div>
      <ArrowRight size={16}/>
      <div><span>Next step</span><code>{n.next}</code></div>
      <div className="model-name"><Braces size={15}/> <code>{stale ? n.model : check.model}</code></div>
    </div>
    {!stale && check.snapshot && <Facts rows={[
      ["Inputs", <a href={checkPath(check) + "?view=snapshot"}>{inputLabel(check)}</a>],
      ["Run model", n.model !== check.model && <code>{n.model}</code>],
      ["Expected initializer", check.start?.expectedInit && <code>{check.start.expectedInit}</code>],
      ["Start trace", check.start?.compatibility && <Status value={check.start.compatibility}/>],
    ]}/>}
    {n.properties.length > 0 && <Section title="Properties" count={n.properties.length}>
      <ul className="symbols">{n.properties.map((p,i) => <li key={i}>
        <FunctionSquare size={14}/><code>{p.name}</code><span>{p.kind}</span>
      </li>)}</ul>
    </Section>}
    <Facts rows={[
      ["State predicates", n.predicates.length > 0 && <code>{n.predicates.join(", ")}</code>],
      ["Assumptions", n.assumptions.length > 0 && <code>{n.assumptions.join(", ")}</code>],
      ["Deadlock check", n.deadlock ? "Enabled" : "Disabled"],
      ["Terminal", n.terminal ? <code>{n.terminal}</code> : "None"],
    ]}/>
    {!!n.actions.length && <Section title="Actions" count={n.actions.length}>
      <ul className="symbols actions">{n.actions.map((a,i) => <li key={i}>
        <CircleDot size={13}/><div>
          <code>{a.name}({a.parameters.map(p => p.name + ": " + p.type).join(", ")})</code>
          {a.guards.map((guard,j) => <div className="guard" key={j}>Guard <code>{guard}</code></div>)}
        </div>
      </li>)}</ul>
    </Section>}
    <div className="model-fields">
      <Section title="State fields" count={n.fields.length}>
        <table className="check-values" aria-label="State fields"><tbody>
          {n.fields.map(f => <tr key={f.name}><th scope="row">{f.name}</th><td>{f.type}</td></tr>)}
        </tbody></table>
      </Section>
      {n.constants.length > 0 && <Section title="Constants" count={n.constants.length}>
        <table className="check-values" aria-label="Constants">
          <thead><tr><th>Name</th><th>Value</th><th>Type</th>{!stale && check.bind && <th>Source field</th>}</tr></thead>
          <tbody>
          {n.constants.map(c => <tr key={c.name}>
            <th scope="row">{c.name}</th><td>{c.value ?? "—"}</td><td>{c.type}</td>
            {!stale && check.bind && <td>{Object.hasOwn(check.bind, c.name) ? check.bind[c.name] : "Unbound"}</td>}
          </tr>)}
        </tbody></table>
      </Section>}
    </div>
    <Section title={stale ? "Current specification" : "Specification"}>{spec}</Section>
    <OtherUses check={check}/>
    {n.opportunities && <Fold title="Recorded Spock test opportunities">
      <Facts rows={[["Actions", n.opportunities.actions],["Guards", n.opportunities.guards],["Writes", n.opportunities.writes]]}/>
    </Fold>}
    {n.truncated && <p className="warn">Some model details are unavailable.</p>}
  </>;
}
