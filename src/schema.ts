import { relationshipKinds } from "./types.ts";
import { local } from "./files.ts";
import type { Check, Dossier, GuidanceEntry, Investigation, Snapshot } from "./types.ts";

type RecordData = Record<string, unknown>;

export function requireThat(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
export function record(data: unknown, fields?: string): asserts data is RecordData {
  requireThat(data && typeof data === "object" && !Array.isArray(data), "Expected an object");
  if (fields) for (const key of Object.keys(data)) {
    requireThat(fields.split(" ").includes(key), "Unexpected field: " + key);
  }
}
export function text(value: unknown, name: string): string {
  requireThat(typeof value === "string" && value.trim(), name + " must be nonempty text");
  return value;
}
// Catch explicit questions and familiar question headings, including after
// a component prefix. Precision and scope still require editorial review.
export function heading(value: unknown, name: string): string {
  const title = text(value, name);
  const direct = /(?:^|·)\s*(?:who|whose|what|which|how|(?:where|when|why)\s+(?:is|are|can|does|do|will))\s/i;
  requireThat(!/[?？\r\n\u2028\u2029]/.test(title) && !direct.test(title),
    "Use a declarative " + name + " on one line. Revise " + JSON.stringify(title) + ". See docs/how-to/write.md.");
  return title;
}
export function slug(value: unknown): string {
  const s = text(value, "id");
  requireThat(/^[a-z][a-z0-9_-]*$/.test(s), "Invalid id: " + s);
  return s;
}
function spockName(value: unknown): void {
  requireThat(/^[A-Za-z_][A-Za-z0-9_]*$/.test(text(value, "Spock identifier")), "Invalid Spock identifier");
}
function texts(list: unknown): string[] {
  if (list === undefined) return [];
  requireThat(Array.isArray(list), "Expected a list of strings");
  return list.map(v => text(v, "entry"));
}
export function rows(value: unknown, name: string, allowEmpty = false): RecordData[] {
  requireThat(Array.isArray(value) && (allowEmpty || value.length), "Expected " + name + " list");
  const ids = new Set<string>();
  for (const row of value) {
    record(row);
    const id = slug(row.id);
    requireThat(!ids.has(id), "Duplicate " + name + " id: " + id);
    ids.add(id);
    heading(row.title, name + " title");
  }
  return value;
}

function cited(path: string): string {
  requireThat(!/(?:^|\/)guidance\/(?:[^/]+\/)+(entry|review)\.json$/i.test(path),
    "Declare guidance as a dependency. This record cannot be evidence: " + path);
  requireThat(!/(?:^|\/)(?:results|assessments)\//i.test(path),
    "Generated results cannot be model inputs: " + path);
  return local(path);
}

export function input(path: string): string {
  requireThat(!path.startsWith("@"), "Use @id/path only for source citations");
  return cited(path);
}

export function sourceRef(ref: string): { path: string; first?: number; last?: number } {
  const match = /^([^#]+)(?:#L([1-9]\d*)(?:-L([1-9]\d*))?)?$/.exec(ref);
  requireThat(match, "Expected a workspace path or @id/path, optionally followed by #L5 or #L5-L9");
  const path = cited(match[1]);
  if (path.startsWith("@")) requireThat(/^@[a-z][a-z0-9_-]*\/.+/.test(path), "Expected @id/path");
  if (!match[2]) return { path };
  const first = Number(match[2]), last = Number(match[3] ?? match[2]);
  requireThat(first <= last && Number.isSafeInteger(last), "Invalid line range: " + ref);
  return { path, first, last };
}

export function terms(map: unknown): void {
  if (map === undefined) return;
  record(map);
  for (const [name, value] of Object.entries(map)) text(value, text(name, "name"));
}

function guidanceRefs(value: unknown) {
  const ids = texts(value).map(slug);
  requireThat(new Set(ids).size === ids.length, "Duplicate guidance entry");
}

// Drafts may have empty fields. Review enforces completeness.
export function guidanceEntry(data: unknown): GuidanceEntry {
  record(data, "kind title summary owner scope guidance limitations reviewWhen sources references");
  requireThat(["term", "unit", "authority", "time", "evidence", "modeling", "convention"].includes(text(data.kind, "kind")),
    "Unknown guidance entry kind");
  heading(data.title, "guidance title");
  for (const key of ["summary", "owner", "scope"]) requireThat(typeof data[key] === "string", "Expected " + key);
  for (const key of ["guidance", "limitations", "reviewWhen", "sources", "references"]) {
    requireThat(Array.isArray(data[key]), "Expected " + key + " list");
    texts(data[key]);
  }
  texts(data.sources).forEach(sourceRef);
  return data as GuidanceEntry;
}

function bindings(value: unknown) {
  record(value);
  requireThat(Object.keys(value).length, "Provide nonempty bindings");
  for (const [name, key] of Object.entries(value)) {
    spockName(name);
    text(key, "snapshot key");
  }
}

export function mapping(value: unknown): import("./types.ts").Mapping {
  record(value, "init bind assumptions unknowns");
  for (const part of text(value.init, "initializer").split("::")) spockName(part);
  bindings(value.bind);
  texts(value.assumptions);
  texts(value.unknowns);
  return value as import("./types.ts").Mapping;
}

function checks(data: unknown, investigation: boolean): asserts data is Check[] {
  for (const c of rows(data, "check", true)) {
    record(c, "id title scope spec model mode trace snapshot mapping startTrace bind assumptions maxStates intent boundary evidence implementationEvidence extension guidance support");
    support(c.support);
    guidanceRefs(c.guidance);
    requireThat(c.scope === undefined || c.scope === "design" || c.scope === "operational" || (investigation && c.scope === "counterfactual"),
      "Expected design or operational scope. Counterfactuals belong in investigations.");
    const file = input(text(c.spec, "spec"));
    requireThat(file.endsWith(".spock"), "Expected a native .spock spec");
    if (c.extension !== undefined) {
      const extension = input(text(c.extension, "extension"));
      requireThat(extension.endsWith(".spock") && extension !== file, "Expected a different native .spock extension");
    }
    spockName(c.model);
    const mode = c.mode === undefined ? "check" : c.mode;
    requireThat(mode === "check" || mode === "trace" || mode === "prove", "Invalid Spock mode");
    requireThat((mode === "trace") === (c.trace !== undefined), "Only trace mode requires a trace file");
    if (mode === "trace") {
      const trace = input(text(c.trace, "trace"));
      requireThat(trace !== file, "Trace and spec paths must differ");
    }
    if (c.snapshot !== undefined) {
      input(text(c.snapshot, "snapshot"));
      requireThat(c.scope !== "design", "A snapshot needs an operational or counterfactual check");
      requireThat(c.bind !== undefined || c.mapping !== undefined || mode === "trace", "Bind the snapshot to model constants or a trace");
    }
    requireThat(c.scope !== "operational" || c.snapshot !== undefined, "Operational checks require a snapshot");
    if (c.bind !== undefined) {
      requireThat(c.snapshot, "Provide a snapshot for bindings");
      bindings(c.bind);
    }
    if (c.mapping !== undefined) {
      requireThat(c.snapshot, "A mapping needs a snapshot");
      input(text(c.mapping, "mapping"));
    }
    if (c.startTrace !== undefined) {
      requireThat(c.snapshot && (c.mapping || c.bind) && mode !== "trace",
        "A startTrace needs bound inputs in check or prove mode");
      input(text(c.startTrace, "startTrace"));
      requireThat(![file, c.extension, c.snapshot, c.mapping].includes(c.startTrace), "Use a separate startTrace file");
    }
    if (c.maxStates !== undefined) {
      requireThat(mode !== "prove" && Number.isSafeInteger(c.maxStates) && Number(c.maxStates) > 0,
        "maxStates must be a positive integer in check or trace mode");
    }
    texts(c.assumptions);
    texts(c.evidence).forEach(input);
    texts(c.implementationEvidence).forEach(input);
    if (c.boundary !== undefined) text(c.boundary, "boundary");
    if (c.intent !== undefined) requireThat(
      ["safety", "possibility", "preservation", "progress", "policy", "conformance"].includes(text(c.intent, "intent")),
      "Unknown intent");
  }
}

export function deployment(data: unknown): import("./types.ts").Deployment {
  const fields = "name network address revision description";
  record(data, fields);
  for (const name of fields.split(" ")) text(data[name], name);
  return data as import("./types.ts").Deployment;
}

export function distinct(list: unknown, name: string, required = true): string[] {
  const items = texts(list);
  requireThat(!required || items.length, "Expected at least one " + name);
  requireThat(new Set(items.map(s => s.trim())).size === items.length, "Duplicate " + name);
  return items;
}

function relationships(b: RecordData) {
  if (b.relationships === undefined) return;
  const checks = b.checks as Check[];
  for (const link of rows(b.relationships, "relationship", true)) {
    record(link, "id title from to kind when check");
    for (const field of ["from", "to"]) {
      const key = text(link[field], "relationship " + field);
      requireThat(/^[a-z][a-z0-9_-]*(\/[a-z][a-z0-9_-]*)*$/.test(key), "Invalid participant key: " + key);
    }
    requireThat(relationshipKinds.some(k => k === link.kind), "Expected relationship kind " + relationshipKinds.join(", "));
    if (link.when !== undefined) text(link.when, "relationship condition");
    if (link.check !== undefined) requireThat(checks.some(c => c.id === link.check),
      "Unknown local check for relationship " + link.id + ": " + link.check);
    requireThat(texts(b.sources).length || (Array.isArray(b.support) && b.support.length) ||
      checks.some(c => c.id === link.check && (c.support?.length || c.implementationEvidence?.length || c.evidence?.length)),
      "Cite the behavior source or supporting evidence for relationship " + link.id);
  }
}

function conditions(value: unknown, behaviors: Set<string>) {
  if (value === undefined) return;
  for (const c of rows(value, "condition", true)) {
    record(c, "id title meaning behaviors predicates limits");
    text(c.meaning, "condition meaning");
    for (const ref of distinct(c.behaviors, "condition behavior")) {
      requireThat(behaviors.has(ref), "Unknown behavior in condition " + c.id + ": " + ref + ". Use section/behavior.");
    }
    for (const name of distinct(c.predicates, "predicate", false)) {
      requireThat(/^[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*$/.test(name), "Expected a Spock predicate name: " + name);
    }
    texts(c.limits);
  }
}

function comparisonGroups(value: unknown, members: Set<string>) {
  if (value === undefined) return;
  for (const g of rows(value, "comparison group", true)) {
    record(g, "id title premises outcomes alternatives sameBindings");
    requireThat(g.sameBindings === undefined || typeof g.sameBindings === "boolean", "Expected boolean sameBindings");
    distinct(g.premises, "comparison premise");
    distinct(g.outcomes, "comparison outcome");
    requireThat(Array.isArray(g.alternatives) && g.alternatives.length >= 2,
      "Comparison group " + g.id + " needs at least two alternatives");
    const seen = new Set<string>();
    for (const a of g.alternatives) {
      record(a, "check change");
      const ref = text(a.check, "alternative check");
      requireThat(members.has(ref), "Unknown check in comparison group " + g.id + ": " + ref +
        ". Use a local check id or an address declared in baseline or uses.");
      requireThat(!seen.has(ref), "Duplicate alternative in comparison group " + g.id + ": " + ref);
      seen.add(ref);
      text(a.change, "alternative change");
    }
  }
}

function coverageGoal(value: unknown) {
  if (value === undefined) return;
  record(value, "target remaining");
  text(value.target, "coverage target");
  requireThat(Array.isArray(value.remaining), "Expected a list of remaining coverage items");
  const items = texts(value.remaining).map(item => item.trim());
  requireThat(new Set(items).size === items.length, "Duplicate remaining coverage item");
}

export function dossier(value: unknown): Dossier {
  record(value, "kind title summary revision modules scope actors state conditions coverageGoal relationships limitations deployments deploymentFiles guidance facts");
  if (value.facts !== undefined) facts(value.facts);
  guidanceRefs(value.guidance);
  requireThat(value.kind === "codebase" || value.kind === "system", "Expected kind codebase or system");
  heading(value.title, "dossier title");
  text(value.summary, "summary");
  text(value.revision, "revision");
  if (value.scope !== undefined) text(value.scope, "scope");
  coverageGoal(value.coverageGoal);
  terms(value.actors);
  terms(value.state);
  texts(value.relationships);
  texts(value.limitations);
  if (value.deployments !== undefined) {
    record(value.deployments);
    for (const [key, d] of Object.entries(value.deployments)) {
      slug(key);
      deployment(d);
    }
  }
  if (value.deploymentFiles !== undefined) {
    record(value.deploymentFiles);
    for (const [id, path] of Object.entries(value.deploymentFiles)) {
      slug(id);
      requireThat(!Object.hasOwn(value.deployments ?? {}, id), "Duplicate deployment: " + id);
      input(text(path, "deployment file"));
    }
  }
  const behaviors = new Set<string>();
  for (const m of rows(value.modules, "section", true)) {
    record(m, "id title behaviors coverageGoal");
    coverageGoal(m.coverageGoal);
    for (const b of rows(m.behaviors, "behavior", true)) {
      record(b, "id title description implications assumptions sources checks participants unchanged refusal limitations guidance support relationships propositions example");
      support(b.support);
      behaviors.add(m.id + "/" + b.id);
      guidanceRefs(b.guidance);
      text(b.description, "description");
      texts(b.implications);
      texts(b.assumptions);
      const participants = texts(b.participants);
      requireThat(new Set(participants).size === participants.length, "Duplicate participant in " + m.id + "/" + b.id);
      for (const name of participants) {
        requireThat(value.actors && Object.hasOwn(value.actors, name),
          "Unknown participant " + name + " in " + m.id + "/" + b.id + ". Declare it in actors.");
      }
      texts(b.unchanged);
      texts(b.limitations);
      if (b.refusal !== undefined) text(b.refusal, "refusal");
      texts(b.sources).forEach(sourceRef);
      checks(b.checks, false);
      relationships(b);
    }
  }
  conditions(value.conditions, behaviors);
  return value as Dossier;
}

export function investigation(value: unknown): Investigation {
  record(value, "title objective question baseline uses assumptions groups checks conclusion limitations guidance support");
  support(value.support);
  guidanceRefs(value.guidance);
  heading(value.title, "investigation title");
  requireThat(value.objective !== undefined,
    "Add a declarative objective to the investigation. Keep the original question only as optional provenance. See docs/how-to/write.md.");
  heading(value.objective, "investigation objective");
  if (value.question !== undefined) text(value.question, "original question");
  const references = texts(value.uses);
  if (value.baseline !== undefined) references.unshift(text(value.baseline, "baseline"));
  requireThat(new Set(references).size === references.length, "Duplicate investigation reference");
  for (const ref of references) {
    const parts = ref.split("/");
    requireThat(parts.length === 4, "Expected a dossier/section/behavior/check address");
    parts.forEach(slug);
  }
  texts(value.limitations);
  texts(value.assumptions);
  checks(value.checks, true);
  comparisonGroups(value.groups, new Set([...references, ...value.checks.map(c => c.id)]));
  if (value.conclusion !== undefined) {
    record(value.conclusion, "text comparison");
    text(value.conclusion.text, "conclusion text");
    requireThat(/^[0-9a-f]{64}$/.test(text(value.conclusion.comparison, "comparison digest")),
      "Supply the comparison digest from investigate --json");
  }
  return value as Investigation;
}

export function snapshot(value: unknown): Snapshot {
  record(value, "kind asOf source values deployment block");
  requireThat(value.kind === "recorded" || value.kind === "illustrative", "Label the snapshot recorded or illustrative");
  text(value.asOf, "asOf");
  text(value.source, "source");
  if (value.deployment !== undefined) slug(value.deployment);
  if (value.block !== undefined) {
    const block = value.block;
    record(block, "network number hash address peers");
    text(block.network, "network");
    text(block.address, "address");
    text(block.hash, "block hash");
    requireThat(Number.isSafeInteger(block.number) && Number(block.number) >= 0, "Invalid block number");
    requireThat(value.kind === "recorded" && value.deployment, "A block needs a recorded deployment");
    if (block.peers !== undefined) {
      record(block.peers);
      for (const [id, address] of Object.entries(block.peers)) {
        requireThat(slug(id) !== value.deployment, "Do not repeat the primary deployment in block.peers");
        text(address, "Peer address for " + id);
      }
    }
  }
  record(value.values);
  for (const [k, v] of Object.entries(value.values)) {
    text(k, "snapshot key");
    requireThat(typeof v === "boolean" || Number.isSafeInteger(v) || typeof v === "string",
      "Use safe integers, booleans or strings. Keep large raw amounts as strings.");
  }
  return value as Snapshot;
}

export function support(value: unknown) {
  if (value === undefined) return;
  requireThat(Array.isArray(value), "Expected a support list");
  const seen = new Set<string>();
  for (const link of value) {
    record(link, "record relation basis");
    const address = text(link.record, "record");
    const parts = address.split("/");
    requireThat(parts.length === 3 && parts[0] === "evidence", "Expected evidence/owner/id");
    parts.slice(1).forEach(slug);
    requireThat(!seen.has(address), "Duplicate evidence link " + address);
    seen.add(address);
    requireThat(["assumed","reviewed","differential"].includes(text(link.relation, "relation")), "Expected assumed, reviewed or differential");
    text(link.basis, "basis");
  }
}

function facts(data: unknown) {
  for (const fact of rows(data, "fact", true)) {
    const fields = "id kind title statement assumptions limits files ";
    text(fact.statement, "statement");
    for (const k of ["assumptions","limits","files"]) {
      requireThat(Array.isArray(fact[k]), "Expected " + k);
      texts(fact[k]);
    }
    const files = texts(fact.files).map(input);
    requireThat(files.length && files.length === new Set(files).size, "Specify distinct evidence input files");
    if (fact.kind === "theorem") {
      record(fact, fields + "project module declaration");
      const dir = input(text(fact.project, "project")) + "/";
      for (const key of ["module","declaration"]) {
        requireThat(/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/.test(text(fact[key], key)), "Expected qualified Lean " + key);
      }
      requireThat(files.every(p => p.startsWith(dir)), "Theorem files must be inside the Lean project");
      for (const path of ["lean-toolchain", "lakefile.toml", String(fact.module).replaceAll(".","/") + ".lean"]) {
        requireThat(files.includes(dir + path), "Missing project input " + dir + path);
      }
    } else {
      record(fact, fields + "method output");
      requireThat(fact.kind === "calculation" || fact.kind === "execution", "Expected theorem, calculation or execution");
      text(fact.method, "method");
      requireThat(!files.includes(input(text(fact.output, "output"))), "Output must differ from inputs");
    }
  }
}
