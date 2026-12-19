import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { detailLines } from "./certoraDetail.ts";
import { assess, complete } from "./assessment.ts";
import { cacheSources, restoreSources, sourceStatus } from "./sources.ts";
import { methods, methodsText } from "./methods.ts";
import { checkRoot } from "./layout.ts";
import { evidenceText, saveEvidence, supported } from "./evidence.ts";
import { commandFor, describe, findCommands, helpText, options } from "./commands.ts";
import { create, draft, init } from "./create.ts";
import { json, pretty, read, rootPath } from "./files.ts";
import { freeze } from "./freeze.ts";
import { describeGuidance, guidanceInputs, reviewEntry } from "./guidance.ts";
import { modelPath, structure, structureText } from "./structure.ts";
import { captureModels } from "./modelFiles.ts";
import { models, modelsText, compare, compareText } from "./models.ts";
import { claimText, goalText, impactText, inspection, participant, report } from "./report.ts";
import { navigationText, readNavigation } from "./navigation.ts";
import { passageState, ruleAddress, rulePath, ruleStatus, resolveUse } from "./propositions.ts";
import { readCatalog, related, relationships, search } from "./query.ts";
import { buildIndex, indexStatus } from "./store.ts";
import { input, investigation } from "./schema.ts";
import { explore } from "./server.ts";
import { engineVersion } from "./spock.ts";
import type { Catalog, CheckView, InvestigationView } from "./types.ts";
import { catalogAt, execute, inspectModel, lint, load, preview, replay, select, trial } from "./workspace.ts";

const version = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const piped = !process.stdout.isTTY;
const encode = (data: unknown) => piped ? JSON.stringify(data) + "\n" : pretty(data);

function summary(row: CheckView): string {
  const { freshness, result, applicability } = row;
  const changes = [...new Set([...row.changed, ...applicability.changed])];
  return [row.address, row.scope, freshness === "current" ? result?.status : freshness, applicability.status,
    "Spock check  " + row.title, freshness === "current" && result?.detail, changes.length && "Changed  " + changes.join(", ")].filter(Boolean).join("  ");
}

function details(c: CheckView): string[] {
  const s = c.observation;
  const files = [c.spec, c.extension, c.trace].filter(Boolean).join(" + ");
  const lines = [files + " · " + c.model];
  if (c.boundary) lines.push(c.boundary);
  for (const l of c.support ?? []) lines.push(l.record + "  " + l.relation + "  " + l.basis);
  const native = c.result?.native;
  if (native && c.freshness === "current") {
    lines.push("Spock  " + native.model + "  ·  " + native.init + " → " + native.next);
    for (const {kind, name} of native.properties) lines.push("  " + kind + "  " + name);
    if (native.predicates.length) lines.push("  State predicates  " + native.predicates.join(", "));
    if (native.actions.length) lines.push("  Actions  " + native.actions.map(a => a.name).join(", "));
    if (native.fields.length) lines.push("  Fields  " + native.fields.map(f => f.name).join(", "));
    if (native.assumptions.length) lines.push("  Model assumptions  " + native.assumptions.join(", "));
    if (native.constants.length) lines.push("  Constants  " + native.constants.map(c =>
      c.value === undefined ? c.name : c.name + "=" + c.value).join(", "));
  }
  if (c.start && c.snapshot) {
    const start = c.start;
    lines.push(["Inputs", start.basis, start.usage, c.mapping, start.expectedInit && "expects " + start.expectedInit].filter(Boolean).join(" · "));
    if (start.defaults.length) lines.push("Constants without bindings  " + start.defaults.join(", "));
    if (c.startTrace) lines.push("Initial observation  " + (start.compatibility ?? "unconfirmed") + " · " + c.startTrace);
    for (const item of start.assumptions) lines.push("Mapping assumes  " + item);
    for (const item of start.unknowns) lines.push("Unknown  " + item);
    for (const item of start.issues) lines.push("Review  " + item);
  }
  for (const text of c.assumptions ?? []) lines.push("Assumes  " + text);
  if (s) {
    const b = s.block;
    lines.push([s.kind, s.deployment, s.asOf, b?.network, b?.number, b?.address, b?.hash].filter(x => x != null).join(" · "));
    for (const [id, address] of Object.entries(b?.peers ?? {})) lines.push("Peer  " + id + " · " + address);
    for (const owner of c.deploymentOwners ?? []) lines.push("Deployment  " + owner.id + " · " + (owner.revision ?? "unavailable") + " · " + owner.manifest);
    lines.push(s.source, JSON.stringify(s.values));
  }
  for (const key of ["implementation", "operation", "reasoning"] as const) {
    const link = c.applicability[key];
    if (!link) continue;
    lines.push((key === "implementation" ? "Implementation" : key === "reasoning" ? "Reasoning" : "Operational evidence") + "  " + link.status);
    if (link.basis) lines.push((link.status === "linked" ? "Basis  " : "Previous basis  ") + link.basis);
  }
  return lines.map(text => "        " + text);
}

function inquiry(i: InvestigationView, focused = false, selector?: string): string {
  const selected = i.checks.find(c => c.address === selector);
  return [selected && summary(selected),
    "investigations/" + i.id + "  " + i.title, "Objective  " + i.objective, i.manifest,
    selected && "Full comparison  catalog investigations/" + i.id,
    i.conclusionStale && "Previous finding withdrawn. Reassess the comparison.",
    i.conclusion && "Authored finding  " + i.conclusion,
    ...(i.groupIssues ?? []).map(issue => "  Review  " + issue),
    ...(i.support ?? []).map(s => "  " + s.record + "  " + s.relation + "  " + s.basis),
    ...(i.limitations ?? []).map(text => "  Limit  " + text),
    ...(i.assumptions ?? []).map(text => "  Assumes  " + text),
    ...(focused ? (i.groups ?? []).flatMap(g => [
      "  Comparison  " + g.title + " [" + g.id + "]",
      ...g.premises.map(p => "    Shared  " + p),
      ...g.outcomes.map(o => "    Outcome  " + o),
      ...g.alternatives.map(a => "    " + (a.check.includes("/") ? a.check : "investigations/" + i.id + "/" + a.check) + "  " + a.change),
    ]) : []),
    ...(selected ? details(selected) : []),
    ...i.references.flatMap(c => [(i.baseline === c.address ? "  Baseline  " : "  Uses  ") + summary(c),
      ...(focused && !selected ? details(c) : [])]),
    ...i.checks.filter(c => c !== selected).flatMap(c => ["  " + summary(c), ...(focused ? details(c) : [])]),
  ].filter(Boolean).join("\n");
}

function inventory(catalog: Catalog, selector?: string): string {
  const lines: string[] = [];
  for (const e of catalog.evidence ?? []) lines.push(selector ? evidenceText(e) : [e.address, e.status, e.title].join("  "));
  if (catalog.guidance?.length) {
    lines.push("Workspace guidance", ...catalog.guidance.map(g => describeGuidance(g, !!selector)));
  }
  for (const d of catalog.dossiers) {
    lines.push(d.title + "  [" + d.kind + " · " + d.revision + "]", d.manifest ?? d.id, d.summary);
    if (d.coverageGoal) lines.push(...goalText(d.coverageGoal, d.id));
    for (const [id, problem] of Object.entries(d.deploymentIssues ?? {})) lines.push("  Deployment  " + id + " · " + problem);
    if (selector) for (const condition of d.conditions ?? []) {
      lines.push("  Condition  " + condition.title + " [" + condition.id + "]", "    " + condition.meaning,
        "    Behaviors  " + condition.behaviors.map(ref => d.id + "/" + ref).join(", "));
      if (condition.predicates?.length) lines.push("    Spock references  " + condition.predicates.join(", "));
      for (const limit of condition.limits ?? []) lines.push("    Limit  " + limit);
    }
    if (selector) for (const run of d.certora ?? []) {
      lines.push("  Certora  " + run.title + " · " + run.version + " · " + run.compiler);
      for (const text of [...run.assumptions,...run.limits,...run.changed]) lines.push("    " + text);
      for (const rule of run.rules) {
        const address = ruleAddress(d.id,run.id,rule.name);
        lines.push("    " + address + "  " + ruleStatus(run,rule) + "  " + rule.title,
          "      " + run.spec + "#" + rule.lines);
        const notes = selector === address ? detailLines(rule.detail) : (rule.detail?.reasons ?? []);
        for (const issue of [...rule.issues,...notes]) lines.push("      " + issue);
      }
    }
    if (!d.modules.length && !d.certora?.length) lines.push("  No sections documented.");
    for (const m of d.modules) {
      lines.push("  " + m.title + (m.behaviors.length ? "" : "  [no behaviors]"));
      if (m.coverageGoal) lines.push(...goalText(m.coverageGoal, d.id + "/" + m.id).map(line => "    " + line));
      for (const b of m.behaviors) {
        lines.push("    " + b.address + "  " + b.title + (b.checks.length ? "" : b.propositions ? "  [no Spock checks]" : "  [no checks]"));
        const focused = selector === b.address || selector?.startsWith(b.address + "/") || (selector && rulePath(selector));
        if (selector) for (const r of b.relationships ?? []) {
          lines.push("      " + r.from + " → " + r.to + "  " + r.kind + " · " + r.title,
            "      " + b.address + "/relationships/" + r.id + (r.when ? " · " + r.when : "") +
            (r.check ? " · " + b.address + "/" + r.check : ""));
        }
        if (focused) {
          if (b.checks.some(c => c.freshness === "stale" || c.applicability.status === "review")) {
            lines.push("    Evidence changed. Reassess this description before relying on it.");
          }
          lines.push("    " + b.description);
          for (const actor of b.participants ?? []) lines.push("    " + actor + "  " + (d.actors?.[actor] ?? ""));
          if (b.refusal) lines.push("    Refusal  " + b.refusal);
          for (const text of b.unchanged ?? []) lines.push("    Unchanged  " + text);
          for (const text of b.implications ?? []) lines.push("    Operational implication  " + text);
          for (const text of b.assumptions ?? []) lines.push("    Assumes  " + text);
          for (const text of [...d.limitations ?? [], ...b.limitations ?? []]) lines.push("    Limit  " + text);
          for (const ref of b.sources ?? []) lines.push("    Source  " + ref);
        }
        for (const p of b.propositions ?? []) {
          const status = passageState(d,b,catalog.evidence ?? [],p);
          lines.push("      " + b.address + "/propositions/" + p.id + "  " + status + "  " + p.statement);
          if (!focused) continue;
          if (p.when) lines.push("        When  " + p.when);
          for (const u of p.uses) {
            const r = resolveUse(d,b,catalog.evidence ?? [],u);
            const ref = "check" in u ? b.address + "/" + u.check : "fact" in u ? "evidence/" + d.id + "/" + u.fact : u.rule;
            lines.push("        " + u.role + "  " + ref + " · " + (r.ready ? r.outcome : "review") +
              "  " + (r.ready ? u.basis : r.changed.join(" · ") || "Review this use."));
          }
          if (p.exception) lines.push("        Exception  " + p.exception);
          if (p.gap) lines.push("        Open  " + p.gap);
          if (p.consequence && status === "documented") lines.push("        " + p.consequence);
        }
        for (const c of b.checks) {
          lines.push("      " + summary(c));
          if (focused) lines.push(...details(c));
        }
      }
    }
  }
  const focused = !!selector?.startsWith("investigations/");
  const studies = catalog.investigations.map(i => inquiry(i, focused, selector));
  return (focused ? [...studies, ...lines] : [...lines, ...studies]).join("\n") ||
    "Empty workspace. Use dossier init, then new guidance, new codebase, new system or new investigation. See dossier --help.";
}

function status(rows: CheckView[], incomplete = false) {
  if (incomplete || !rows.length || !rows.every(complete)) return 2;
  return rows.some(c => ["violated", "diverges"].includes(c.result!.status)) ? 1 : 0;
}

let protocolMode = false;
async function main() {
  const { positionals, values } = parseArgs({allowPositionals:true, options});
  const [cmd, arg, id] = positionals;
  protocolMode = cmd === "mcp" && !values.help && !values.version;
  const grouped = cmd === "new" || cmd === "cli";
  const name = grouped && arg ? cmd + " " + arg : cmd;
  function print(data: unknown, message: string | (() => string), useJSON = piped) {
    if (values.json || (!values.text && useJSON)) return void process.stdout.write(encode(data));
    process.stdout.write((typeof message === "function" ? message() : message) + "\n");
  }
  if (values.json && values.text) throw new Error("Choose either --json or --text.");
  if (values.version) return print({version}, version, false);
  const groupHelp = grouped && positionals.length === 1 &&
    Object.keys(values).every(key => ["root", "json", "text"].includes(key));
  if (values.help || cmd === undefined || cmd === "help" || groupHelp) {
    const help = helpText(version, cmd === "help" ? positionals.slice(1).join(" ") : name);
    return print({help}, help, false);
  }
  const command = commandFor(name);
  const args = positionals.slice(grouped ? 2 : 1);
  const usage = "See dossier " + name + " --help.";
  for (const key of Object.keys(values) as (keyof typeof values)[]) {
    const value = values[key];
    if (!["json","text","root"].includes(key) && !command.flags?.includes(key)) {
      throw new Error("Invalid --" + key + " for " + name + ". " + (key === "status" ? "Use index --status." : usage));
    }
    if (typeof value === "string" && !value.trim()) throw new Error("Expected a value for --" + key + ". " + usage);
    if ((key === "limit" || key === "offset") && !/^\d+$/.test(String(value))) throw new Error("Invalid --" + key + " for " + name);
  }
  for (const flag of command.required ?? []) {
    if (!values[flag]) throw new Error("Specify --" + flag + ". " + usage);
  }
  const max = cmd === "schema" ? 2 : command.argument ? 1 : 0;
  if (args.length > max || (max && !command.optional && !args.length) || args.some(a => !a.trim())) {
    throw new Error("Invalid arguments for " + name + ". " + usage);
  }
  if (cmd === "schema") {
    const target = args.join(" ");
    return print(describe(commandFor(target)), () => helpText(version, target), true);
  }
  if (cmd === "cli") {
    const matches = findCommands(id);
    return print(matches, () => matches.map(c => c.command + "  " + c.summary).join("\n") || "No matching commands.", true);
  }
  if (values.review && !arg) throw new Error("Use guidance <id> --review");
  if (cmd === "doctor") {
    const spock = engineVersion();
    return print({ version, node: process.version, spock }, "Dossier " + version + " · Node " + process.version + " · Spock " + spock);
  }
  const root = rootPath(values.root ?? ".");
  if (cmd === "mcp") {
    if (values.text || values.json) throw new Error("MCP uses its own stdio protocol. Omit --text and --json.");
    const { serve } = await import("./mcp.ts");
    return serve(root, version);
  }
  if (cmd === "methods") {
    const result = methods(root,{address:arg,skill:values.skill,topic:values.topic});
    if (result.issues.length) process.exitCode = 2;
    return print(result,()=>methodsText(result));
  }
  if (cmd === "sources") {
    if (values.from && values["from-workspace"]) throw new Error("Choose --from or --from-workspace");
    if (values.from && !arg) throw new Error("Use sources <id> --from <directory>");
    checkRoot(root);
    const rows = values["from-workspace"] ? restoreSources(root, values["from-workspace"], arg) :
      values.from ? cacheSources(root, arg, values.from) : sourceStatus(root, arg);
    if (rows.some(r => r.status !== "available")) process.exitCode = 2;
    return print(rows, rows.map(r => [r.ref, r.status, r.repository, r.commit, r.sha256, r.location, r.problem]
      .filter(Boolean).join("  ")).join("\n") || "No pinned sources.");
  }
  if (cmd === "init") {
    init(root);
    return print({ root }, "Workspace ready at " + root);
  }
  if (cmd === "new") {
    const { title, baseline, objective, question } = values;
    const fields = { title, baseline, objective, question, parent: values.in };
    if (values["dry-run"]) {
      const plan = draft(root, arg, id, fields);
      return print({dryRun:true, ...plan}, () => "Would create " + plan.path + "\n" + pretty(plan.record).trimEnd());
    }
    const path = create(root, arg, id, fields);
    const next = arg === "codebase" || arg === "system"
      ? "Place " + id + " in dossiers/navigation.json and run dossier navigation --check." : undefined;
    return print({ path, next }, "Created " + path + (next ? "\n" + next : ""));
  }
  if (cmd === "explore") {
    const port = values.port ?? "3677";
    if (!/^\d+$/.test(port) || Number(port) > 65535) throw new Error("Expected port 0–65535");
    const { url } = await explore(root, Number(port), arg);
    return print({ url }, "Dossier Explorer  " + url);
  }
  if (cmd === "navigation") {
    const {dossiers} = readCatalog(root);
    const nav = readNavigation(root, dossiers);
    if (values.check && nav.mode === "folders" && !nav.issues.length) nav.issues.push("Missing " + nav.file);
    if (values.check && nav.issues.length) process.exitCode = 2;
    return print(nav, () => navigationText(nav, dossiers));
  }
  if (cmd === "index") {
    const info = values.status ? indexStatus(root) : buildIndex(root);
    return print(info, [info.status, info.path, "records" in info ? info.records + " records, " + info.links + " links" : info.reason].filter(Boolean).join("  "));
  }
  if (cmd === "search" || cmd === "related" || cmd === "relationships") {
    const page = { limit: values.limit ? Number(values.limit) : undefined, offset: values.offset ? Number(values.offset) : undefined };
    if (cmd === "relationships") {
      const rows = relationships(root, arg, { ...page, direction: values.direction, kind: values.relation });
      return print(rows, () => rows.map(r => {
        const c = r.proposition;
        return [r.from + " → " + r.to + "  " + r.kind + " · " + r.title, r.when && "  " + r.when,
          "  " + r.address + "  " + r.revision,
          c && "  Proposition  " + [c.address, c.freshness, c.status, c.applicability, c.checkpoint?.asOf].filter(Boolean).join("  "),
        ].filter(Boolean).join("\n");
      }).join("\n") || "No documented relationships in this selection.");
    }
    if (cmd === "search") {
      const rows = search(root, arg ?? "", { ...page, kind: values.kind });
      return print(rows, rows.map(r => [r.address, r.kind, r.status, r.scope, r.applicability,
        r.implementation && "implementation " + r.implementation, r.operation && "operation " + r.operation, r.reasoning && "reasoning " + r.reasoning, r.kind === "check" && "Spock check", r.title,
        r.kind === "investigation" && r.summary, r.manifest].filter(Boolean).join("  ")).join("\n") || "No matching records.");
    }
    const rows = related(root, arg, page);
    return print(rows, rows.map(r => [r.from, r.relation, r.to].join("  ")).join("\n") || "No related records.");
  }
  if (cmd === "evidence") {
    const rows = (readCatalog(root).evidence ?? []).filter(v => !arg || v.address === arg);
    if (arg && !rows.length) throw new Error("Unknown evidence address: " + arg);
    return print(arg ? rows[0] : rows, () => rows.map(evidenceText).join("\n\n") || "No evidence records.");
  }
  if (cmd === "certora") {
    const parts=arg.split("/");
    if (parts.length!==2 || !parts.every(Boolean)) throw new Error("Choose a dossier and run, such as osm/pause");
    const {certoraProject}=await import("./certoraProject.ts");
    const dossier=load(root,undefined,parts[0]).catalog.dossiers.find(d=>d.id===parts[0]);
    if (!dossier) throw new Error("Unknown dossier " + parts[0]);
    const report=certoraProject(root,dossier,parts[1],{from:values.from,out:values.out,dryRun:values["dry-run"]});
    if (report.outcomes) {
      if (report.outcomes.some(r=>r.issues.length || !["verified","violated"].includes(r.outcome))) process.exitCode=2;
      else if (report.outcomes.some(r=>r.outcome==="violated")) process.exitCode=1;
    }
    return print(report,()=>[
      report.selection + " · " + report.revision,
      ...report.files.map(f=>"  " + f.file + " ← " + f.path),
      ...(report.outcomes?.flatMap(r=>[r.name + " · " + r.outcome, ...[...r.issues,...detailLines(r.detail)].map(line=>"  "+line)]) ??
        report.rules.map(name=>"  " + name)),
      report.build && "Prover runtime SHA-256  " + report.build.runtimeHash,
      report.comparison && "Compared with the retained run  " + [
        "Build settings " + (report.comparison.settingsMatch ? "match" : "differ"),
        "runtime bytes " + (report.comparison.runtimeMatches ? "match" : "differ"),
        "report bytes " + (report.comparison.reportMatches ? "match" : "differ"),
      ].join(" · "),
      report.folder && (report.dryRun ? "Would stage in " : "Staged in ") + report.folder,
      report.report && (report.dryRun ? "Would retain " : "Retained ") + report.report
    ].filter(Boolean).join("\n"));
  }
  if (cmd === "models") {
    if (values.capture) {
      if (!arg || arg.includes("/") || values.structure) throw new Error("Use models <dossier> --capture [--dry-run]");
      const workspace = load(root,undefined,arg);
      if (!values["dry-run"]) engineVersion();
      const result = captureModels(root,workspace.catalog.dossiers[0],workspace.plans,inspectModel,!!values["dry-run"]);
      return print(result,(result.dryRun ? "Would capture " : "Captured ") + result.checks + " selections in " + result.path);
    }
    if (values["dry-run"]) throw new Error("Use --dry-run with --capture");
    if (values.structure || arg && modelPath(arg)) {
      if (!arg || arg.startsWith("investigations/") || arg === "investigations") throw new Error("Select a dossier, section, behavior, proposition or standing check for --structure");
      const result = structure(readCatalog(root,arg));
      if (!result.dossiers.length) throw new Error("No dossier selections at " + arg);
      return print(result,() => structureText(result));
    }
    const groups = models(readCatalog(root, arg));
    return print(groups, () => modelsText(groups));
  }
  if (cmd === "compare") {
    const comparison = compare(readCatalog(root), arg, values.with!);
    return print(comparison, () => compareText(comparison));
  }
  if (cmd === "catalog") {
    let catalog = readCatalog(root, arg);
    if (values.participant) catalog = participant(catalog, values.participant);
    return print(catalog, () => arg && modelPath(arg) ? structureText(structure(catalog)) : inventory(catalog, arg));
  }
  if (cmd === "guidance" && !values.review) {
    const entries = readCatalog(root, "guidance").guidance ?? [];
    if (!arg) {
      return print(entries, entries.map(g => describeGuidance(g)).join("\n") || "No workspace guidance. Start with dossier new guidance <id>.");
    }
    const entry = entries.find(g => g.id === arg);
    if (!entry) throw new Error("Unknown guidance entry: " + arg);
    return print(entry, describeGuidance(entry, true));
  }
  let ws = load(root);
  if (cmd === "prove" || cmd === "attest") {
    const plan = ws.evidence.get(arg);
    if (!plan) throw new Error("Expected an exact evidence address: " + arg);
    saveEvidence(root, plan, cmd, values.basis, values.failed);
    const view = load(root).evidence.get(arg)!.view;
    process.exitCode = supported(view) ? 0 : 2;
    return print(view, evidenceText(view));
  }
  if (cmd === "guidance") {
    if (!ws.guidance.has(arg)) throw new Error("Unknown guidance entry: " + arg);
    reviewEntry(root, arg);
    const entry = load(root).guidance.get(arg)!.view;
    return print(entry, describeGuidance(entry, true));
  }
  if (cmd === "lint") {
    catalogAt(ws, arg);
    engineVersion();
    const rows = lint(ws, select(ws,arg), !!values["no-search"]);
    if (rows.some(row => row.error)) process.exitCode = 2;
    return print(rows, () => rows.map(row => {
      const scope = row.search ? "search limit " + row.maxDistinct : "static only";
      const label = row.address + "  " + row.model + "  " + scope;
      if (!row.report) return label + "\n  Unavailable  " + row.error;
      const findings = row.report.lints.map(f => {
        const loc = f.location;
        const where = loc ? [loc.file, loc.line, loc.column].join(":") : undefined;
        return "  " + [f.severity, f.code, where, f.message].filter(Boolean).join("  ");
      });
      return [label, ...findings.length ? findings : ["  No findings"]].join("\n");
    }).join("\n"));
  }
  if (cmd === "replay") {
    catalogAt(ws, arg);
    engineVersion();
    const rows = replay(ws, select(ws,arg));
    if (rows.some(r => r.status !== "reproduced")) process.exitCode = 2;
    return print(rows, () => rows.map(r => [r.address,r.status,r.actual?.status,r.reason,
      r.actual?.start && "initial " + r.actual.start.status,"applicability " + r.applicability].filter(Boolean).join("  ")).join("\n"));
  }
  if (cmd === "freeze") {
    if (!values.out) throw new Error("Specify --out <new-directory>");
    const path = freeze(ws, arg, values.out);
    return print({ path }, "Saved comparison at " + path);
  }
  if (cmd === "trial") {
    const content = arg === "-" ? readFileSync(0, "utf8") : read(root, input(arg));
    const study = trial(ws, investigation(json(content, arg)));
    process.exitCode = status([...study.references, ...study.checks],
      !!study.groupIssues?.length || study.checks.some(c => !!c.start?.issues.length) ||
      study.references.some(c => ["review", "unassessed"].includes(c.applicability.status)));
    return print(study, () => inquiry(study, true));
  }
  if (cmd === "assess") {
    const row = ws.views.get(arg);
    if (!row || !values.basis) throw new Error("Use assess <exact-check> --basis <explanation>");
    const layer = values.layer;
    if (layer !== undefined && layer !== "implementation" && layer !== "operation" && layer !== "reasoning") throw new Error("Choose --layer implementation, operation or reasoning");
    assess(root, ws.plans.get(arg)!, row, values.basis, layer);
    const updated = load(root).views.get(arg)!;
    return print(updated, [summary(updated), ...details(updated)].join("\n"));
  }
  if (!["check", "verify", "investigate", "impact"].includes(cmd)) throw new Error("Unknown command. See dossier --help.");
  const selector = cmd === "investigate" ? "investigations/" + arg : arg;
  if (cmd === "investigate" && !ws.catalog.investigations.some(item => item.id === arg)) throw new Error("Unknown investigation: " + arg);
  if (cmd === "check" || cmd === "investigate") {
    for (const study of catalogAt(ws, selector).investigations) {
      const { blocked } = guidanceInputs(ws.guidance, study.guidance);
      if (blocked) throw new Error(blocked);
    }
    const rows = select(ws, selector);
    if (values["dry-run"]) {
      catalogAt(ws, selector);
      const checks = preview(ws, rows, selector);
      return print({dryRun:true, checks}, () => checks.map(c =>
        "Would " + c.action + "  " + c.path + "  " + c.address + (c.referenced ? "  (reference)" : "")
      ).join("\n") || "No selected checks. No files would be written.");
    }
    if (rows.length) {
      engineVersion();
      execute(ws, rows);
      ws = load(root);
    }
  }
  const checks = inspection(ws, selector);
  const assessment = report(ws, checks, selector);
  if (cmd === "impact") return print(assessment, impactText(assessment));
  const hasOther = assessment.evidence?.length || assessment.verification?.length;
  const violated = assessment.verification?.some(r=>r.status==="violated");
  if (!checks.length && hasOther && cmd === "verify") {
    process.exitCode = assessment.gaps.length ? 2 : violated ? 1 : 0;
    return print(assessment, impactText(assessment));
  }
  const code = status(checks, !!assessment.gaps.length ||
    checks.some(c => ["review", "unassessed"].includes(c.applicability.status)));
  process.exitCode = !code && violated ? 1 : code;
  if (cmd === "investigate") {
    const study = ws.catalog.investigations.find(item => item.id === arg)!;
    return print(study, () => inquiry(study, true));
  }
  print({ ...assessment, checks }, [...claimText(assessment), ...checks.map(summary), ...assessment.gaps,
    ...(assessment.modelIssues ?? []).map(issue=>"Model inventory  " + issue),
    ...(cmd === "verify" && assessment.coverageNote ? [assessment.coverageNote] : []),
    ...assessment.coverageGoals?.flatMap(g => goalText(g, g.address)) ?? [],
    ...(!checks.length ? ["No checks in the selected scope."] : [])].join("\n"));
}

main().catch(error => {
  const message = error instanceof Error ? error.message : String(error);
  if (protocolMode) console.error(message);
  else if (process.argv.includes("--json")) process.stdout.write(encode({error:message}));
  else if (piped && !process.argv.includes("--text")) process.stderr.write(encode({error:message}));
  else console.error(message);
  process.exitCode = 2;
});
