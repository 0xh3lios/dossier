import { useMemo, useState } from "react";
import { Button, Disclosure, DisclosurePanel, Heading } from "react-aria-components";
import { ChevronRight, ChevronDown, ChevronUp, ArrowRight, Braces, Layers } from "lucide-react";
import type { NativeDefinition } from "../src/definitions.ts";
import { compiled, operationAt, symbol, type Component, type Operation, type Program, type Step, type Structure } from "../src/structure.ts";
import { loadSource, useRequest } from "./api.ts";
import { componentTree, type Branch } from "./modelReading.ts";
import { hitPath } from "./reader.ts";
import { Choice, FileLink, Fold, Status, useReader } from "./ui.tsx";

const nativePath = (def:NativeDefinition)=>def.file+"#L"+def.first+"-L"+def.last;
const short = (name:string)=>name.replace(/(?:\w+::)+/g,"");

function Excerpt({def}:{def:NativeDefinition}) {
  const path = nativePath(def);
  const request = useMemo(()=>loadSource(path),[path]);
  const {loading,error,data,refresh} = useRequest(request);
  if (loading) return <p role="status">Reading the definition…</p>;
  if (error || !data?.highlight) return <p className="warn">Source unavailable. <Button onPress={refresh}>Retry</Button></p>;
  return <div className="definition-code">
    <FileLink path={path}>{def.file.split("/").at(-1)} · {def.first}–{def.last}</FileLink>
    <pre tabIndex={0} aria-label={def.name + " definition"}>{data.rows.slice(def.first-1,def.last).map((line,i)=>
      <span key={i}><b aria-hidden="true">{i+def.first}</b>{line}{"\n"}</span>)}</pre>
  </div>;
}

function Body({guide,component:c,op,sequence=true}:{
  guide:Structure; component:Component; op:Operation; sequence?:boolean;
}) {
  const {book} = useReader();
  const node = compiled(guide.program,c,op);
  const def = node?.kind === "struct" ? undefined : node;
  return <div className="operation-body">
    <dl className="definition-terms">
      {op.condition && <div><dt>Conditions</dt><dd>{op.condition}</dd></div>}
      <div><dt>Effect</dt><dd>{op.effect}</dd></div>
      {op.refusal && <div><dt>Refusal</dt><dd>{op.refusal}</dd></div>}
      {!!def?.parameters.length && <div><dt>Inputs</dt><dd>{def.parameters.map(p=><code key={p.name} title={p.type}>{p.name} · {short(p.type)}</code>)}</dd></div>}
      {!!def?.calls.length && <div><dt>Calls in Spock</dt><dd>{def.calls.map(n=>{
        const linked = guide.program!.definitions[n];
        return <FileLink key={n} path={nativePath(linked)}>{linked.name}</FileLink>;
      })}</dd></div>}
    </dl>
    {sequence && op.steps && <Sequence steps={op.steps} guide={guide} nested/>}
    {op.support?.map(link=>{
      const f = book.catalog.evidence?.find(f=>f.address===link.record);
      if (f?.kind!=="theorem") return <p key={link.record} className="warn">Related theorem unavailable</p>;
      const current = f.status==="proved" && def && !f.changed.length;
      return <div className="operation-proof" key={link.record}>
        <div><strong>{f.title}</strong><Status value={f.status}/></div>
        <p>{f.statement}</p>
        <dl className="definition-terms">
          {!!f.assumptions.length && <div><dt>Premises</dt><dd>{f.assumptions.join(" ")}</dd></div>}
          <div><dt>{link.relation==="reviewed"?"Reviewed link":link.relation==="differential"?"Comparison":"Assumption"}</dt>
            <dd>{current ? link.basis : "Compare the current operation and proof before applying this result."}</dd></div>
          {!!f.limits.length && <div><dt>Limits</dt><dd>{f.limits.join(" ")}</dd></div>}
        </dl>
        <a href={hitPath(f)}>Lean · {f.declaration}</a>
      </div>;
    })}
    {def ? <Fold title={"Spock definition · " + def.name}><Excerpt def={def}/></Fold> :
      <p className="source-line">Authored reference · <FileLink path={c.source}>{symbol(c,op)}</FileLink></p>}
  </div>;
}

export function Sequence({guide,steps,choices=false,nested=false}:{
  guide:Structure; steps:Step[]; choices?:boolean; nested?:boolean;
}) {
  return <ol className={"model-steps" + (choices ? " model-choices" : "")}>
    {steps.map((s,i)=>{
      const linked = s.via && operationAt(guide,s.via);
      return <li key={i}>
        <span className="sequence-index" aria-hidden="true">{choices ? <ArrowRight size={12}/> : i+1}</span>
        {linked && !nested ? <Disclosure className="step-detail">
          {({isExpanded})=><>
            <Heading level={3}><Button slot="trigger" aria-label={s.title}>
              <span>{s.title}</span><small>{linked.component.title}<ChevronDown size={13}/></small>
            </Button></Heading>
            {s.detail && <p>{s.detail}</p>}
            <DisclosurePanel>{isExpanded && <Body component={linked.component} op={linked.operation} guide={guide} sequence={false}/>}</DisclosurePanel>
          </>}
        </Disclosure> : <div><strong>{s.title}</strong>{s.detail && <p>{s.detail}</p>}</div>}
      </li>;
    })}
  </ol>;
}

export function LeadOperation({guide,section}:{guide:Structure;section:string}) {
  const primary = guide.components.flatMap(c=>c.operations.filter(op=>op.sections?.includes(section)).map(op=>({c,op})))[0];
  if (!primary) return null;
  const {op,c} = primary;
  const node = compiled(guide.program,c,op);
  return <section className="model-lead section">
    <h2>{op.title}</h2>
    <div className="model-frame">
      {op.condition && <p>{op.condition}</p>}
      {op.steps && <Sequence steps={op.steps} guide={guide}/>}
      <div className="outcome-pair">
        <div><b>Success</b><p>{op.effect}</p></div>
        {op.refusal && <div><b>Refusal</b><p>{op.refusal}</p></div>}
      </div>
      {node && <Fold title={"Spock definition · " + node.name}><Excerpt def={node}/></Fold>}
    </div>
  </section>;
}

function ComponentDetail({guide,component:c,operation}:{guide:Structure;component:Component;operation?:string}) {
  const def = compiled(guide.program,c);
  const fields = def?.kind === "struct" ? def.fields : [];
  const keys = [...new Set([...fields.map(f=>f.name),...Object.keys(c.state ?? {})])];
  return <div className="component-detail">
    <div className="component-heading"><h3>{c.title}</h3>{c.type && <code>{c.type}</code>}</div>
    <p>{c.purpose}</p>
    {!!keys.length && <Fold title={"State · " + keys.length + " fields"}>
      <dl className="definition-terms">{keys.map(k=>{
        const field = fields.find(f=>f.name===k);
        return <div key={k}><dt><code>{k}</code></dt><dd>{c.state?.[k]} {field && <code title={field.type}>{short(field.type)}</code>}</dd></div>;
      })}</dl>
      {def && <FileLink path={nativePath(def)}>{def.name}</FileLink>}
    </Fold>}
    <div className="component-ops">{c.operations.map(op=>
      <Disclosure key={op.name} defaultExpanded={operation===op.name} className="operation">
        {({isExpanded})=><>
          <Heading level={4}><Button slot="trigger" aria-label={c.title+" · "+op.title}>
            <ChevronRight size={13}/><strong>{op.title}</strong>
            {!isExpanded && <span>{op.effect}</span>}{isExpanded && <code>{symbol(c,op)}</code>}
          </Button></Heading>
          <DisclosurePanel>{isExpanded && <Body op={op} component={c} guide={guide}/>}</DisclosurePanel>
        </>}
      </Disclosure>)}</div>
  </div>;
}

function NativeFiles({program}:{program:Program}) {
  const files = new Map<string,NativeDefinition[]>();
  for (const def of program.definitions) {
    const list = files.get(def.file) ?? [];
    list.push(def);
    files.set(def.file,list);
  }
  return <div className="model-files">{[...files].map(([file,defs])=><div key={file}>
    <FileLink path={file}>{file.split("/").at(-1)}</FileLink>
    <div>{defs.sort((a,b)=>a.first-b.first).map(def=>
      <FileLink key={def.name + def.first} path={nativePath(def)}>{def.name}</FileLink>)}</div>
  </div>)}</div>;
}

export function Definitions({guide,owner,primary=false,focus=false}:{guide:Structure;owner:string;primary?:boolean;focus?:boolean}) {
  const {params} = useReader();
  const initial = primary ? params.get("component") : null;
  const operation = initial ? params.get("operation") : null;
  const tree = componentTree(guide);
  const [mode,choose] = useState("Map");
  const [expanded,set] = useState<string>();
  const selected = guide.components.find(c=>c.id===(initial ?? expanded)) ?? (guide.components.length===1 ? guide.components[0] : undefined);
  if (!guide.components.length && !guide.program) return null;
  const showTree = tree && mode==="Map" && primary;
  function control(c:Component,branch?:Branch) {
    const current = c===selected;
    const detail = branch?.callers.length ? "From " + branch.callers.join(", ") : c.operations.length + (c.operations.length===1?" operation":" operations");
    const content = <>
      <span><strong>{c.title}</strong>{!branch && <small>{detail}</small>}</span>
      {branch ? <small>{detail}</small> : <span>{c.purpose}</span>}
      {!branch && (current ? <ChevronUp size={14}/> : <ChevronDown size={14}/>)}
    </>;
    const title = "Inspect " + c.title;
    const cls = branch ? "component-node" : "component-line";
    if (primary) return <a className={cls} aria-label={title} aria-expanded={current}
      href={"#/dossiers/"+owner+"?view=models"+(current ? "" : "&component="+c.id)}>{content}</a>;
    return <Button className={cls} aria-label={title} aria-expanded={current} onPress={()=>set(current?undefined:c.id)}>{content}</Button>;
  }
  function branch(b:Branch):React.ReactNode {
    return <li key={b.component.id}>{control(b.component,b)}
      {!!b.children.length && <ul>{b.children.map(branch)}</ul>}
    </li>;
  }
  return <section className="model-library section">
    <div className="model-title">
      <h2>{primary ? "Executable model" : "Shared definitions"}</h2>
      {primary && tree && <Choice label="Show definitions as" options={[["Map","Map"],["List","List"]]} value={mode} onChange={choose}/>}
    </div>
    <div className="definition-panel">
      {showTree ? <div className="map-area">
        <div className="map-label"><Layers size={13}/> Calls between modeled components</div>
        <ul className="model-tree">{branch(tree)}</ul>
      </div> : guide.components.length>1 && guide.components.map(c=><div key={c.id}>
        {control(c)}
        {selected===c && <ComponentDetail key={c.id+operation} component={c} guide={guide} operation={operation ?? undefined}/>}
      </div>)}
      {selected && (showTree || guide.components.length===1) &&
        <ComponentDetail key={selected.id+operation} component={selected} guide={guide} operation={operation ?? undefined}/>}
      {initial && (!selected || operation && !selected.operations.some(op=>op.name===operation)) &&
        <p className="warn">This model definition is unavailable.</p>}
      {guide.program && !focus && (guide.components.length ?
        <Fold title={"Compiled definitions · " + guide.program.definitions.length}><NativeFiles program={guide.program}/></Fold> :
        <><div className="map-label"><Braces size={13}/> Spock definitions</div><NativeFiles program={guide.program}/></>)}
    </div>
  </section>;
}
