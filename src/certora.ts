// Read a retained Certora 8.22 report. No tool execution, cloud requests or
// inference from log messages. Unrecognized native cases stay inconclusive.
import { posix } from "node:path";
import { local, json } from "./files.ts"
import { requireThat, record, text, unique } from "./schema.ts"
import type { Rule as CertoraRule } from "./records/projects.ts"
import type { RuleResult } from "./records/receipt.ts"

function distinct(value:unknown,name:string) {
  if (value === undefined) return []
  requireThat(Array.isArray(value) && value.length, "List the selected " + name)
  const list = value.map(x => text(x,name))
  unique(list,name)
  return list
}
export const object = (x: unknown): x is Record<string,unknown> => !!x && typeof x === "object" && !Array.isArray(x);

function solidityTargets(value:Record<string,unknown>, subject:string, spec:string, files:{has(file:string):boolean}) {
  const [contract,entry,...rest] = text(value.verify,"Certora verify target").split(":");
  requireThat(contract && entry === spec && !rest.length,"The configuration must select this dossier’s CVL file");
  requireThat(Array.isArray(value.files) && value.files.length,"Expected explicit Solidity inputs");
  const filesAndNames = value.files.map(f=>text(f,"configured Solidity input").split(":"));
  requireThat(filesAndNames.every(([file,label,...rest])=>!rest.length && file.endsWith(".sol") && files.has(file)
    && (label===undefined || /^[a-zA-Z_$][\w$]*$/.test(label))),"The configured Solidity files must be in the input inventory");
  const aliases=filesAndNames.map(([file,name])=>({file,name:name ?? posix.basename(file,".sol")}));
  requireThat(aliases.some(a=>a.file===subject && a.name===contract),"The implementation must be selected by the configuration");
  return {contract,aliases};
}

function contractLinks(value:unknown, names:Set<string>) {
  const assigned = new Set<string>();
  return distinct(value,"contract link").map(link=>{
    const match=/^([a-zA-Z_$][\w$]*):([a-zA-Z_$][\w$]*|\d+)=([a-zA-Z_$][\w$]*)$/.exec(link);
    requireThat(match && names.has(match[1]) && names.has(match[3]),"Link two contracts in files with Contract:field=Contract. Check " + link);
    const [,source,field,destination]=match, key=source+":"+field;
    requireThat(!assigned.has(key),"Link each field once. Check " + key);
    assigned.add(key);
    return {link,source,field,destination};
  });
}

export const validSlot=(slot:unknown):slot is string=>typeof slot==="string" && /^(0|[1-9]\d{0,77})$/.test(slot) && BigInt(slot)<2n**256n;
const loopCount = (n:unknown): n is number => typeof n==="number" && Number.isInteger(n) && n>=1 && n<=10;

export function settingsJson(raw:string,path:string) {
  // Preserve the key in errors for rounded or fractional JSON tokens.
  try { return json(raw,path,true); }
  catch (error) {
    for (const key of ["loop_iter","hashing_length_bound","smt_timeout","solc_optimize","iterations","bytes"]) json(raw,path,key);
    throw error;
  }
}

const extra = "solc_evm_version storage_extension_harnesses optimistic_hashing hashing_length_bound parametric_contracts smt_timeout precise_bitwise_ops";
const versionName = (x:unknown):x is string => typeof x==="string" && /^[a-zA-Z][a-zA-Z0-9]*$/.test(x);
function integer(x:unknown,key:string,min=0) {
  if (x===undefined) return;
  requireThat((typeof x==="number" || typeof x==="string") && /^\d+$/.test(String(x)) &&
    Number.isSafeInteger(Number(x)) && Number(x)>=min,"Set "+key+" to a whole number of at least "+min);
  return Number(x);
}

function scope(value:Record<string,unknown>, aliases:{name:string;file:string}[]) {
  const evm=value.solc_evm_version, optimistic=value.optimistic_hashing;
  requireThat(evm===undefined || versionName(evm),"Set solc_evm_version to one EVM version name");
  requireThat(optimistic===undefined || typeof optimistic==="boolean","Set optimistic_hashing to true or false");
  requireThat(value.precise_bitwise_ops===undefined || value.precise_bitwise_ops===true,"Set precise_bitwise_ops to true or leave it out");
  const bytes=integer(value.hashing_length_bound,"hashing_length_bound") ?? (optimistic ? 224 : undefined);
  const extensions=distinct(value.storage_extension_harnesses,"storage_extension_harnesses");
  const harnesses=extensions.map(pair=>{
    const [target,name,...rest]=pair.split("="), file=aliases.find(a=>a.name===name)?.file;
    requireThat(!rest.length && file?.startsWith("certora/") && aliases.some(a=>a.name===target),
      "In storage_extension_harnesses name Contract=Harness in files with a dossier-owned harness. Check "+pair);
    return {target,name,file};
  });
  const targets=new Set(aliases.map(a=>a.name));
  for (const h of harnesses) targets.delete(h.name);
  requireThat(harnesses.every(h=>targets.has(h.target)),"A storage_extension_harnesses target cannot be a harness");
  const parametricContracts=distinct(value.parametric_contracts,"parametric_contracts");
  requireThat(parametricContracts.every(name=>targets.has(name)),"Name contracts in files for parametric_contracts");
  const settings={...(evm && {evm}),...(harnesses.length && {harnesses}),...(parametricContracts.length && {parametricContracts}),
    ...(bytes!==undefined && {hashing:{bytes,optimistic:!!optimistic}})};
  return {targets,settings:Object.keys(settings).length ? settings : undefined};
}

// Resolve contract keys to files before applying the default compiler.
export function configuration(value:unknown, subject:string, spec:string, files:{has(file:string):boolean}, path:string) {
  record(value,"files verify solc solc_map solc_optimize packages multi_assert_check rule_sanity prover_args link loop_iter optimistic_loop "+extra,path);
  const {contract,aliases}=solidityTargets(value,subject,spec,files);
  const names=new Set(aliases.map(a=>a.name));
  const {targets,settings}=scope(value,aliases);
  const multiple=!!settings || value.link!==undefined || value.solc_map!==undefined || aliases.length>1;
  if (multiple) requireThat(names.size===aliases.length,"Use distinct contract names in files");
  requireThat(targets.has(contract),"Do not verify a storage_extension_harnesses helper");
  const links=contractLinks(value.link,targets);
  // A configuration may name the compiler by its path. Only the version in the name counts.
  function compiler(x:unknown) {
    const name=typeof x==="string" ? posix.basename(x) : "";
    requireThat(/^solc-\d+\.\d+\.\d+$/.test(name),"Select a versioned solc executable");
    return name;
  }
  const fallback=value.solc===undefined ? undefined : compiler(value.solc);
  const fileFor=(key:string)=>aliases.find(a=>a.name===key || a.file===key)?.file;
  const map=new Map<string,string>();
  if (value.solc_map!==undefined) {
    record(value.solc_map);
    for (const [key,version] of Object.entries(value.solc_map)) {
      const file=fileFor(key);
      requireThat(file,"Unknown file or contract in solc_map: " + key);
      const solc=compiler(version);
      requireThat(!map.has(file) || map.get(file)===solc,"Conflicting compilers for " + file);
      map.set(file,solc);
    }
    requireThat(map.size,"List at least one compiler in solc_map");
  }
  const compilers=aliases.map(({name,file})=>{
    const solc=map.get(file) ?? fallback;
    requireThat(solc,"Select a compiler for " + file + " with solc or solc_map");
    return {file,name,solc};
  });
  const contracts=compilers.filter(c=>targets.has(c.name));
  const runs=integer(value.solc_optimize,"solc_optimize") ?? null;
  const timeout=integer(value.smt_timeout,"smt_timeout",1);
  const count=integer(value.loop_iter,"loop_iter",1);
  requireThat(count===undefined || loopCount(count),"Set loop_iter to a whole number from 1 to 10");
  requireThat(value.optimistic_loop===undefined || (typeof value.optimistic_loop==="boolean" && count!==undefined),
    "Set optimistic_loop to true or false together with loop_iter");
  const loop=count===undefined ? undefined : {iterations:count,optimistic:value.optimistic_loop===true};
  if (value.packages !== undefined) {
    requireThat(Array.isArray(value.packages) && value.packages.every(p=>typeof p==="string" &&
      /^[\w@./-]+=[\w@./-]+$/.test(p) && !!local(p.split("=")[1].replace(/^\.\//,""))),"Use project-relative package mappings");
  }
  requireThat(value.rule_sanity === "basic" && value.multi_assert_check === true,
    "The local profile requires basic rule sanity and separate assertions");
  if (value.prover_args!==undefined) {
    requireThat(Array.isArray(value.prover_args),"Expected a list of prover_args");
    for (const arg of value.prover_args) requireThat(typeof arg==="string" &&
      (/^-(?:mediumTimeout [1-9]\d*|(?:depth|sanityDepth) \d+)$/.test(arg) && Number(arg.split(" ")[1])<=2147483647 ||
      arg==="-smt_groundQuantifiers false"),"Unsupported prover_args entry: "+JSON.stringify(arg));
  }
  // The 8.22 client leaves false flags out of run.conf.
  return {contract,contracts,compilers,links,loop,multiple,runs,fallback,fileFor,settings,normalized:{...value,...fallback && {solc:fallback},
    ...value.solc_map!==undefined && {solc_map:Object.fromEntries(Object.entries(value.solc_map as Record<string,unknown>).map(([key,x])=>[key,compiler(x)]))},solc_optimize:runs,
    smt_timeout:timeout,loop_iter:count,optimistic_hashing:value.optimistic_hashing===true,...value.precise_bitwise_ops===true && {precise_bitwise_ops:true},
    hashing_length_bound:settings?.hashing?.bytes,...(loop && {optimistic_loop:loop.optimistic})}};
}

type CertoraDetail = {
  base?: string;
  methods?: { method:string; selected:boolean; reported:string[]; ownRequirements?:true }[];
  reasons: string[];
};
type Verdict = RuleResult["result"]
const baseKey = "Induction base: After the constructor";
const stepKey = "Induction step: after external (non-view) methods";
// A method with its own preserved block appears in the second group.
const ownRequirements:Record<string,boolean> = {"Using general requirements":false,"Using specific requirements":true};

function unresolved(value:unknown) {
  if (value === "TIMEOUT") return "Solver timeout";
  if (value === "SANITY_FAIL") return "Sanity check failed";
  return value === undefined ? "Missing result" : "Unrecognized result";
}

// Keep the complete native selection together. A matched subset can explain
// an incomplete run but cannot earn a separate verdict.
export function inspectOutcome(raw:unknown, rule:CertoraRule):{ outcome:Verdict; detail?:CertoraDetail } {
  if (raw === undefined) return {outcome:"missing",detail:{reasons:["No result for this declaration."]}};
  if (raw === "FAIL") return {outcome:"violated"};
  if (!object(raw)) {
    if (raw === "SUCCESS" && rule.kind === "rule" && !rule.methods) return {outcome:"verified"};
    return {outcome:"inconclusive",detail:{reasons:[raw === "SUCCESS" ?
      "A single result cannot establish the selected cases." : unresolved(raw)]}};
  }

  const reasons = new Set<string>();
  const detail:CertoraDetail = {reasons:[]};
  const selected = rule.methods ?? [];
  if (!selected.length) return {outcome:"inconclusive",detail:{reasons:["No method selection for these results."]}};
  let groups:{cases:unknown;own:boolean}[] = [{cases:raw,own:false}];
  let failed = false;
  if (rule.kind === "invariant") {
    const base = raw[baseKey], step = raw[stepKey];
    detail.base = base === "SUCCESS" || base === "FAIL" ? base : unresolved(base);
    if (base !== "SUCCESS") reasons.add("Constructor · " + detail.base);
    failed = base === "FAIL" || step === "FAIL";
    if (!object(step)) reasons.add("Preservation · " + (step === "FAIL" ? "FAIL" : unresolved(step)));
    const known = object(step) ? Object.keys(step).filter(key=>Object.hasOwn(ownRequirements,key)) : [];
    if (Object.keys(raw).length !== 2 || (object(step) && known.length !== Object.keys(step).length)) {
      reasons.add("Incomplete or unrecognized induction structure.");
    }
    groups = object(step) ? known.map(key=>({cases:step[key],own:ownRequirements[key]})) : [];
    if (object(step) && !groups.length) reasons.add("Missing or unrecognized method groups.");
  }
  const reported = new Map<string,string[]>(selected.map(m=>[m,[]]));
  const separate = new Set<string>();
  for (const {cases,own} of groups) {
    if (!object(cases) || !Object.keys(cases).length) { reasons.add("Missing or unrecognized method groups."); continue; }
    for (const [outcome, group] of Object.entries(cases)) {
      const label = outcome === "SUCCESS" || outcome === "FAIL" ? outcome : unresolved(outcome);
      if (outcome !== "SUCCESS" && outcome !== "FAIL") reasons.add(label);
      if (!Array.isArray(group) || !group.length) { reasons.add("Malformed method group."); continue; }
      for (const method of group) {
        if (typeof method !== "string" || !method.trim()) { reasons.add("Malformed method name."); continue; }
        if (!reported.has(method)) {
          reasons.add("Unexpected method · " + method);
          reported.set(method,[]);
        }
        const occurrences = reported.get(method)!;
        if (occurrences.length) reasons.add("Repeated method · " + method);
        occurrences.push(label);
        if (own) separate.add(method);
      }
    }
  }
  if (groups.some(g=>object(g.cases))) {
    for (const method of selected) if (!reported.get(method)!.length) reasons.add("Missing method · " + method);
    if (!reasons.size && [...reported.values()].some(values=>values.includes("FAIL"))) failed = true;
  }
  detail.methods = [...reported].map(([method,values])=>({method,selected:selected.includes(method),reported:values,
    ...(separate.has(method) && {ownRequirements:true})}));
  detail.reasons = [...reasons];
  return {outcome:failed ? "violated" : reasons.size ? "inconclusive" : "verified",detail};
}
