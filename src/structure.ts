import type { NativeDefinition } from "./definitions.ts";
import type { NativeModel } from "./native.ts";
import type { CheckView, DossierView, Example, Support } from "./types.ts";

// The guide is an author's interpretation. Only the compiled inventory can
// supply source coordinates, parameter types and static call relationships.
export type Step = { title:string; detail?:string; via?:string; branch?:string; checks?:string[] };
export type Operation = {
  name:string; title:string; condition?:string; effect:string; refusal?:string;
  steps?:Step[]; sections?:string[]; support?:Support[];
};
export type Component = {
  id:string; title:string; purpose:string; source:string; type?:string;
  state?:Record<string,string>; operations:Operation[];
};
export type Interpretation = {
  title:string; detail?:string; example?:Omit<Example,"propositions">;
};
export type Environment = {
  id:string; title:string; spec:string; next:string;
  kind:"sequence"|"comparison"|"exploration"|"calculation";
  start:string; inputs?:Record<string,string>; steps:Step[]; retains:string; limits:string;
  checks:Record<string,Interpretation>;
};
export type Guide = { components:Component[]; environments:Environment[] };
export type ProgramUse = { input:string; definitions:number[]; expressions?:NativeModel["expressions"] };
export type Program = { definitions:NativeDefinition[]; uses:Record<string,ProgramUse> };
export type Structure = Guide & { program?:Program; issues?:Record<string,string> };
export const symbol = (c:Component, op:Operation) => c.type ? c.type + "::" + op.name : op.name;
export const localKey = (check:CheckView) => check.address.slice(check.address.indexOf("/") + 1);
export function modelPath(address:string) {
  const match = /^([^/]+)\/models\/spock\/(components|environments)\/([^/]+)(?:\/([^/]+))?$/.exec(address);
  return match && {owner:match[1],kind:match[2],id:match[3],operation:match[4]};
}
export function modelAddress(owner:string, kind:"components"|"environments", id:string) {
  return owner + "/models/spock/" + kind + "/" + id;
}

export function operationAt(guide:Guide, ref:string) {
  const [id,name] = ref.split("/");
  const component = guide.components.find(c=>c.id===id);
  const operation = component?.operations.find(o=>o.name===name);
  return component && operation ? {component,operation} : undefined;
}

// Small compiled programs often share the very same definitions. A selected
// view must neither leak sibling environments nor leave dangling call IDs.
export function pickProgram(program:Program, keys:Set<string>):Program | undefined {
  const uses = Object.entries(program.uses).filter(([key])=>keys.has(key));
  if (!uses.length) return;
  const ids = [...new Set(uses.flatMap(([,use])=>use.definitions))];
  const map = new Map(ids.map((id,i)=>[id,i]));
  const local = (id:number) => map.get(id)!;
  return {
    definitions:ids.map(id=>{
      const def = program.definitions[id];
      return def.kind === "struct" ? def : {...def,calls:def.calls.map(local)};
    }),
    uses:Object.fromEntries(uses.map(([key,use])=>[key,{...use,definitions:use.definitions.map(local)}])),
  };
}

export function selectStructure(book:Structure, keys:Set<string>, sections:string[] = [], always?:string) {
  const needed = new Set<string>();
  if (always) needed.add(always);
  function path(steps?:Step[]) {
    return steps?.flatMap(s=>{
      const checks = s.checks?.filter(k=>keys.has(k));
      if (checks && !checks.length) return [];
      if (s.via) needed.add(s.via);
      return [checks ? {...s,checks} : s];
    });
  }
  const environments = book.environments.flatMap(e=>{
    const checks = Object.fromEntries(Object.entries(e.checks).filter(([key])=>keys.has(key)));
    return Object.keys(checks).length ? [{...e,checks,steps:path(e.steps)!}] : [];
  });
  for (const c of book.components) for (const op of c.operations) {
    if (op.sections?.some(s=>sections.includes(s)) || always === c.id) needed.add(c.id + "/" + op.name);
  }
  for (const ref of needed) path(operationAt(book,ref)?.operation.steps);
  const components = book.components.flatMap(c=>{
    const operations = c.operations.filter(o=>needed.has(c.id + "/" + o.name));
    return operations.length ? [{...c,operations}] : [];
  });
  const issues = Object.entries(book.issues ?? {}).filter(([key])=>keys.has(key) || key === "*");
  const program = book.program && pickProgram(book.program,keys);
  return {components,environments,...(program && {program}),...(issues.length && {issues:Object.fromEntries(issues)})};
}

export function scopedModels(d:DossierView, section?:boolean):DossierView {
  if (!d.models) return d;
  const keys = new Set(d.modules.flatMap(m=>m.behaviors.flatMap(b=>b.checks.map(localKey))));
  const models = selectStructure(d.models,keys,section ? d.modules.map(m=>m.id) : []);
  return {...d,models};
}

// A common transition name is insufficient. Preserve different observations,
// bounds, initializers, selected inputs and termination policies. A group is
// for reading only, never a claim that two models are equivalent.
export function environmentKey(c:CheckView) {
  const n = c.freshness === "current" && c.result?.native;
  if (!n || n.truncated) return c.address;
  return JSON.stringify([c.spec,c.extension,c.mode ?? "check",c.scope,c.snapshot,c.mapping,c.trace,c.startTrace,
    c.bind,c.maxStates ?? 100000,c.assumptions,n.init,n.next,n.terminal,n.deadlock,n.fields,n.actions,n.assumptions,n.constants]);
}

export function environments<T extends {check:CheckView}>(entries:T[], guide?:Structure) {
  const groups = new Map<string,{description?:Environment;entries:T[];issue?:string}>();
  for (const entry of entries) {
    const c = entry.check;
    const key = localKey(c);
    const description = guide?.environments.find(e=>Object.hasOwn(e.checks,key));
    const issue = guide?.issues?.[key] ?? guide?.issues?.["*"];
    const id = JSON.stringify([description?.id,environmentKey(c),issue && key]);
    const group = groups.get(id) ?? {description,entries:[],issue};
    group.entries.push(entry);
    groups.set(id,group);
  }
  return [...groups.values()];
}

// A definition can occur in setup as well as in the next action. Keep its
// static references distinct from the steps an author chose to explain.
export function compiled(program:Program|undefined, c:Component, op?:Operation) {
  const name = op ? symbol(c,op) : c.type;
  return program?.definitions.find(def=>def.file === c.source && def.name === name &&
    (op ? def.kind !== "struct" : def.kind === "struct"));
}

export function modelSelection(book:Structure, target:NonNullable<ReturnType<typeof modelPath>>) {
  const {kind,id,operation} = target;
  if (kind === "environments") {
    const e = book.environments.find(group=>group.id===id);
    if (operation || !e) return;
    return selectStructure(book,new Set(Object.keys(e.checks)));
  }
  const component = book.components.find(c=>c.id===id);
  if (!component || operation && !component.operations.some(op=>op.name===operation)) return;
  const ref = id + (operation ? "/" + operation : "");
  const keys = new Set<string>();
  for (const e of book.environments) for (const step of e.steps) {
    if (step.via === ref || step.via?.startsWith(ref + "/")) {
      for (const key of step.checks ?? Object.keys(e.checks)) keys.add(key);
    }
  }
  // A helper might occur only in a nested call. Its compiled callers
  // are useful even when a sequence intentionally skips that detail.
  if (book.program) {
    const ids = component.operations.filter(o=>!operation || o.name===operation).flatMap(op=>{
      const def = compiled(book.program,component,op);
      return def ? [book.program!.definitions.indexOf(def)] : [];
    });
    for (const [key,use] of Object.entries(book.program.uses))
      if (ids.some(id=>use.definitions.includes(id))) keys.add(key);
  }
  return selectStructure(book,keys,[],ref);
}

export function structure(catalog:import("./types.ts").Catalog) {
  const dossiers = catalog.dossiers.map(d=>{
    const entries = d.modules.flatMap(m=>m.behaviors.flatMap(b=>b.checks.map(check=>({check}))));
    const selections = environments(entries,d.models).map(({description,entries,issue})=>{
      const c = entries[0].check, n = c.freshness === "current" ? c.result?.native : undefined;
      return {
        environment:description?.id,issue,spec:c.spec,extension:c.extension,
        init:n?.init,next:n?.next,terminal:n?.terminal,deadlock:n?.deadlock,fields:n?.fields,
        actions:n?.actions,constants:n?.constants,assumptions:n?.assumptions,mode:c.mode ?? "check",
        maxStates:c.mode === "prove" ? undefined : c.maxStates ?? 100000,snapshot:c.snapshot,mapping:c.mapping,
        start:c.start,checks:entries.map(({check})=>({
          address:check.address,model:check.model,title:check.title,
          status:check.freshness === "current" ? check.result?.status : check.freshness,
          applicability:check.applicability.status,properties:check.freshness === "current" ? check.result?.native?.properties : undefined,
        })),
      };
    });
    const consumers = new Set(d.modules.flatMap(m=>m.behaviors.flatMap(b=>[
      b.address,...b.checks.map(c=>c.address),...b.propositions?.map(p=>b.address+"/propositions/"+p.id) ?? [],
    ])));
    for (const c of d.models?.components ?? []) for (const op of c.operations)
      consumers.add(modelAddress(d.id,"components",c.id)+"/"+op.name);
    const theorems = catalog.evidence?.flatMap(f=>f.kind === "theorem" &&
      (f.owner===d.id || f.usedBy.some(a=>consumers.has(a))) ?
      [{address:f.address,title:f.title,statement:f.statement,status:f.status,declaration:f.declaration,
        assumptions:f.assumptions,limits:f.limits}] : []);
    return {id:d.id,...d.models,selections,...(theorems?.length && {theorems})};
  });
  return {dossiers};
}

export function structureText(report:ReturnType<typeof structure>) {
  return report.dossiers.flatMap(d=>[
    d.id,
    ...Object.values(d.issues ?? {}).map(s=>"  Review  " + s),
    ...(d.components ?? []).flatMap(c=>[
      "  " + modelAddress(d.id,"components",c.id) + "  " + c.title + "  " + c.source,
      "    " + c.purpose,
      ...c.operations.map(op=>{
        const def = compiled(d.program,c,op);
        return "    " + symbol(c,op) + (def ? "  L" + def.first + "–" + def.last : "") + "  " + op.effect;
      }),
    ]),
    ...(!d.components?.length ? (d.program?.definitions ?? []).map(def=>"  " + def.name + "  " + def.file + "#L" + def.first) : []),
    ...(d.theorems ?? []).map(t=>"  " + t.address + "  " + t.declaration + "  " + t.status + "  " + t.statement),
    ...d.selections.flatMap(g=>{
      const e = d.environments?.find(e=>e.id===g.environment);
      return [
        "  " + (e && !g.issue ? e.title + "  " : "") + [g.init,g.next,g.terminal].filter(Boolean).join(" → "),
        ...(e && !g.issue ? ["    " + e.start,
          ...Object.entries(e.inputs ?? {}).map(([name,value])=>"    " + name + "  " + value),
          ...e.steps.map(s=>"    " + (s.branch ? s.branch + " · " : "") + s.title + (s.via ? " · " + s.via : "")),
          "    Retained state  " + e.retains,"    Limits  " + e.limits] : []),
        ...g.checks.map(c=>"    " + c.address + "  " + c.status + "  " + c.title),
      ];
    }),
  ]).join("\n") || "No dossier selections.";
}
