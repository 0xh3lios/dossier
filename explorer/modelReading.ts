import { compiled, localKey, modelSelection, selectStructure, type Component, type Environment, type Structure } from "../src/structure.ts";
import type { CheckView } from "../src/types.ts";
import type { Selection } from "./Applications.tsx";
import { modelPaths } from "./evidence.ts";
import { modelStatus } from "./reader.ts";
import { currentModel } from "./views.ts";

export function modelScope({d,whole,level,rows,sectionId}:Selection, target?:string|null) {
  if (d.models && target) {
    const group = d.models.environments.find(e=>e.id===target);
    return group && selectStructure(d.models,new Set(Object.keys(group.checks)));
  }
  if (!d.models || whole) return d.models;
  return selectStructure(d.models,new Set(rows.flatMap(b=>b.checks.map(localKey))),
    level === "section" && sectionId ? [sectionId] : []);
}

// Keep the map as orientation. Restrict the evidence underneath it to
// checks that actually cite or compile the selected operation.
export function definitionFocus(book:Structure|undefined,owner:string,component:string,operation?:string) {
  const path = book && modelSelection(book,{owner,kind:"components",id:component,operation:operation ?? ""});
  const keys = new Set([...(path?.environments ?? []).flatMap(e=>Object.keys(e.checks)),...Object.keys(path?.program?.uses ?? {})]);
  const subject = book?.components.find(c=>c.id===component);
  const operations = subject?.operations.filter(op=>!operation || op.name===operation) ?? [];
  const proofs = new Set(operations.flatMap(op=>op.support?.map(s=>s.record) ?? []));
  const title = operation ? operations[0]?.title : subject?.title;
  return {keys,proofs,title};
}

export const method = {sequence:"Fixed sequence",comparison:"Compared cases",exploration:"Action choices",calculation:"Calculation"};

export type Branch = {component:Component; children:Branch[]; callers:string[]};
// Only draw the component graph when it really is a small tree. Do not
// invent a root, hide a cycle or connect unrelated nodes to accommodate it.
export function componentTree(guide:Structure) {
  const {components,program} = guide;
  if (!program || components.length < 2 || components.length > 9) return;
  const names = new Map<number,Component>();
  for (const c of components) for (const op of c.operations) {
    const def = compiled(program,c,op);
    if (!def || def.kind==="struct" || names.has(program.definitions.indexOf(def))) return;
    names.set(program.definitions.indexOf(def),c);
  }
  const byId = new Map(components.map((component):[string,Branch]=>[component.id,{component,children:[],callers:[]}]));
  const parents = new Map<string,string>();
  for (const c of components) for (const op of c.operations) {
    const def = compiled(program,c,op);
    if (!def || def.kind === "struct") continue;
    for (const call of def.calls) {
      const target = names.get(call);
      if (!target || target === c) continue;
      const parent = parents.get(target.id);
      if (parent && parent !== c.id) return;
      const node = byId.get(target.id)!;
      if (!parent) byId.get(c.id)!.children.push(node);
      parents.set(target.id,c.id);
      if (!node.callers.includes(op.title)) node.callers.push(op.title);
    }
  }
  const roots = [...byId.values()].filter(n=>!parents.has(n.component.id));
  if (roots.length !== 1) return;
  const count = (n:Branch,level:number):number => level>3 ? 0 : 1+n.children.reduce((v,c)=>v+count(c,level+1),0);
  if (count(roots[0],1) !== components.length) return;
  return roots[0];
}

export function propertyReading(c:CheckView) {
  const native = currentModel(c);
  const status = modelStatus(c);
  const properties = native?.properties ?? [];
  const witnesses = c.freshness === "current" && c.result ? modelPaths(c.result)
    .filter(p=>p.title.startsWith("Model witness · ")).map(p=>p.title.slice("Model witness · ".length)) : [];
  const only = properties.length === 1 && !native?.truncated ? properties[0] : undefined;
  const witness = (!c.mode || c.mode==="check") && only && only.kind === "temporal" && status === "holds" && witnesses.includes(only.name) &&
    Array.isArray(c.result?.report.witnesses) && c.result.report.witnesses.some(w=>
      w?.name === only.name && w.kind === "reachability" && Array.isArray(w.trace) && w.trace.length);
  const kind = witness ? "Reachability" : c.mode === "trace" ? "Trace" : c.mode === "prove" ? "Induction"
    : only ? only.kind[0].toUpperCase() + only.kind.slice(1)
    : properties.length > 1 ? properties.length + " properties" : "Spock check";
  return {kind,status,witness:!!witness,properties,witnesses};
}

export function interpretation(guide:Structure|undefined,c:CheckView) {
  const key = localKey(c);
  const environment = guide?.environments.find(e=>Object.hasOwn(e.checks,key));
  const issue = guide?.issues?.[key] ?? guide?.issues?.["*"];
  return {environment,issue,reading:!issue ? environment?.checks[key] : undefined};
}

export function selectedEnvironment(e:Environment,keys:Set<string>) {
  return {...e,steps:e.steps.filter(s=>!s.checks || s.checks.some(k=>keys.has(k)))};
}

// A comparison may have a common prefix. Never draw an arrow between
// alternative continuations, even if only one step of each is in scope.
export function scenario(e:Environment) {
  const shared = e.steps.filter(s=>!s.branch);
  const paths = new Map<string,Environment["steps"]>();
  for (const step of e.steps) if (step.branch) {
    const path = paths.get(step.branch) ?? [];
    path.push(step);
    paths.set(step.branch,path);
  }
  return {shared,paths:[...paths]};
}

export function modelTerms(guide:Structure|undefined,c:CheckView) {
  const key = localKey(c);
  const {environment:e,reading,issue} = interpretation(guide,c);
  const program = guide?.program;
  const definitions = program?.uses[key]?.definitions.map(i=>program.definitions[i].name) ?? [];
  if (!e || issue) return definitions;
  return [e.title,e.kind,e.next,e.start,e.limits,e.retains,reading?.title,reading?.detail,
    ...Object.entries(e.inputs ?? {}).flat(),...definitions,
    ...selectedEnvironment(e,new Set([key])).steps.flatMap(s=>[s.title,s.via,s.detail,s.branch])];
}
