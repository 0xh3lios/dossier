// Retain the narrow local 8.22 Solidity profile. No subprocess, replay of
// rerun.sh, compiler discovery or connection to a verification service.
import { isUtf8 } from "node:buffer";
import { lstatSync, readdirSync, readFileSync } from "node:fs"
import { join, posix } from "node:path"
import { configuration, inspectOutcome, object, settingsJson, validSlot } from "./certora.ts"
import { bytes, digest, json, local, read, resolveFile } from "./files.ts"
import { requireThat, record, text } from "./schema.ts"
import { fieldSlot } from "./slots.ts"
import type { Project } from "./records/projects.ts"
import type { RuleResult, TestResult } from "./records/receipt.ts"
import type { Entry, Workspace } from "./workspace.ts"
type CertoraBuild = {
  selection: string;
  prover: string;
  compiler: string;
  optimizerRuns: number | null;
  viaIR: boolean;
  runtimeHash: string;
  contracts?: {name:string; file:string; compiler:string; runtimeHash:string}[];
  links?: string[];
  bindings?: Record<string,"immutable" | {slot:string; offset:0}>;
  loop?: {iterations:number; optimistic:boolean};
};
type Inputs = Map<string, {path:string; contents:string}>;
type Obj = Record<string,unknown>;
// Only fixed names below may contain hidden segments. Names from the project
// are validated as workspace paths before use. Reject links throughout.
function nativeFiles(root:string, retained:Map<string,string>) {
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
    const content = buf.toString()
    retained.set(name,content)
    return content
  }
  function optional(name:string) {
    try { return raw(name); }
    catch (error) { if ((error as NodeJS.ErrnoException).code!=="ENOENT") throw error; }
  }
  function data(name:string) {
    const parse=name===scene+"run.conf" || name==="inputs/.certora_metadata.json" ? settingsJson : json;
    const obj=parse(raw(name),name);
    record(obj);
    return obj;
  }
  const scene = "inputs/.certora_sources/";
  function compare(inputs:Inputs, spec:string, snapshots:Map<string,Set<string>>) {
    const generated = ".0_" + posix.basename(spec) + ".spec";
    const instrumented:string[]=[];
    let remaining = 2048;
    // The root is pristine. Each compiler also saves a possibly partial
    // backup. Never substitute another compiler's tree for a missing one.
    function tree(folder:string) {
      const prefix=folder==="." ? scene : scene+folder+"/";
      const dir=pathOf(prefix.slice(0,-1));
      const names=new Set<string>();
      function contents(path:string, depth:number) {
        requireThat(depth <= 24,"Certora input tree too deep");
        for (const item of readdirSync(join(dir,path),{withFileTypes:true})) {
          requireThat(--remaining >= 0,"Certora input tree too large");
          const key = path + item.name;
          if (item.isDirectory()) {
            if (folder==="." && /^\.pre_autofinders\.\d+$/.test(key)) tree(key);
            else if (folder==="." && /^\.post_autofinders\.\d+$/.test(key)) instrumented.push(prefix+key+"/");
            else contents(key + "/",depth+1);
            continue;
          }
          requireThat(item.isFile(),"Expected regular Certora input " + key);
          if (key==="run.conf" || key===generated || (folder==="." && key===".cwd")) continue;
          requireThat(inputs.has(local(key)),"The project does not list "+key);
          requireThat(raw(prefix+key)===inputs.get(key)!.contents,"Run used different bytes for "+key);
          names.add(key);
        }
      }
      contents("",0);
      const required=snapshots.get(folder) ?? [];
      for (const file of required) requireThat(names.has(file),"Native files differ from the declared implementation: "+file);
      snapshots.delete(folder);
    }
    tree(".");
    requireThat(!snapshots.size,"Missing original source folder: "+snapshots.keys().next().value);
    requireThat(raw(scene + generated) === inputs.get(spec)!.contents,"The effective CVL differs from the dossier specification");
    return (file:string,content:unknown)=>typeof content==="string" &&
      (content===inputs.get(file)!.contents || instrumented.some(dir=>optional(dir+file)===content));
  }
  return {raw,optional,data,compare,scene};
}

// A build names the folders of the computer that ran the prover. Keep the
// project's own paths and otherwise the last name. No check needs more.
function portable(files:Map<string,string>, inputs:Inputs) {
  const own=[...inputs.keys()].sort((a,b)=>b.length-a.length);
  const short=(path:string)=>{
    const [file,...contract]=path.split(":");
    return [own.find(name=>file.endsWith("/"+name)) ?? posix.basename(file),...contract].join(":");
  };
  for (const [name,contents] of files) if (name.endsWith(".json") || name.endsWith("/run.conf"))
    files.set(name,contents.replace(/"(\/(?:[^"\\/\n]+\/)+[^"\\/\n]+)"/g,(_,path)=>'"'+short(path)+'"'));
  return files;
}

function address(value:unknown) {
  return typeof value==="string" && /^[0-9a-f]{1,40}$/i.test(value) ? BigInt("0x"+value) : undefined;
}

type Profile=ReturnType<typeof configuration>;
export function checkLinks(compiled:Map<string,{scene:Obj;target:Obj}>, links:Profile["links"], inputs:Inputs) {
  const bindings:NonNullable<CertoraBuild["bindings"]>={};
  for (const [name,{scene,target}] of compiled) {
    for (const key of ["structLinkingInfo","legacyStructLinking"]) {
      const extra=scene[key];
      requireThat(extra===undefined || (object(extra) && !Object.keys(extra).length),"Unexpected link in the build for "+name);
    }
    const {state={}}=scene, {immutables=[],storageLayout:layout}=target;
    record(state);
    const slots=new Map(Object.entries(state));
    requireThat(Array.isArray(immutables) && immutables.every(i=>typeof i?.varname==="string"),
      "Invalid immutable references for "+name);
    for (const {link,source,field,destination} of links) {
      if (source!==name) continue;
      if (layout === null && !immutables.length && /^0\.(?:[0-4]\.\d+|5\.(?:[0-9]|1[0-2]))$/.test(String(target.compilerVersion))) {
        // A link for an old compiler can name the slot itself.
        const slot = /^\d+$/.test(field) ? Number(field) : fieldSlot(inputs, String(target.file), name, field)
        const peer = address(compiled.get(destination)!.scene.primary_contract_address)
        const key = slot.toString(16)
        requireThat(peer !== undefined && address(slots.get(key)) === peer, "Build uses a different link for " + link)
        slots.delete(key)
        bindings[link] = { slot:String(slot), offset:0 }
        continue
      }
      requireThat(object(layout) && Array.isArray(layout.storage),
        "No storage layout for "+link+". Give the peer a summary or prove the pair in a small contract compiled with a newer version.");
      const matches=layout.storage.filter(v=>v?.label===field);
      const expected=address(compiled.get(destination)!.scene.primary_contract_address);
      const fixed=immutables.filter(i=>i.varname===field);
      if (fixed.length) {
        requireThat(!matches.length && fixed.every(i=>{
          const desc=i.type?.typeDesc;
          return i.length===32 && Number.isSafeInteger(i.offset) && i.offset>=0 && typeof target.bytecode==="string" &&
            i.offset+32<=target.bytecode.length/2 && (desc?.type==="Contract" && typeof desc.contractName==="string" && !!desc.contractName ||
              desc?.type==="Primitive" && desc.primitiveName==="address");
        }),"Expected an immutable address or contract reference for "+link);
        requireThat(fixed.every(i=>address(i.value)===expected),"Build uses a different link for "+link);
        bindings[link]="immutable";
      } else {
        const [entry]=matches;
        requireThat(matches.length===1 && entry.offset===0 && validSlot(entry.slot),
          "The build needs one storage slot with offset zero for "+link);
        const info=object(layout.types) && layout.types[entry.type];
        const contract=typeof entry.type==="string" && /^t_contract\(([a-zA-Z_$][\w$]*)\)\d+$/.exec(entry.type);
        requireThat(object(info) && info.encoding==="inplace" && info.numberOfBytes==="20" &&
          (contract ? info.label==="contract "+contract[1] : (entry.type==="t_address" && info.label==="address") ||
            (entry.type==="t_address_payable" && info.label==="address payable")),
          "Expected a 20-byte address or contract field for "+link);
        // Solidity supplies decimal slot numbers. Certora uses hex keys.
        const slot=BigInt(entry.slot).toString(16);
        requireThat(address(slots.get(slot))===expected,"Build uses a different link for "+link);
        slots.delete(slot);
        bindings[link]={slot:entry.slot,offset:entry.offset};
      }
    }
    requireThat(!slots.size && immutables.every(i=>i.value===undefined || links.some(l=>l.source===name && l.field===i.varname)),
      "Unexpected link in the build for "+name);
  }
  return bindings;
}

// Consume the recorded arguments as data. Never execute the command.
function checkArgs(args:unknown, config:Profile, native:Obj, path:string) {
  requireThat(Array.isArray(args) && args.every(arg=>typeof arg==="string"),"Expected strings in metadata.raw_args");
  const lists=new Map<string,string[]>();
  const conflict=(flag:string)=>flag+" differs between metadata.raw_args and run.conf";
  let previous="Project path";
  // The client saves its own path first, then the configuration it was given.
  const start=/(^|[\\/])certoraRun(\.py)?$/.test(args[0] ?? "") ? 1 : 0;
  for (let i=args[start]===path ? start+1 : start;i<args.length;i++) {
    const [flag,inline]=args[i].split(/=(.*)/s);
    requireThat(flag.startsWith("--"),conflict(previous)+" · Unexpected value "+args[i]);
    previous=flag;
    const key=flag==="--compiler" ? "solc" : flag==="--compiler_map" ? "solc_map" : flag.slice(2);
    const expected=native[key], error=conflict(flag);
    if (typeof expected==="boolean") {
      requireThat(expected && inline===undefined,error);
      continue;
    }
    requireThat(key==="solc_map" || (Object.hasOwn(native,key) && expected!=null),error+" · Unsupported flag");
    const value:string=inline ?? args[++i];
    requireThat(value && !value.startsWith("--"),error+" · Missing value");
    if (key==="solc_map") {
      const map=new Map<string,string>();
      for (const pair of value.split(",")) {
        const [alias,solc,...extra]=pair.split("=").map(s=>s.trim()), file=config.fileFor(alias);
        requireThat(file && !extra.length && solc && !map.has(file),error+" · "+pair);
        map.set(file,solc);
      }
      for (const {file,solc} of config.compilers) requireThat((map.get(file) ?? config.fallback)===solc,error+" · "+file);
    } else if (Array.isArray(expected)) {
      const items=lists.get(key) ?? [];
      items.push(value.trim());
      if (inline===undefined) while (i+1<args.length && !args[i+1].startsWith("--")) items.push(args[++i].trim());
      lists.set(key,items);
    } else requireThat(typeof expected==="number" ? /^\d+$/.test(value) && Number(value)===expected : value===expected,error);
  }
  for (const [key,items] of lists) {
    // The client puts a space in front of a value that starts with a dash.
    const order=(values:string[])=>key==="link" ? values.map(s=>s.trim()).sort() : values.map(s=>s.trim());
    requireThat(digest(order(items))===digest(order(native[key] as string[])),conflict("--"+key));
  }
}

function matchBuild(from:string, inputs:Inputs, run:Project, dir:string, subject:string,
    config:Profile, spec:string) {
  const retained = new Map<string,string>()
  const {raw,optional,data,compare,scene} = nativeFiles(from,retained);
  const info = data("inputs/.certora_metadata.json");
  const version = data("Reports/cvt_version.json");
  const verify = data("inputs/.certora_verify.json");
  requireThat(info.CLI_version===run.version,"CLI_version differs between .certora_metadata.json and projects.json");
  requireThat(version.gitLastTag===run.version,"Prover version differs between Reports/cvt_version.json and projects.json");
  requireThat(digest(version)===digest(data("inputs/cvt_version.json")),
    "Prover version differs between Reports/cvt_version.json and inputs/cvt_version.json");
  requireThat(verify.type === "spec" && verify.specfile === spec && verify.specfileOrigRelpath === spec &&
    verify.primary_contract === config.contract,"verify differs between .certora_verify.json and "+run.config);
  for (const key of ["importFilesToOrigRelpaths","specfilesToImportDecls"]) {
    const imports=verify[key];
    record(imports);
    requireThat(Object.keys(imports).length===0,"The local profile selects one self-contained CVL file");
  }
  const effective = data(scene+"run.conf"), selected:Obj=config.normalized;
  const normalize=(conf:unknown,path:string):Obj=>{
    record(conf);
    const {jar,java_args,...settings}=conf;
    for (const key of ["verify","rule_sanity","multi_assert_check"])
      requireThat(settings[key]===selected[key],key+" differs between "+path+" and "+run.config);
    return {jar,java_args,...configuration(settings,subject,spec,inputs,path).normalized};
  };
  const native=normalize(effective,"run.conf");
  function agree(other:Obj,where:string) {
    for (const key of new Set([...Object.keys(native),...Object.keys(other)]))
      requireThat(digest(native[key] ?? null)===digest(other[key] ?? null),"run.conf "+where+" for "+key);
  }
  agree(normalize(info.conf,"metadata.conf"),"differs from metadata.conf");
  const {jar,java_args} = effective;
  text(jar,"local Prover JAR");
  if (java_args !== undefined) requireThat(Array.isArray(java_args) && java_args.every(v=>typeof v==="string" &&
    v.trim().split(/\s+/).every(flag=>/^(?:-Djava\.awt\.headless=true|-Xm[sx]\d+[mgMG]|-XX:ActiveProcessorCount=\d+)$/.test(flag))),
    "Unsupported Java arguments");
  agree({jar,java_args,...selected},"overrides the dossier configuration "+run.config);
  checkArgs(info.raw_args===undefined ? [] : info.raw_args,config,native,run.config.slice(dir.length+1));
  const scenes=new Map<string,Obj>();
  for (const scene of Object.values(data("inputs/.certora_build.json"))) {
    record(scene);
    const name=text(scene.primary_contract,"build target");
    requireThat(!scenes.has(name),"Ambiguous build target for "+name);
    scenes.set(name,scene);
  }
  requireThat(scenes.size===config.contracts.length,"Expected one Solidity build per selected contract");
  const snapshots=new Map<string,Set<string>>([[".",new Set(inputs.keys())]]);
  const compiled=new Map<string,{scene:Obj;target:Obj}>(), addresses=new Set<bigint>();
  const evm=config.settings?.evm;
  const contracts=config.contracts.map(({name,file,solc})=>{
    const selected=scenes.get(name);
    requireThat(selected && Array.isArray(selected.contracts),"Missing build target for "+name);
    const targets=selected.contracts.filter(c=>c?.name===name);
    requireThat(targets.length===1,"Missing or ambiguous compiled target for "+name);
    const c=targets[0];
    // Where the prover cannot instrument a file it compiles the original, which it names by its full path.
    const original=c.original_file===file && typeof c.file==="string" && c.file.startsWith("/") && c.file.endsWith("/"+file);
    requireThat(original || c.file===file && (c.original_file===undefined || c.original_file===file),"Compiled source differs for "+name);
    if (config.links.length || selected.primary_contract_address!==undefined || c.address!==undefined) {
      const id=address(selected.primary_contract_address);
      requireThat(id!==undefined && !addresses.has(id) && address(c.address)===id,"Inconsistent build address for "+name);
      addresses.add(id);
    }
    compiled.set(name,{scene:selected,target:c});
    const folder=selected.origSourceDir;
    requireThat(typeof folder==="string" && (folder==="." || /^\.pre_autofinders\.\d+$/.test(folder)),
      "Missing original source folder for "+name);
    const required=snapshots.get(folder) ?? new Set<string>();
    required.add(file);
    if (selected.srclist!==undefined) {
      record(selected.srclist);
      requireThat(Object.values(selected.srclist).includes(file),"Compiled source differs for "+name);
      for (const source of Object.values(selected.srclist)) required.add(text(source,"compiled file"));
    }
    snapshots.set(folder,required);
    const options=c.compilerParameters;
    const compiler=text(c.compilerVersionFull,"compiler version");
    const mismatch=" differs between .certora_build.json and "+run.config+" for "+name;
    requireThat(c.compilerName==="solc" && c.lang==="Solidity" && "solc-"+c.compilerVersion===solc &&
      compiler.split("+")[0]===c.compilerVersion,"Compiler version"+mismatch);
    requireThat(options?.optimizerOn===(config.runs!==null),"optimizerOn"+mismatch);
    requireThat(options.optimizerRuns===config.runs,"optimizerRuns"+mismatch);
    requireThat(options.viaIR===false,"viaIR"+mismatch);
    if (options.evmVersion!==undefined) {
      requireThat(options.evmVersion===evm,"solc_evm_version"+mismatch);
    }
    const code=text(c.bytecode,"Prover runtime bytecode");
    requireThat(/^(?:[0-9a-f]{2})+$/i.test(code),"Expected compiled runtime bytecode for "+name);
    return {name,file,compiler,runtimeHash:bytes(Buffer.from(code,"hex"))};
  });
  // 8.22 folds a storage harness into the target layout and removes its scene.
  for (const {target,name,file} of config.settings?.harnesses ?? []) {
    const layout=compiled.get(target)!.target.storageLayout;
    requireThat(object(layout) && Array.isArray(layout.storage) && layout.storage.some(s=>
      typeof s?.contract==="string" && ("/"+s.contract).endsWith("/"+file+":"+name) && validSlot(s.slot)),
      "Missing storage_extension_harnesses layout for "+target+"="+name);
  }
  const matches=compare(inputs,spec,snapshots);
  // Never open a path from the compiler JSON. Match it to one staged file.
  const path="inputs/solc-inputs.json", contents=optional(path);
  if (contents!==undefined) {
    const calls=settingsJson(contents,path);
    requireThat(Array.isArray(calls),"Expected an array in "+path);
    for (const call of calls) {
      const keys=object(call?.sources) ? Object.keys(call.sources) : [];
      const files=new Set(config.compilers.filter(a=>keys.length===1 && ("/"+keys[0]).endsWith("/"+a.file)).map(a=>a.file));
      const [file]=files, source=call?.sources?.[keys[0]], settings=call?.settings;
      requireThat(files.size===1 && call.language==="Solidity" && object(source) &&
        (source.content===undefined || matches(file,source.content)),"Source differs between "+path+" and the staged or instrumented files · "+keys.join(", "));
      const mismatch=" differs between "+path+" and "+run.config+" for "+file;
      requireThat((settings===undefined || object(settings)) && settings?.evmVersion===evm,"solc_evm_version"+mismatch);
      requireThat(settings?.viaIR===undefined || settings.viaIR===false,"viaIR"+mismatch);
      const optimizer=settings?.optimizer;
      if (optimizer!==undefined) {
        requireThat(object(optimizer),"optimizer"+mismatch);
        requireThat(optimizer.enabled===undefined || optimizer.enabled===(config.runs!==null),"optimizer.enabled"+mismatch);
        requireThat(optimizer.runs===undefined || (config.runs!==null && optimizer.runs===config.runs),"optimizer.runs"+mismatch);
      }
    }
  }
  const bindings=checkLinks(compiled,config.links,inputs);
  const main=contracts.find(c=>c.name===config.contract)!;
  const build:CertoraBuild={selection:digest(run),prover:text(version.certoraVersionString,"Prover build"),
    compiler:main.compiler,optimizerRuns:config.runs,viaIR:false,runtimeHash:main.runtimeHash,
    ...(config.multiple && {contracts}), ...(config.settings && {settings:config.settings,links:[]}),
    ...(config.links.length && {links:config.links.map(l=>l.link),bindings}), ...(config.loop && {loop:config.loop})};
  return {report:raw("Reports/output.json"),build,retained:portable(retained,inputs)}
}

// Where a file stands when the prover runs. A file of a dossier keeps its place inside
// that dossier, also when another one uses it. A pin loses its name.
function staging(w:Workspace,p:Project) {
  const homes=[...w.entries.values()].filter(x => x.kind === "dossier").map(x => x.dir+"/")
  const places=Object.entries(p.places ?? {}).sort(([a],[b]) => b.length-a.length)
  return (ref:string) => {
    const place=places.find(([from]) => ref.startsWith(from+"/"))
    return place ? place[1]+ref.slice(place[0].length) :
      ref.slice(homes.find(h => ref.startsWith(h))?.length ?? 0).replace(/^@[^/]+\//,"")
  }
}

export function inspectProject(w:Workspace,e:Entry,from:string,saved=false) {
  const p:Project = e.record
  requireThat(p.version === "8.22.0","Use Certora 8.22.0 for this report")
  const inputs:Inputs = new Map(), staged = staging(w,p)
  for (const ref of e.files) {
    const file = local(staged(ref))
    requireThat(!inputs.has(file) && file !== "run.conf","Use distinct project inputs for " + file)
    const hash = w.hash(ref)
    // A receipt retains the compiler's original input. Check it against the pin
    // before using it to inspect the saved build without a checkout.
    const path = saved && w.missingSources.has(ref) ? from+"/inputs/.certora_sources/"+file : w.path(ref)
    const contents = read(w.root,path)
    requireThat(bytes(contents) === hash,"Restore the pinned bytes of "+ref)
    inputs.set(file,{path:ref,contents})
  }
  const spec = staged(p.spec), subject = staged(p.source)
  requireThat(spec.startsWith("certora/") && staged(p.config).startsWith("certora/"),"Keep the project beside its dossier")
  const config = configuration(settingsJson(inputs.get(staged(p.config))!.contents,p.config),subject,spec,inputs,p.config)
  const {report,build,retained} = matchBuild(resolveFile(w.root,from),inputs,p,e.dir,subject,config,spec)
  const out = json(report,"Reports/output.json")
  record(out)
  const results = out.rules
  record(results)
  const cvl = inputs.get(spec)!.contents.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,s => s.replace(/[^\n]/g," "))
  const declarations = [...cvl.matchAll(/^\s*(rule|invariant)\s+(\w+)\b/gm)].map(m => m[2])
  requireThat(digest(declarations.sort()) === digest(p.rules.map(r => r.name).sort()),"Select every CVL declaration exactly once")
  const rules:RuleResult[] = p.rules.map(rule => {
    const [a,b=a] = rule.lines.slice(1).split("-L").map(Number)
    const lines = cvl.split("\n")
    requireThat(b <= lines.length && new RegExp("^\\s*"+rule.kind+"\\s+"+rule.name+"\\b","m").test(lines.slice(a-1,b).join("\n")),
      "Check declaration lines for " + rule.name)
    const result = inspectOutcome(Object.hasOwn(results,rule.name) ? results[rule.name] : undefined,rule)
    const methods = (rule.methods ?? []).map((name):TestResult => {
      const labels = result.detail?.methods?.find(m => m.method === name)?.reported ?? []
      return { name, result:!labels.length ? "missing" : labels.length !== 1 ? "inconclusive" :
        labels[0] === "SUCCESS" ? "passed" : labels[0] === "FAIL" ? "failed" : "inconclusive" }
    })
    return {name:rule.name,result:result.outcome,methods}
  })
  requireThat(p.sanity.includes("basic"),"Include basic rule sanity")
  // The report names a function of a peer with its contract, whatever the specification calls it.
  const peers = new Map([...cvl.matchAll(/\busing\s+(\w+)\s+as\s+(\w+)\s*;/g)].map(m => [m[2],m[1]])), main = config.contract
  const envfree = [...cvl.matchAll(/\bfunction\s+(?:(\w+)\.)?(\w+)\s*\(([^)]*)\)[^;{}]*\benvfree\s*;/g)].map(([,on,name,args]) => {
    const peer = on && (peers.get(on) ?? on)
    return (peer && peer !== main ? peer+"." : "")+name+"("+args.replace(/\s+/g,"")+")"
  })
  if (envfree.length) requireThat(p.sanity.includes("envfreeFuncsStaticCheck"),"Include the envfree sanity check")
  for (const key of Object.keys(results)) requireThat(p.rules.some(r => r.name === key) || p.sanity.includes(key),"Unexpected result " + key)
  const sanity = p.sanity.map((name):TestResult => {
    const item = results[name]
    if (name === "basic" && !Object.hasOwn(results,name))
      return {name,result:rules.every(r => r.result === "verified") ? "passed" : "inconclusive"}
    if (name === "envfreeFuncsStaticCheck" && envfree.length)
      return {name,result:inspectOutcome(item,{name,title:name,lines:"L1",kind:"rule",methods:envfree}).outcome === "verified" ? "passed" : "inconclusive"}
    return {name,result:item === "SUCCESS" ? "passed" : item === "FAIL" ? "failed" : item === undefined ? "missing" : "inconclusive"}
  })
  return {rules,sanity,retained,build}
}
