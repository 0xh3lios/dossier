// Retain the narrow local 8.22 Solidity profile. No subprocess, replay of
// rerun.sh, compiler discovery or connection to a verification service.
import { isUtf8 } from "node:buffer";
import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, posix, resolve } from "node:path";
import { hash, savedCertora, selectionHash } from "./certora.ts";
import { digest, json, local, pretty, read, replace, resolveFile, rootPath, write } from "./files.ts";
import { record, requireThat, text } from "./schema.ts";
import { resolveSource } from "./sources.ts";
import type { CertoraBuild, CertoraView, DossierView } from "./types.ts";

type Options = {from?: string; out?: string; dryRun?: boolean};
type Inputs = Map<string, {path:string; contents:string}>;
type Obj = Record<string,unknown>;
type Project = {
  action:"inspect"|"stage"|"retain"; selection:string; source:string; revision:string;
  config:string; spec:string; files:{file:string;path:string}[]; rules:string[]; dryRun:boolean;
  folder?:string; report?:string; inputs?:string; build?:CertoraBuild;
  comparison?:{previousRuntimeHash:string;runtimeMatches:boolean;settingsMatch:boolean;reportMatches:boolean};
  outcomes?:Pick<CertoraView["rules"][number],"name"|"outcome"|"issues"|"detail">[];
};

// Only fixed names below may contain hidden segments. Names from the project
// are validated as workspace paths before use. Reject links throughout.
function nativeFiles(root:string) {
  let budget = 192 * 1024 * 1024;
  function pathOf(name:string) {
    let path = root;
    for (const part of name.split("/")) {
      path = join(path,part);
      requireThat(!lstatSync(path).isSymbolicLink(),"Unexpected link in Certora output: " + name);
    }
    return path;
  }
  function raw(name:string) {
    const path = pathOf(name);
    const stat = lstatSync(path);
    requireThat(stat.isFile() && (budget -= stat.size) >= 0,"Invalid or oversized Certora file: " + name);
    const buf = readFileSync(path);
    requireThat(isUtf8(buf),"Expected UTF-8 in " + name);
    return buf.toString();
  }
  function data(name:string) {
    const obj = json(raw(name),name);
    record(obj);
    return obj;
  }
  const scene = "inputs/.certora_sources/";
  function compare(inputs:Inputs, spec:string) {
    const before = scene + ".pre_autofinders.0/";
    const generated = ".0_" + posix.basename(spec) + ".spec";
    const list = (prefix:string) => {
      const dir = pathOf(prefix.slice(0,-1));
      const names = new Set<string>();
      let remaining = 2048;
      function contents(path:string, depth:number) {
        requireThat(depth <= 24,"Certora input tree too deep");
        for (const item of readdirSync(join(dir,path),{withFileTypes:true})) {
          requireThat(--remaining >= 0,"Certora input tree too large");
          const key = path + item.name;
          if (item.isDirectory()) contents(key + "/",depth+1);
          else {
            requireThat(item.isFile(),"Expected regular Certora input " + key);
            if (key !== "run.conf" && key !== generated) names.add(local(key));
          }
        }
      }
      contents("",0);
      return names;
    };
    const names = list(before);
    requireThat(names.size === inputs.size && [...inputs.keys()].every(k=>names.has(k)),
      "Native files differ from the declared implementation and dossier project");
    for (const [file,entry] of inputs) {
      requireThat(raw(before + file) === entry.contents, "Run used different bytes for " + file);
    }
    requireThat(raw(scene + spec) === inputs.get(spec)!.contents &&
      raw(scene + generated) === inputs.get(spec)!.contents, "The effective CVL differs from the dossier specification");
  }
  return {raw,data,compare,scene};
}

function configuration(value:unknown, subject:string, spec:string, files:Inputs) {
  record(value,"files verify solc solc_optimize packages multi_assert_check rule_sanity prover_args");
  const [contract,entry,...rest] = text(value.verify,"verify").split(":");
  requireThat(contract && entry === spec && !rest.length,"The configuration must select the dossier specification");
  requireThat(Array.isArray(value.files) && value.files.length,"List the Solidity files");
  const aliases = value.files.map(item=>text(item,"Solidity input").split(":"));
  requireThat(aliases.every(([file,label,...rest])=>!rest.length && file.endsWith(".sol") && files.has(file)
    && (label===undefined || /^[a-zA-Z_$][\w$]*$/.test(label))),"Unexpected Solidity file or alias");
  requireThat(aliases.some(([file,name])=>file===subject && (name ?? basename(file,".sol"))===contract),
    "The configuration does not select the declared source");
  const solc = text(value.solc,"solc");
  requireThat(/^solc-\d+\.\d+\.\d+$/.test(solc),"Select a versioned solc executable");
  const runs = value.solc_optimize === undefined ? null : Number(value.solc_optimize);
  requireThat(runs === null || (/^\d+$/.test(String(value.solc_optimize)) && Number.isSafeInteger(runs)),
    "Expected an integer optimizer run count");
  if (value.packages !== undefined) {
    requireThat(Array.isArray(value.packages) && value.packages.every(p=>typeof p==="string" &&
      /^[\w@./-]+=[\w./-]+$/.test(p) && !!local(p.split("=")[1])),"Use project-relative package mappings");
  }
  requireThat(value.rule_sanity === "basic" && value.multi_assert_check === true,
    "The local profile requires basic rule sanity and separate assertions");
  if (value.prover_args !== undefined) requireThat(Array.isArray(value.prover_args) &&
    value.prover_args.every(p=>typeof p==="string" && /^-mediumTimeout [1-9]\d*$/.test(p)),
    "Unsupported Prover arguments");
  return {contract,solc,runs,normalized:{...value,solc_optimize:runs}};
}

function matchBuild(from:string, inputs:Inputs, run:CertoraView, dir:string, subject:string,
    config:ReturnType<typeof configuration>, spec:string) {
  const {raw,data,compare,scene} = nativeFiles(rootPath(from));
  const info = data("inputs/.certora_metadata.json");
  const version = data("Reports/cvt_version.json");
  const verify = data("inputs/.certora_verify.json");
  requireThat(info.CLI_version === run.version && version.gitLastTag === run.version &&
    digest(version) === digest(data("inputs/cvt_version.json")),"Certora client or Prover version differs");
  requireThat(verify.type === "spec" && verify.specfile === spec && verify.specfileOrigRelpath === spec &&
    verify.primary_contract === config.contract,"Different Certora target");
  for (const key of ["importFilesToOrigRelpaths","specfilesToImportDecls"]) {
    const imports=verify[key];
    record(imports);
    requireThat(Object.keys(imports).length===0,"The local profile selects one self-contained CVL file");
  }
  const effective = data(scene+"run.conf");
  requireThat(digest(effective) === digest(info.conf),"Inconsistent native settings");
  const {jar,java_args,...settings} = effective;
  text(jar,"local Prover JAR");
  if (java_args !== undefined) requireThat(Array.isArray(java_args) && java_args.every(v=>typeof v==="string" &&
    v.trim().split(/\s+/).every(flag=>/^(?:-Djava\.awt\.headless=true|-Xm[sx]\d+[mgMG]|-XX:ActiveProcessorCount=\d+)$/.test(flag))),
    "Unsupported Java arguments");
  requireThat(digest(configuration(settings,subject,spec,inputs).normalized) === digest(config.normalized),
    "Run overrides the dossier configuration");
  compare(inputs,spec);
  const scenes=Object.values(data("inputs/.certora_build.json"));
  requireThat(scenes.length===1,"Expected one Solidity build");
  const selected = scenes[0];
  record(selected);
  requireThat(selected.primary_contract===config.contract && Array.isArray(selected.contracts),"Unexpected build target");
  const targets=selected.contracts.filter(c=>c?.name===config.contract && c?.file===subject);
  requireThat(targets.length===1,"Missing or ambiguous compiled target");
  const c=targets[0];
  const options=c.compilerParameters;
  requireThat(c.compilerName==="solc" && c.lang==="Solidity" && "solc-"+c.compilerVersion===config.solc &&
    options?.optimizerOn===(config.runs!==null) && options?.optimizerRuns===config.runs && options?.viaIR===false,
    "Compiler or optimizer differs from the configured build");
  const code=text(c.bytecode,"Prover runtime bytecode");
  requireThat(/^(?:[0-9a-f]{2})+$/i.test(code),"Expected compiled runtime bytecode");
  const build:CertoraBuild={selection:selectionHash(run,dir),prover:text(version.certoraVersionString,"Prover build"),
    compiler:text(c.compilerVersionFull,"compiler version"),optimizerRuns:config.runs,viaIR:false,
    runtimeHash:createHash("sha256").update(Buffer.from(code,"hex")).digest("hex")};
  return {report:raw("Reports/output.json"),build};
}

// Stage exactly the implementation and project the author named. Resolve
// pinned identities through the host's normal source reader.
export function certoraProject(root:string, dossier:DossierView, id:string, opts:Options={}): Project {
  requireThat(!(opts.from && opts.out),"Choose --out or --from");
  requireThat(!opts.dryRun || opts.from || opts.out,"Use --dry-run with --from or --out");
  const dir=posix.dirname(dossier.manifest!);
  const run=dossier.certora?.find(r=>r.id===id);
  requireThat(run,"Unknown Certora selection " + dossier.id + "/" + id);
  requireThat(run.version==="8.22.0","The local profile requires Certora 8.22.0");
  const spec=run.spec.slice(dir.length+1), config=run.config.slice(dir.length+1);
  const inputs:Inputs=new Map();
  const implementation:Obj=Object.create(null), project:Obj=Object.create(null);
  const subject=run.source.replace(/^@[^/]+\//,"");
  for (const ref of [run.source,spec,config,...run.dependencies ?? []]) {
    const own=ref!==run.source && ref.startsWith("certora/");
    const path=own ? dir+"/"+ref : ref;
    requireThat(own || !ref.startsWith(dir+"/"),"Use the direct implementation source");
    const {pin,text:contents}=resolveSource(root,path);
    const file=local(pin?.path ?? ref);
    requireThat(!inputs.has(file) && file!=="run.conf" && !(!own && file.startsWith("certora/")),
      "Conflicting verification input: " + file);
    inputs.set(file,{path,contents});
    if (own) project[ref]=hash(contents);
    else implementation[ref]=pin ? {repository:pin.repository,commit:pin.commit,sha256:pin.sha256} : hash(contents);
    if (ref===run.source && pin) requireThat(pin.commit===dossier.revision,"Source revision differs from this dossier");
  }
  const cfg=configuration(json(inputs.get(config)!.contents,config),subject,spec,inputs);
  const plan={selection:dossier.id+"/"+id,source:run.source,revision:dossier.revision,config,spec,
    files:[...inputs].map(([file,{path}])=>({file,path})),rules:run.rules.map(r=>r.name),dryRun:!!opts.dryRun};
  if (opts.out) {
    const folder=resolve(opts.out);
    const target=join(rootPath(dirname(folder)),basename(folder));
    requireThat(!lstatSync(target,{throwIfNoEntry:false}),"Use a new output directory");
    if (!opts.dryRun) {
      mkdirSync(target,{mode:0o700});
      for (const [file,{contents}] of inputs) write(target,file,contents);
    }
    return {...plan,action:"stage",folder:target};
  }
  if (!opts.from) return {...plan,action:"inspect"};
  const {report,build}=matchBuild(opts.from,inputs,run,dir,subject,cfg,spec);
  // The same selected declarations can return identical outcomes from
  // different bytecode. Keep every runtime byte in this comparison.
  const previous = !run.changed.length && run.build;
  const comparison = previous ? {
    previousRuntimeHash:previous.runtimeHash,
    runtimeMatches:previous.runtimeHash === build.runtimeHash,
    settingsMatch:digest({...previous, runtimeHash:build.runtimeHash}) === digest(build),
    reportMatches:run.reportHash === hash(report),
  } : undefined;
  const inventory=pretty({version:1,revision:dossier.revision,implementation,project,build});
  const manifest=dir+"/certora/runs.json";
  const data=json(read(root,manifest),manifest);
  record(data);
  requireThat(Array.isArray(data.runs),"Expected Certora selections");
  const declaration=data.runs.find(entry=>entry.id===id);
  requireThat(declaration,"Missing selection in "+manifest);
  Object.assign(declaration,{reportHash:hash(report),inputsHash:hash(inventory),recorded:new Date().toISOString().slice(0,10)});
  const pending=new Map([[run.report,report],[run.inputs,inventory]]);
  const verified=savedCertora(root,declaration,dossier.revision,new Set(),dir,pending);
  requireThat(!verified.changed.length,verified.changed.join("\n"));
  const outcomes=verified.rules.map(({name,outcome,issues,detail})=>{
    requireThat(!issues.some(issue=>issue.startsWith("Named declaration absent")),"Check the CVL declaration for "+name);
    return {name,outcome,issues,detail};
  });
  // Validate every destination before changing anything. Publish the two
  // hashes last. Interrupted writes therefore leave the old selection stale.
  for(const file of [...pending.keys(),manifest]){
    const stat=lstatSync(resolveFile(root,file),{throwIfNoEntry:false});
    requireThat(!stat || stat.isFile(),"Expected a regular file at "+file);
  }
  if (!opts.dryRun) {
    for (const [file,contents] of pending) replace(root,file,contents);
    replace(root,manifest,pretty(data));
  }
  return {...plan,action:"retain",report:run.report,inputs:run.inputs,build,outcomes,...(comparison && {comparison})};
}
