import { existsSync } from "node:fs";
import { posix } from "node:path";
import { digest, json, pretty, read, replace, resolveFile } from "./files.ts";
import type { Plan } from "./inputs.ts";
import { validDefinitions, validExpressions, type NativeModel } from "./native.ts";
import { validateExample } from "./passages.ts";
import { distinct, heading, input, record, requireThat, rows, support, terms, text } from "./schema.ts";
import { useEvidence, type EvidencePlan } from "./evidence.ts";
import { version } from "./spock.ts";
import { environmentKey, localKey, modelAddress, pickProgram, symbol, type Guide, type Program, type Structure } from "./structure.ts";
import type { CheckView, DossierView } from "./types.ts";

const keysOf = (d:DossierView) => new Map(d.modules.flatMap(m=>m.behaviors.flatMap(b=>b.checks.map(c=>[localKey(c),c] as const))));
const inventory = (d:DossierView) => posix.join(posix.dirname(d.manifest!), "results/models.json");
const identifier = (name:unknown) => {
  const value = text(name,"native name");
  requireThat(/^[A-Za-z_]\w*$/.test(value),"Invalid native name " + value);
  return value;
};

function authored(d:DossierView, value:unknown, keys:Map<string,CheckView>, files:Set<string>):Guide {
  record(value,"version components environments");
  requireThat(value.version === 1,"Expected models version 1");
  const components = rows(value.components ?? [],"component",true);
  const environments = rows(value.environments ?? [],"environment",true);
  requireThat(components.length || environments.length,"Expected components or environments");
  const operations = new Set<string>(), names = new Set<string>(), leads = new Set<string>();
  function steps(list:unknown, checks?:string[], comparison=false) {
    requireThat(Array.isArray(list) && list.length,"Expected a nonempty sequence or set of choices");
    const branches = new Set<string>();
    let lastBranch:string|undefined;
    for (const s of list) {
      record(s,comparison ? "title detail via checks branch" : checks ? "title detail via checks" : "title detail via");
      if (s.branch !== undefined) {
        const name = text(s.branch,"branch");
        requireThat(!branches.has(name) || lastBranch===name,"Keep the steps of each branch together");
        branches.add(name);
        lastBranch = name;
      } else requireThat(!branches.size,"Put common steps before branches");
      heading(s.title,"step");
      if (s.detail !== undefined) text(s.detail,"step detail");
      if (s.via !== undefined) requireThat(operations.has(text(s.via,"operation reference")),"Unknown operation " + s.via);
      if (s.checks !== undefined) for (const key of distinct(s.checks,"step check"))
        requireThat(checks?.includes(key),"Step cites a check outside its environment " + key);
    }
  }
  for (const c of components) {
    record(c,"id title purpose source type state operations");
    text(c.purpose,"purpose");
    const file = input(text(c.source,"model source"));
    requireThat(file.endsWith(".spock") && files.has(file),"Expected a Spock source in this dossier's inputs: " + file);
    if (c.type !== undefined) identifier(c.type);
    terms(c.state);
    requireThat(Array.isArray(c.operations) && c.operations.length,"Expected operations on " + c.id);
    for (const op of c.operations) {
      record(op,"name title condition effect refusal steps sections support");
      support(op.support);
      const name = identifier(op.name);
      const ref = file + "#" + (c.type ? c.type + "::" : "") + name;
      requireThat(!names.has(ref),"Duplicate native operation " + ref);
      names.add(ref);
      operations.add(c.id + "/" + name);
      heading(op.title,"operation");
      text(op.effect,"effect");
      for (const k of ["condition","refusal"]) if (op[k] !== undefined) text(op[k],k);
      for (const id of distinct(op.sections,"section",false)) {
        requireThat(d.modules.some(m=>m.id === id),"Unknown section " + id);
        requireThat(!leads.has(id),"Choose one primary operation for " + id);
        leads.add(id);
      }
    }
  }
  for (const c of components) for (const op of c.operations as {steps?:unknown}[]) {
    if (op.steps !== undefined) steps(op.steps);
  }
  const used = new Set<string>();
  for (const e of environments) {
    record(e,"id title spec next kind start inputs steps retains limits checks");
    requireThat(["sequence","comparison","exploration","calculation"].includes(text(e.kind,"environment kind")),
      "Expected sequence, comparison, exploration or calculation");
    for (const k of ["start","retains","limits","next"]) text(e[k],k);
    terms(e.inputs);
    const path = input(text(e.spec,"spec"));
    record(e.checks);
    const members = Object.keys(e.checks);
    requireThat(members.length,"Expected checks for " + e.id);
    for (const [key,detail] of Object.entries(e.checks)) {
      const c = keys.get(key);
      requireThat(c,"Unknown check " + key);
      requireThat(c.spec === path,"Different Spock file for " + key);
      requireThat(!used.has(key),"Check appears in two environments: " + key);
      used.add(key);
      record(detail,"title detail example");
      heading(detail.title,"property title");
      if (detail.detail !== undefined) text(detail.detail,"property detail");
      if (detail.example !== undefined) validateExample(detail.example);
    }
    steps(e.steps,members,e.kind === "comparison");
    for (const key of members) requireThat((e.steps as {checks?:string[]}[]).some(s=>!s.checks || s.checks.includes(key)),
      "No relevant step for " + key);
  }
  return {components,environments} as Guide;
}

// Explicit capture lowers the isolated, bound programs. It never searches,
// writes a check result, or grants a review. Keep definitions once per owner.
export function captureModels(root:string, d:DossierView, plans:Map<string,Plan>,
  inspect:(p:Plan)=>NativeModel|undefined, dryRun:boolean) {
  const path = inventory(d);
  const keys = keysOf(d);
  if (!keys.size) throw new Error("No Spock selections in " + d.id);
  const info = {path,checks:keys.size,dryRun};
  if (dryRun) return info;
  const program:Program = {definitions:[],uses:{}};
  const ids = new Map<string,number>();
  for (const [key,c] of keys) {
    const plan = plans.get(c.address)!;
    const native = inspect(plan);
    if (!native?.definitions) throw new Error("No compiler inventory for " + c.address + ". " +
      (plan.problem ?? plan.blocked ?? "Inspect the native selection. The existing inventory was preserved."));
    const local = native.definitions.map(def=>{
      const id = [def.file,def.name,def.kind,def.first,def.last].join("#");
      if (!ids.has(id)) ids.set(id,ids.size);
      return ids.get(id)!;
    });
    native.definitions.forEach((entry,i)=>{
      const def = entry.kind === "struct" ? entry : {...entry,calls:entry.calls.map(n=>local[n])};
      const row = program.definitions[local[i]];
      if (row && digest(row)!==digest(def)) throw new Error("Incompatible compiled definitions for " + def.file + "#" + def.name);
      program.definitions[local[i]] = def;
    });
    program.uses[key] = {input:plan.digest,definitions:local,expressions:native.expressions};
  }
  const body = {version:1,owner:d.id,spock:version,program};
  replace(root,path,pretty({...body,checksum:digest(body)}));
  return {...info,definitions:program.definitions.length};
}

// A removed selection, changed import or broken cache cannot make the
// corresponding code available as current through the inspector.
export function readModels(root:string, d:DossierView, plans:Map<string,Plan>, facts:Map<string,EvidencePlan>) {
  const file = posix.join(posix.dirname(d.manifest!), "spock/models.json");
  const captured = inventory(d);
  const hasGuide = existsSync(resolveFile(root,file)), hasProgram = existsSync(resolveFile(root,captured));
  if (!hasGuide && !hasProgram) return;
  const keys = keysOf(d);
  const files = new Set([...keys.values()].flatMap(c=>{
    const p = plans.get(c.address)!;
    return [c.spec,c.extension,...p.files.keys(),...Object.keys(c.result?.inputs ?? {}).filter(k=>k.startsWith("file:")).map(k=>k.slice(5))];
  }).filter((s):s is string=>!!s));
  const guide:Structure = {components:[],environments:[]};
  if (hasGuide) try {
    Object.assign(guide,authored(d,json(read(root,file),file),keys,files));
    for (const c of guide.components) for (const op of c.operations) if (op.support) {
      for (const link of op.support) {
        const f = facts.get(link.record)?.view;
        requireThat(f?.owner===d.id && f.kind==="theorem","Expected a theorem in this dossier: " + link.record);
      }
      // Context for the operation. Only an explicit check or behavior
      // support link can make a result's applicability depend on this.
      useEvidence(facts,modelAddress(d.id,"components",c.id)+"/"+op.name,op.support);
    }
  }
  catch (err) { throw new Error(file + ": " + (err instanceof Error ? err.message : String(err))); }
  const issues:Record<string,string> = Object.create(null);
  if (hasProgram) try {
    const {checksum,...body} = json(read(root,captured),captured) as {version:number;owner:string;spock:string;program:Program;checksum:string};
    const {program} = body;
    requireThat(body.version === 1 && body.owner === d.id && body.spock === version && checksum === digest(body) &&
      validDefinitions(program.definitions),"Compiler inventory changed or unreadable");
    record(program.uses);
    const current = new Set<string>();
    for (const [key,c] of keys) {
      const plan = plans.get(c.address)!, use = program.uses[key];
      if (!use || use.input !== plan.digest || plan.problem || plan.blocked) {
        issues[key] = "Refresh the compiler inventory for " + key;
        continue;
      }
      requireThat(Array.isArray(use.definitions) && use.definitions.length &&
        (use.expressions === undefined || validExpressions(use.expressions)),"Invalid selection " + key);
      const ids = new Set(use.definitions);
      for (const id of ids) {
        const def = program.definitions[id];
        requireThat(Number.isSafeInteger(id) && def && plan.files.has(def.file) &&
          (def.kind === "struct" || def.calls.every(n=>ids.has(n))),"Unknown definition for " + key);
      }
      current.add(key);
    }
    guide.program = pickProgram(program,current);
  } catch (err) {
    issues["*"] = "Compiler inventory unavailable. " + (err instanceof Error ? err.message : String(err));
  }
  for (const e of guide.environments) {
    const rows = Object.keys(e.checks).map(k=>keys.get(k)!);
    const active = rows.filter(c=>c.freshness === "current" && c.result?.native && !c.result.native.truncated);
    const split = new Set(active.map(environmentKey)).size > 1;
    for (const c of rows) {
      const key = localKey(c);
      if (!active.includes(c)) issues[key] = "Current Spock settings unavailable for " + key;
      else if (c.result?.native?.next !== e.next || split) issues[key] = "Review the execution settings for " + key;
      const ids = guide.program?.uses[key]?.definitions;
      if (ids) for (const s of e.steps) {
        if (!s.via || (s.checks && !s.checks.includes(key))) continue;
        const [id,name] = s.via.split("/");
        const component = guide.components.find(d=>d.id===id)!;
        const op = component.operations.find(o=>o.name===name)!;
        if (!ids.some(i=>{
          const def = guide.program!.definitions[i];
          return def.kind !== "struct" && def.file === component.source && def.name === symbol(component,op);
        })) issues[key] = "Check the reference to " + s.via + " in " + key;
      }
    }
  }
  if (Object.keys(issues).length) guide.issues = issues;
  d.models = guide;
}
