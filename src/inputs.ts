import { existsSync } from "node:fs";
import { citationDigest, digest, json, read, resolveFile } from "./files.ts";
import { resolveSource } from "./sources.ts";
import { input, mapping, snapshot, sourceRef } from "./schema.ts";
import type { Check, Deployment, Mapping, Snapshot } from "./types.ts";

export type Plan = {
  address: string;
  manifest?: string;
  check: Check;
  mapping?: Mapping;
  bind?: Check["bind"];
  startDigest?: string;
  startSpec?: string;
  appended?: {file:string; offset:number};
  model: string;
  files: Map<string, string>;
  inputs: Record<string, string>;
  digest: string;
  implementation: Record<string, string>;
  operation: Record<string, string>;
  reasoning?: Record<string, string>;
  reasoningProblems?: string[];
  implementationProblems: string[];
  operationProblems: string[];
  blocked?: string;
  observation?: Snapshot;
  deploymentIds?: string[];
  problem?: string;
  sources: string[];
};

// Discover files to copy, never interpret Spock. A missed import fails in
// the isolated run. Only a single-item import can share a module prefix.
function specs(root: string, entry: string, files: Map<string, string>): void {
  if (files.has(entry)) return;
  const source = read(root, input(entry));
  files.set(entry, source);
  const code = source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, " ");
  for (const match of code.matchAll(/\buse\s+((?:[a-zA-Z_]\w*\s*::\s*)*[a-zA-Z_]\w*)/g)) {
    const parts = match[1].split(/\s*::\s*/);
    const rest = code.slice(match.index + match[0].length);
    const wholeModule = /^\s*(?:::\s*[*{]|(?:as\s+\w+\s*)?\{)/.test(rest);
    const shortest = wholeModule ? parts.length : Math.max(1, parts.length - 1);
    for (let end = parts.length; end >= shortest; end--) {
      const file = parts.slice(0, end).join("/") + ".spock";
      if (existsSync(resolveFile(root, file))) specs(root, file, files);
    }
  }
}

function observationFor(root: string, c: Check, bind: Check["bind"]): Snapshot | undefined {
  if (!c.snapshot) return;
  const s = snapshot(json(read(root, c.snapshot), c.snapshot, true));
  if (!bind) return s;
  const values = Object.entries(bind).map(([name, key]) => {
    const value = s.values[key];
    if (!Object.hasOwn(s.values, key) || !(typeof value === "boolean" || Number.isSafeInteger(value))) {
      throw new Error("Binding " + name + " requires a boolean or safe integer at " + c.snapshot + "#" + key);
    }
    return [key, value];
  });
  return { ...s, values: Object.fromEntries(values) };
}

export function sourceDigest(root: string, ref: string) {
  return citationDigest(root, ref, () => {
    const { path, first, last } = sourceRef(ref);
    const { text: full, pin } = resolveSource(root, path);
    if (!first || !last) return digest({ pin, full });
    const lines = full.replace(/\n$/, "").split(/\r?\n/);
    if (lines.length < last) throw new Error("Missing source lines: " + ref);
    return digest({ pin, lines: lines.slice(first - 1, last) });
  });
}

// A block can include calls to several installations. Resolve all of them
// against the same owner set, without pulling unrelated deployments into scope.
export function installationIds(s?: Snapshot): string[] {
  return s?.deployment ? [s.deployment, ...Object.keys(s.block?.peers ?? {})] : [];
}

function sameAddress(a: string, b: string) {
  return a === b || (/^0x[\da-f]{40}$/i.test(a) && a.toLowerCase() === b.toLowerCase());
}

export function prepare(
  root: string, address: string, check: Check, context: unknown, sources: string[], deployments?: Record<string, Deployment>,
  shared?: { inputs: Record<string, string>; problem?: string; blocked?: string },
  ambiguous?: ReadonlySet<string>,
  unavailable?: Record<string, string>,
): Plan {
  const files = new Map<string, string>();
  // A native receipt answers one executable question. Correspondence to code
  // and the origin of observed values have independent review lifetimes.
  const { spec, extension, model, mode = "check", maxStates, trace, bind: inline, mapping: path,
    startTrace, evidence, implementationEvidence, support, snapshot: checkpoint, ...description } = check;
  const claim = { ...description, scope: description.scope ?? (checkpoint ? "operational" : "design") };
  const inputs: Record<string, string> = {};
  const implementation: Record<string, string> = { "@context": digest(context), "@claim": digest(claim), ...shared?.inputs };
  const operation: Record<string, string> = {};
  const plan: Plan = { address, check, model, files, inputs, digest: "", sources, implementation, operation,
    implementationProblems: [], operationProblems: [], blocked: shared?.blocked };
  const message = (error: unknown) => error instanceof Error ? error.message : String(error);
  try {
    if (path) {
      const fields = mapping(json(read(root, path), path));
      for (const name of Object.keys(inline ?? {})) {
        if (Object.hasOwn(fields.bind, name)) throw new Error("Duplicate binding in " + path + ": " + name);
      }
      plan.mapping = fields;
      operation["@mapping:" + path] = digest(fields);
    }
    const bind = plan.bind = plan.mapping ? { ...plan.mapping.bind, ...inline } : inline;
    inputs["@check"] = digest({ spec, extension, model, mode, maxStates, trace, bind });
    specs(root, spec, files);
    if (extension) {
      if (files.has(extension)) throw new Error("Extension is already imported");
      specs(root, extension, files);
    }
    if (trace) {
      if (files.has(trace)) throw new Error("A spec cannot be a trace");
      files.set(trace, read(root, trace));
    }
    for (const [file, content] of files) inputs["file:" + file] = digest(content);
    if (extension) {
      plan.appended = {file:extension,offset:files.get(spec)!.split("\n").length};
      files.set(spec, files.get(spec) + "\n" + files.get(extension) + "\n");
    }
    let obs: Snapshot | undefined;
    try { obs = observationFor(root, check, bind); }
    catch (error) {
      if (bind) throw error;
      plan.blocked = message(error);
      plan.operationProblems.push(plan.blocked);
    }
    if (obs && checkpoint) {
      operation["@snapshot:" + checkpoint] = digest(obs);
      operation["@claim"] = digest(claim);
      if (bind) {
        plan.model = "dossier_snapshot";
        const body = Object.entries(bind).sort(([a], [b]) => a === b ? 0 : a < b ? -1 : 1).map(([name, key]) =>
          "    const " + name + " = " + obs.values[key] + ";").join("\n");
        const derived = files.get(spec) + "\nmodel " + plan.model + " {\n    .." +
          model + ";\n" + body + "\n}\n";
        files.set(spec, derived);
        inputs["@boundModel"] = digest(derived);
      }
      const ids = installationIds(obs);
      plan.deploymentIds = ids.filter(id => !ambiguous?.has(id));
      for (const id of ids) {
        if (unavailable && Object.hasOwn(unavailable, id)) plan.operationProblems.push("Unavailable deployment: " + id + " · " + unavailable[id]);
        else if (ambiguous?.has(id)) plan.operationProblems.push("Ambiguous deployment: " + id);
        else if (!deployments || !Object.hasOwn(deployments, id)) plan.operationProblems.push("Unknown deployment: " + id);
        else {
          const installation = deployments[id];
          operation["deployment:" + id] = digest(installation);
          if (obs.block) {
            const observed = id === obs.deployment ? obs.block.address : obs.block.peers![id];
            if (installation.network !== obs.block.network || !sameAddress(installation.address, observed)) {
              plan.operationProblems.push("Checkpoint belongs to a different deployment: " + id);
            }
          }
        }
      }
      if (plan.operationProblems.length) plan.blocked = plan.operationProblems.join(", ");
      else plan.observation = obs;
    }
  } catch (error) {
    plan.problem = message(error);
  }
  // Replay a separately supplied observation. Its bytes affect the operation
  // assessment without invalidating a separately checked property.
  if (startTrace) {
    try {
      if (files.has(startTrace)) throw new Error("Start trace overlaps a specification");
      const text = read(root, startTrace);
      const lines = text.trim().split("\n");
      if (lines.length !== 1) throw new Error("Expected one initial observation");
      const frame = json(text, startTrace, true) as { state?: unknown };
      const state = frame?.state;
      if (!state || typeof state !== "object" || Array.isArray(state) ||
          Object.keys(frame).length !== 1 || !Object.values(state).some(value => value !== null)) {
        throw new Error("Expected a single nonempty state with no action");
      }
      // Spock trace cannot evaluate branching properties. Inherit the exact
      // configured start and assumptions, omitting property checks for this replay.
      const replay = "\nmodel dossier_start {\n    .." + plan.model +
        ";\n    properties = [];\n    invariants = [];\n    step_properties = [];\n    expect = ok;\n}\n";
      if (!plan.problem) plan.startSpec = files.get(spec)! + replay;
      plan.startDigest = operation["@startTrace:" + startTrace] = digest({ startTrace, text, replay });
      files.set(startTrace, text);
    } catch (error) { plan.operationProblems.push("Start trace " + startTrace + " · " + message(error)); }
  }
  // Keep working through missing evidence. It must never gate a native run.
  for (const ref of sources) {
    try { implementation["source:" + ref] = sourceDigest(root, ref); }
    catch (error) { plan.implementationProblems.push("source:" + ref + " · " + message(error)); }
  }
  for (const ref of implementationEvidence ?? []) {
    try { implementation["evidence:" + ref] = digest(read(root, ref)); }
    catch (error) { plan.implementationProblems.push("evidence:" + ref + " · " + message(error)); }
  }
  for (const ref of evidence ?? []) {
    try { (checkpoint ? operation : implementation)["evidence:" + ref] = digest(read(root, ref)); }
    catch (error) { (checkpoint ? plan.operationProblems : plan.implementationProblems).push("evidence:" + ref + " · " + message(error)); }
  }
  if (shared?.problem) plan.implementationProblems.push(shared.problem);
  plan.digest = digest({ address, inputs });
  return plan;
}
