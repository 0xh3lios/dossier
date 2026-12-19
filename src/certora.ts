// Read a retained Certora 8.22 report. No tool execution, cloud requests or
// inference from log messages. Unrecognized native cases stay inconclusive.
import { createHash } from "node:crypto";
import { digest, json, read, local } from "./files.ts";
import { distinct, heading, input, record, requireThat, slug, sourceRef, text } from "./schema.ts";
import { resolveSource } from "./sources.ts";
import type { CertoraBuild, CertoraDetail, CertoraRule, CertoraRun, CertoraView } from "./types.ts";

export const hash = (data: string) => createHash("sha256").update(data).digest("hex");
const object = (x: unknown): x is Record<string,unknown> => !!x && typeof x === "object" && !Array.isArray(x);

function parse(value: unknown, dir:string): CertoraRun {
  record(value, "id title provenance version compiler recorded dependencies source spec config report reportHash inputs inputsHash assumptions limits rules");
  slug(value.id);
  heading(value.title, "verification target");
  for (const k of ["version","compiler"]) text(value[k], k);
  const retained = value.recorded !== undefined;
  if (retained) text(value.recorded,"recorded");
  for (const ref of distinct(value.dependencies,"verification input",false)) {
    requireThat(ref.startsWith("certora/") ? input(ref) !== "certora/runs.json"
      : ref.endsWith(".sol") && sourceRef(ref).path === ref && !ref.startsWith(dir + "/"),
      "Only Solidity implementation dependencies can live outside certora/");
  }
  text(value.provenance, "Dossier authorship and derivation");
  const implementation = text(value.source,"implementation");
  requireThat(sourceRef(implementation).path === implementation && implementation.endsWith(".sol"), "Select a complete Solidity source");
  requireThat(!implementation.startsWith(dir + "/"), "Reference the implementation outside this dossier");
  // Only implementation files may be direct references. The verification
  // project is authored here. Historical projects have no executable role.
  for (const [field,suffix] of [["spec",".spec"],["config",".conf"]]) {
    const path = input(text(value[field],field));
    requireThat(path.startsWith("certora/") && path.endsWith(suffix), "Expected a dossier-owned " + suffix + " in certora/");
    value[field] = dir + "/" + path;
  }
  for (const k of ["inputs","report"]) {
    const path = local(text(value[k] ?? "results/certora/" + value.id + "/" + (k === "report" ? "output" : k) + ".json", k));
    requireThat(path.startsWith("results/certora/" + value.id + "/") && path.endsWith(".json"), "Expected retained " + k + " for this run");
    value[k] = dir + "/" + path;
    requireThat(retained ? /^[0-9a-f]{64}$/.test(text(value[k + "Hash"], k + " hash")) : value[k+"Hash"] === undefined,
      "Record both SHA-256 digests with the Certora capture date");
  }
  requireThat(value.report !== value.inputs,"Use separate Certora inputs and report");
  distinct(value.assumptions, "Certora assumption");
  distinct(value.limits, "Certora limit");
  requireThat(Array.isArray(value.rules) && value.rules.length, "Select at least one Certora rule");
  const names = new Set<string>();
  for (const r of value.rules) {
    record(r, "name title lines kind methods requires");
    const name = text(r.name, "Certora name");
    requireThat(/^[a-zA-Z_]\w*$/.test(name) && !names.has(name), "Invalid or duplicate rule " + name);
    names.add(name);
    heading(r.title, "rule title");
    requireThat(r.kind === "invariant" || r.kind === "rule", "Expected rule or invariant");
    sourceRef("file#" + text(r.lines, "CVL lines"));
    if (r.kind === "invariant" || r.methods !== undefined) distinct(r.methods, "preservation method");
    distinct(r.requires, "prerequisite", false);
  }
  const run = value as CertoraRun;
  const satisfied = new Set<string>();
  for (const r of run.rules) {
    for (const name of r.requires ?? []) requireThat(satisfied.has(name), "Select prerequisite before " + r.name + ": " + name);
    satisfied.add(r.name);
  }
  return run;
}

type Verdict = CertoraView["rules"][number]["outcome"];
const baseKey = "Induction base: After the constructor";
const stepKey = "Induction step: after external (non-view) methods";
const groupKey = "Using general requirements";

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
  let cases:unknown = raw;
  let failed = false;
  if (rule.kind === "invariant") {
    const base = raw[baseKey], step = raw[stepKey];
    detail.base = base === "SUCCESS" || base === "FAIL" ? base : unresolved(base);
    if (base !== "SUCCESS") reasons.add("Constructor · " + detail.base);
    failed = base === "FAIL" || step === "FAIL";
    if (!object(step)) reasons.add("Preservation · " + (step === "FAIL" ? "FAIL" : unresolved(step)));
    if (Object.keys(raw).length !== 2 || (object(step) && Object.keys(step).length !== 1)) {
      reasons.add("Incomplete or unrecognized induction structure.");
    }
    cases = object(step) ? step[groupKey] : undefined;
  }
  const reported = new Map<string,string[]>(selected.map(m=>[m,[]]));
  if (!object(cases)) {
    if (object(raw[stepKey])) reasons.add("Missing or unrecognized method groups.");
  } else {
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
      }
    }
    for (const method of selected) if (!reported.get(method)!.length) reasons.add("Missing method · " + method);
    if (!reasons.size && Object.hasOwn(cases,"FAIL")) failed = true;
  }
  detail.methods = [...reported].map(([method,values])=>({method,selected:selected.includes(method),reported:values}));
  detail.reasons = [...reasons];
  return {outcome:failed ? "violated" : reasons.size ? "inconclusive" : "verified",detail};
}

export function certoraOutcome(raw:unknown,rule:CertoraRule) {
  return inspectOutcome(raw,rule).outcome;
}

// Bind the use of a native result to the selected build and premises. Moving
// the dossier and editing display labels must preserve that selection.
export function selectionHash(run: CertoraRun, dir: string) {
  return digest({
    source:run.source, spec:run.spec.slice(dir.length+1), config:run.config.slice(dir.length+1),
    dependencies:run.dependencies ?? [], version:run.version, compiler:run.compiler,
    assumptions:run.assumptions, limits:run.limits, provenance:run.provenance,
    rules:run.rules.map(({name,lines,kind,methods,requires})=>({name,lines,kind,methods,requires})),
  });
}

export function savedCertora(root: string, value: unknown, revision: string, sources: Set<string>, dir:string, pending?:Map<string,string>): CertoraView {
  const run = parse(structuredClone(value),dir);
  const changed: string[] = [];
  const files: string[] = [];
  let commit: string | undefined, spec: string | undefined;
  function retained(path: string, expected: string) {
    const contents = pending?.get(path) ?? read(root, path);
    requireThat(hash(contents) === expected, "Digest mismatch for " + path);
    sources.add(path);
    return json(contents, path);
  }
  let outcomes: Record<string,unknown> = {};
  const required = [run.source,run.spec,run.config,...(run.dependencies ?? []).map(p=>p.startsWith("certora/") ? dir+"/"+p : p)];
  requireThat(new Set(required).size === required.length,"Duplicate Certora input");
  if (!run.recorded) {
    // A pending selection is still reviewable. Never expose an old report
    // merely because its default destination happens to exist.
    for (const path of required) sources.add(path);
    return {...run,files:required,changed:["No local report retained for this selection."],
      rules:run.rules.map(r=>({...r,outcome:"missing",issues:[]}))};
  }
  try {
    const raw = retained(run.report, run.reportHash!);
    requireThat(object(raw) && object(raw.rules), "Missing Certora rule results");
    outcomes = raw.rules;
  } catch (error) { changed.push(String(error)); }
  let build: CertoraBuild | undefined;
  try {
    const inventory = retained(run.inputs, run.inputsHash!);
    record(inventory, "version revision implementation project build");
    requireThat(inventory.version === 1, "Unrecognized Certora input inventory");
    commit = text(inventory.revision, "revision");
    record(inventory.implementation);
    record(inventory.project);
    if (commit !== revision) changed.push("The saved implementation revision differs from this dossier.");
    const staged = new Set<string>();
    function verify(ref:string, expected:unknown, source:boolean) {
      files.push(ref);
      try {
        const file = resolveSource(root, ref);
        if (file.pin) {
          record(expected,"repository commit sha256");
          requireThat(expected.repository === file.pin.repository && expected.commit === file.pin.commit &&
            (ref !== run.source || expected.commit === commit), "Different source identity for " + ref);
          expected = expected.sha256;
        }
        requireThat(hash(file.text) === expected, "SHA-256 mismatch for " + ref);
        const localPath = source ? file.pin?.path ?? ref : ref.slice(dir.length+1);
        requireThat(!staged.has(localPath),"Two project inputs use " + localPath);
        staged.add(localPath);
        if (run.spec === ref) spec = file.text;
        sources.add(ref);
      } catch (error) { changed.push(String(error)); }
    }
    for (const [path, expected] of Object.entries(inventory.implementation)) {
      requireThat(sourceRef(path).path === path && path.endsWith(".sol") && !path.startsWith(dir + "/"),
        "Implementation inputs must refer directly to Solidity outside the dossier: " + path);
      verify(path,expected,true);
    }
    for (const [path, expected] of Object.entries(inventory.project)) {
      requireThat(input(path).startsWith("certora/"), "Verification inputs must belong to this dossier: " + path);
      verify(dir + "/" + path,expected,false);
    }
    // This reader supports the simple, explicit Solidity profile. A config
    // naming another verification project cannot validate this selection.
    if (files.includes(run.config) && sources.has(run.config)) {
      const cfg = json(read(root,run.config),run.config);
      record(cfg);
      const target = text(cfg.verify,"Certora verify target").split(":");
      requireThat(target.length===2 && !!target[0] && dir + "/" + target[1] === run.spec,
        "The configuration must select this dossier’s CVL file");
      requireThat(Array.isArray(cfg.files) && cfg.files.length, "Expected explicit Solidity inputs");
      const aliases = cfg.files.map(f=>text(f,"configured Solidity input").split(":"));
      requireThat(aliases.every(([file,label,...rest])=>!rest.length && file.endsWith(".sol") && staged.has(file)
        && (label===undefined || /^[a-zA-Z_$][\w$]*$/.test(label))),
        "The configured Solidity files must be in the input inventory");
      const subject = run.source.replace(/^@[^/]+\//,"");
      requireThat(aliases.some(([file,label])=>file === subject &&
        (label ?? file.split("/").at(-1)!.slice(0,-4)) === target[0]), "The implementation must be selected by the configuration");
    }
    for (const path of required) if (!files.includes(path)) changed.push("Missing from the input inventory: " + path);
    for (const path of files) if (!required.includes(path)) changed.push("Undeclared Certora input: " + path);
    const native = inventory.build;
    record(native,"selection prover compiler optimizerRuns viaIR runtimeHash");
    requireThat(native.selection === selectionHash(run,dir),"The Certora selection or its assumptions changed.");
    text(native.prover,"Prover build");
    text(native.compiler,"Solidity version");
    requireThat(typeof native.viaIR === "boolean" && (native.optimizerRuns === null ||
      (typeof native.optimizerRuns === "number" && Number.isSafeInteger(native.optimizerRuns) && native.optimizerRuns >= 0)) &&
      /^[0-9a-f]{64}$/.test(text(native.runtimeHash,"runtime digest")), "Incomplete Certora build details");
    build = native as CertoraBuild;
  } catch (error) { changed.push(String(error)); }
  if (!/^8\.22\.0(?:$|[-+])/.test(run.version)) changed.push("Unrecognized Certora report version " + run.version);
  const available = new Set<string>();
  const rules = run.rules.map(r => {
    const result = inspectOutcome(Object.hasOwn(outcomes, r.name) ? outcomes[r.name] : undefined, r);
    const issues: string[] = [];
    for (const name of r.requires ?? []) if (!available.has(name)) issues.push("Unconfirmed premise · " + name);
    if (spec) {
      const {first,last} = sourceRef(run.spec + "#" + r.lines);
      const lines = spec.split(/\r?\n/);
      if (!first || !last || last > lines.length || !new RegExp("^\\s*" + r.kind + "\\s+" + r.name + "\\b", "m")
        .test(lines.slice(first-1,last).join("\n"))) issues.push("Named declaration absent at " + r.lines);
    }
    if (!issues.length && result.outcome === "verified") available.add(r.name);
    return {...r, ...result, issues};
  });
  return {...run, build, revision:commit, files:[...new Set([...required,...files])], rules, changed};
}
