import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { digest, json, pretty, read, readOnce, replace, resolveFile, write } from "./files.ts";
import { forCheck, relationshipPath } from "./relationships.ts";
import { conditionsByBehavior, selectModules } from "./conditions.ts";
import { discover } from "./layout.ts";
import type { Layout } from "./layout.ts";
import { installationIds, prepare } from "./inputs.ts";
import { guidanceInputs, library, noteUses, withGuidance } from "./guidance.ts";
import type { Library } from "./guidance.ts";
import type { Plan } from "./inputs.ts";
import { deployment, investigation, sourceRef } from "./schema.ts";
import { applicability, complete, differences, outcome, recordPath } from "./assessment.ts";
import { describeSpock, lintSpock, runSpock, validIntegers, version } from "./spock.ts";
import { bindingIssues, checkInputs } from "./starts.ts";
import { forScope, prepareEvidence, supported, useEvidence } from "./evidence.ts";
import type { EvidencePlan } from "./evidence.ts";
import { modelPath, modelSelection, scopedModels, localKey } from "./structure.ts";
import { readModels } from "./modelFiles.ts";
import { readDossier } from "./owner.ts";
import { readPassages } from "./passages.ts";
import { propositionPath, rulePath, citedRule, selectedStatements, selectedVerification } from "./propositions.ts";
import { validNative } from "./native.ts";
import type { Catalog, CheckView, Deployment, Investigation, InvestigationView, Result } from "./types.ts";

export type Workspace = {
  root: string;
  locations: Map<string, string>;
  guidance: Library;
  evidence: Map<string,EvidencePlan>;
  catalog: Catalog;
  plans: Map<string, Plan>;
  views: Map<string, CheckView>;
  sources: Set<string>;
};

function entries<T>(root: string, layout: Layout, file: string, parse: (v: unknown) => T) {
  return [...layout.locations].flatMap(([key, path]) => {
    if (!path.endsWith("/" + file)) return [];
    try {
      return [{ id: key.split("/").at(-1)!, manifest: path, data: parse(json(read(root, path), path)) }];
    } catch (error) {
      throw new Error(path + ": " + (error instanceof Error ? error.message : String(error)));
    }
  });
}

export { complete };
export const receiptPath = (address: string, manifest?: string) => recordPath(address, "results", manifest);

function resultFor(root: string, address: string, manifest: string): Result | undefined {
  const path = receiptPath(address, manifest);
  if (!existsSync(resolveFile(root, path))) return;
  const record = json(read(root, path), path) as { result?: Result; checksum?: string };
  if (!record?.result || !validIntegers(record.result) || (record.result.startReplay && !validIntegers(record.result.startReplay)) ||
      record.checksum !== digest({ address, result: record.result }) ||
      record.result.digest !== digest({ address, inputs: record.result.inputs })) {
    throw new Error("Damaged or misplaced result: " + path);
  }
  if (record.result.native !== undefined && !validNative(record.result.native, record.result.report?.model)) {
    delete record.result.native;
  }
  return record.result;
}

function register(ws: Workspace, plan: Plan, manifest: string): CheckView {
  plan.manifest = manifest;
  const { address, check, observation, problem, inputs } = plan;
  const changed = problem ? [problem] : [];
  let result: Result | undefined;
  try { result = resultFor(ws.root, address, manifest); }
  catch (error) { changed.push(String(error)); }
  if (result) {
    if (result.engine !== version) changed.push("Spock version");
    changed.push(...differences(result.inputs, inputs));
  }
  if (check.support?.length) {
    const use = useEvidence(ws.evidence, address, check.support);
    plan.reasoning = { ...use.inputs, "@support":digest(check.support), "@claim":plan.implementation["@claim"], "@context":plan.implementation["@context"] };
    // A mapping can change its assumptions without changing bound constants.
    for (const [key,value] of Object.entries(plan.operation)) {
      if (key.startsWith("@mapping:") || key.startsWith("@snapshot:")) plan.reasoning[key] = value;
    }
    plan.reasoningProblems = use.problems;
  }
  const resolved = checkInputs(plan, changed.length ? undefined : result);
  if (resolved.start.compatibility && result?.startReplay) {
    const { seconds, ...report } = result.startReplay.report;
    plan.operation["@replay"] = digest({ status:result.startReplay.status, report, integerPaths:result.startReplay.integerPaths });
  }
  plan.operationProblems.push(...resolved.start.issues);
  const view: CheckView = {
    ...resolved, address, observation, result, changed, applicability: applicability(ws.root, plan, result),
    freshness: changed.length ? "stale" : result ? "current" : "unrun",
  };
  ws.plans.set(address, plan);
  ws.views.set(address, view);
  for (const path of plan.files.keys()) ws.sources.add(path);
  for (const file of [...check.evidence ?? [], ...check.implementationEvidence ?? []]) ws.sources.add(file);
  if (check.snapshot) ws.sources.add(check.snapshot);
  if (check.mapping) ws.sources.add(check.mapping);
  if (check.startTrace) ws.sources.add(check.startTrace);
  return view;
}

export function grounded(c: CheckView) {
  return complete(c) && c.applicability.status === "linked";
}

function studyView(ws: Workspace, data: Investigation, id: string, references: CheckView[], checks: CheckView[]): InvestigationView {
  const { conclusion, ...study } = data;
  // A standalone inquiry can use a dossier's installation without borrowing
  // any standing checks. Expose the actual owners, including same-block peers.
  const owners = new Set(references.map(ref => ref.address.split("/")[0]));
  for (const c of checks) {
    if (!c.snapshot) continue;
    const ids = c.observation ? installationIds(c.observation) : ws.plans.get(c.address)?.deploymentIds;
    if (!ids?.length) continue;
    c.deploymentOwners = ws.catalog.dossiers.flatMap(d => {
      if (owners.size && !owners.has(d.id)) return [];
      return ids.filter(name => Object.hasOwn(d.deployments ?? {}, name) || Object.hasOwn(d.deploymentFiles ?? {}, name)).map(name => ({
        id: name, dossier: d.id, manifest: ws.locations.get(d.id)!, revision: d.deployments?.[name]?.revision,
      }));
    });
  }
  const rows = [...references, ...checks];
  // An investigation can rely solely on references, with no new check of its own.
  const guidance = guidanceInputs(ws.guidance, data.guidance);
  // The objective carries the decision. A display title or verbatim question
  // may change without altering the checks or supporting a different finding.
  // A model-only comparison can be saved, but changing its basis withdraws the finding.
  const support = useEvidence(ws.evidence, "investigations/" + id, data.support);
  const groupIssues = [...bindingIssues(data.groups, references, checks), ...support.problems];
  for (const c of checks) if (id === "scratch") groupIssues.push(...useEvidence(ws.evidence, c.address, c.support).problems);
  const comparison = !guidance.problem && !groupIssues.length && rows.length &&
    rows.every(c => complete(c) && !c.start?.issues.length &&
      (c.applicability.status === "linked" || c.applicability.status === "model-only"))
    ? digest({ objective: study.objective, assumptions: study.assumptions, limitations: study.limitations,
        guidance: study.guidance?.length ? guidance.inputs : undefined,
        groups: study.groups?.length ? study.groups : undefined,
        support: data.support?.length ? [data.support, support.inputs] : undefined,
        baseline: study.baseline, rows: rows.map(c => {
          const plan = ws.plans.get(c.address);
          return [c.address, c.result!.digest, outcome(c.result!), plan?.implementation, plan?.operation,
            c.applicability.implementation?.basis, c.applicability.operation?.basis,
            ...(plan?.reasoning ? [plan.reasoning, c.applicability.reasoning?.basis] : [])];
        }) })
    : undefined;
  const finding = !conclusion ? {} : comparison === conclusion.comparison
    ? { conclusion: conclusion.text } : { conclusionStale: true };
  return { ...study, id, references, checks, comparison, ...(groupIssues.length ? {groupIssues} : {}), ...finding };
}

function dependencies(ws: Workspace, data: Investigation, owner = "trial") {
  return [data.baseline, ...data.uses ?? []].flatMap((address, index) => {
    if (!address) return [];
    const row = ws.views.get(address);
    if (!row || address.startsWith("investigations/")) {
      const field = index === 0 ? "baseline" : "uses[" + (index - 1) + "]";
      throw new Error(owner + " " + field + ": Unknown dossier check: " + address);
    }
    return [row];
  });
}

function inquiryPlans(ws: Workspace, id: string, data: Investigation, references: CheckView[]) {
  if (!data.checks.length) return [];
  const bases = references.map(ref => ws.plans.get(ref.address)!);
  const context = { objective: data.objective, assumptions: data.assumptions,
    limitations: data.limitations, baseline: data.baseline, dependencies: bases.map(p => [p.digest, p.implementation]) };
  const sources = [...new Set(bases.flatMap(p => p.sources))];
  const owners = new Set(references.map(c => c.address.split("/")[0]));
  const deployments: Record<string, Deployment> = Object.create(null);
  const ambiguous = new Set<string>();
  const missing: Record<string, string> = Object.create(null);
  const candidates = data.checks.some(c => c.snapshot) ? ws.catalog.dossiers : [];
  for (const d of candidates) {
    if (owners.size && !owners.has(d.id)) continue;
    Object.assign(missing, d.deploymentIssues);
    for (const [name, installation] of Object.entries(d.deployments ?? {})) {
      if (deployments[name] && digest(deployments[name]) !== digest(installation)) ambiguous.add(name);
      deployments[name] = installation;
    }
  }
  return data.checks.map(c => {
    const plan = prepare(ws.root, "investigations/" + id + "/" + c.id, c, context, sources, deployments,
      guidanceInputs(ws.guidance, data.guidance, c.guidance), ambiguous, missing);
    const unavailable = bases.find(p => p.problem);
    if (unavailable) {
      plan.blocked = "Unavailable reference: " + unavailable.problem;
      plan.implementationProblems.push(plan.blocked);
    }
    return plan;
  });
}

export function load(root: string, layout?: Layout, focus?: string): Workspace {
  return readOnce(root, () => {
    const found = layout ?? discover(root);
    if (!focus) return assemble(root, found);
    const path = found.locations.get(focus);
    if (!path || focus.includes("/")) throw new Error("Unknown dossier: " + focus);
    const owner = readDossier(root,path);
    const keys = new Set([focus]);
    const records = new Set<string>();
    // A single-dossier reader still needs the exact guidance and evidence
    // its checks consume. Do not parse other owners or local investigations.
    function collect(item: { guidance?: string[]; support?: {record:string}[] }) {
      for (const id of item.guidance ?? []) keys.add("guidance/" + id);
      for (const {record} of item.support ?? []) {
        keys.add(record.split("/")[1]);
        records.add(record);
      }
    }
    collect(owner);
    for (const m of owner.modules) for (const b of m.behaviors) {
      collect(b);
      b.checks.forEach(collect);
    }
    const locations = new Map([...found.locations].filter(([id]) => keys.has(id)));
    return assemble(root, {...found, locations}, {id:focus, records});
  }).value;
}

function assemble(root: string, layout: Layout, focus?: {id:string; records:Set<string>}): Workspace {
  const ws: Workspace = {
    root, locations: layout.locations, guidance: library(root, layout),
    catalog: { dossiers: [], investigations: [] }, evidence: new Map(), plans: new Map(), views: new Map(), sources: new Set(),
  };
  const all = [...layout.locations].flatMap(([id,manifest]) => {
    if (!manifest.endsWith("/dossier.json")) return [];
    const paths = new Map<string,string>();
    try { return [{id,manifest,paths,data:readDossier(root,manifest,paths)}]; }
    catch (error) { throw new Error(manifest + ": " + (error instanceof Error ? error.message : String(error))); }
  });
  for (const {id, manifest, data} of all) for (const fact of data.facts ?? []) {
    if (focus && id !== focus.id && !focus.records.has("evidence/" + id + "/" + fact.id)) continue;
    const plan = prepareEvidence(root, id, manifest, fact);
    ws.evidence.set(plan.view.address, plan);
    for (const file of plan.files.keys()) ws.sources.add(file);
  }
  if (ws.evidence.size) ws.catalog.evidence = [...ws.evidence.values()].map(p => p.view);
  for (const { id, manifest, paths, data } of all) {
    if (focus && id !== focus.id) continue;
    delete data.facts;
    const deploymentIssues: Record<string, string> = Object.create(null);
    if (data.deploymentFiles) {
      const resolved: Record<string, Deployment> = Object.assign(Object.create(null), data.deployments);
      for (const [key, path] of Object.entries(data.deploymentFiles)) {
        ws.sources.add(path);
        try { resolved[key] = deployment(json(read(root, path), path)); }
        catch (error) { deploymentIssues[key] = String(error); }
      }
      data.deployments = resolved;
    }
    noteUses(ws.guidance, id, data.guidance);
    const conditions = conditionsByBehavior(data.conditions);
    const modules = data.modules.map(m => ({
      ...m, ...(paths.has(m.id) ? {manifest:paths.get(m.id)} : {}), behaviors: m.behaviors.map(b => {
        const address = [id, m.id, b.id].join("/");
        const { checks, support, relationships, propositions: _claims, example: _example, ...statement } = b;
        useEvidence(ws.evidence, address, support);
        noteUses(ws.guidance, address, b.guidance);
        for (const c of checks) noteUses(ws.guidance, address + "/" + c.id, c.guidance);
        for (const ref of b.sources ?? []) ws.sources.add(sourceRef(ref).path);
        const actors = b.participants?.map(name => [name, data.actors?.[name]]);
        const context = { revision: data.revision, kind: data.kind, scope: data.scope, state: data.state,
          conditions: conditions.get(m.id + "/" + b.id),
          limitations: data.limitations, relationships: data.relationships, actors, statement };
        return { ...b, address, checks: checks.map(raw => support?.length ? {...raw, support:[...support,...raw.support ?? []]} : raw).map(c => register(ws,
          prepare(root, address + "/" + c.id, c, { ...context, links: forCheck(relationships, c.id) }, b.sources ?? [], data.deployments ?? {},
            guidanceInputs(ws.guidance, data.guidance, b.guidance, c.guidance), undefined, deploymentIssues), manifest)) };
      }),
    }));
    const view = { ...data, id, manifest, modules,
      ...(Object.keys(deploymentIssues).length ? { deploymentIssues } : {}) };
    readPassages(root, view, ws.catalog.evidence ?? [], ws.sources);
    readModels(root,view,ws.plans,ws.evidence);
    ws.catalog.dossiers.push(view);
  }
  for (const { id, manifest, data } of entries(root, layout, "investigation.json", investigation)) {
    noteUses(ws.guidance, "investigations/" + id, data.guidance);
    for (const c of data.checks) noteUses(ws.guidance, "investigations/" + id + "/" + c.id, c.guidance);
    const references = dependencies(ws, data, manifest);
    const checks = inquiryPlans(ws, id, data, references).map(plan => register(ws, plan, manifest));
    ws.catalog.investigations.push({ ...studyView(ws, data, id, references, checks), manifest });
  }
  if (ws.guidance.size) {
    ws.catalog.guidance = [...ws.guidance.values()].map(item => item.view);
    for (const g of ws.catalog.guidance) for (const ref of g.sources) ws.sources.add(sourceRef(ref).path);
  }
  return ws;
}

export function at(path: string, selector?: string) {
  return !selector || path === selector || path.startsWith(selector + "/");
}

export function catalogAt(ws: Pick<Workspace, "catalog">, selector?: string): Catalog {
  if (!selector) return ws.catalog;
  const target = modelPath(selector);
  if (target) {
    const source = ws.catalog.dossiers.find(d=>d.id === target.owner);
    const models = source?.models && modelSelection(source.models,target);
    if (!source || !models) throw new Error("Unknown address: " + selector);
    const keys = new Set([...models.environments.flatMap(e=>Object.keys(e.checks)), ...Object.keys(models.program?.uses ?? {})]);
    const modules = source.modules.flatMap(m=>{
      const behaviors = m.behaviors.flatMap(b=>{
        const checks = b.checks.filter(c=>keys.has(localKey(c)));
        if (!checks.length) return [];
        const {propositions:_,example:__,...context} = b;
        return [{...context,checks}];
      });
      return behaviors.length ? [{...m,behaviors}] : [];
    });
    const d = {...selectedVerification(selectModules(source,modules)),models};
    return forScope(ws.catalog,withGuidance({dossiers:[d],investigations:[]},ws.catalog.guidance),selector);
  }
  const rule = rulePath(selector);
  if (rule) {
    const source = ws.catalog.dossiers.find(d => d.id === rule.owner);
    const selected = citedRule(source?.certora, rule.run + "/" + rule.name);
    if (!source || !selected) throw new Error("Unknown address: " + selector);
    const selectedKey = rule.run + "/" + rule.name;
    const modules = source.modules.flatMap(m => {
      const behaviors = m.behaviors.flatMap(b => {
        const uses = b.propositions?.filter(p => p.uses.some(u => "rule" in u && u.rule === selectedKey));
        return uses?.length ? [selectedStatements(b,uses)] : [];
      });
      return behaviors.length ? [{...m,behaviors}] : [];
    });
    const d = scopedModels(selectedVerification(selectModules(source,modules),selectedKey));
    return forScope(ws.catalog, withGuidance({dossiers:[d],investigations:[]},ws.catalog.guidance),selector);
  }
  const passage = propositionPath(selector);
  if (passage) {
    const context = catalogAt(ws, passage.behavior);
    const b = context.dossiers[0].modules[0].behaviors[0];
    const p = b.propositions?.find(p => p.id === passage.id);
    if (!p) throw new Error("Unknown address: " + selector);
    const owner = context.dossiers[0];
    const section = {...owner.modules[0], behaviors: [selectedStatements(b,[p])]};
    const d = scopedModels(selectedVerification(selectModules(owner,[section])));
    return forScope(ws.catalog, withGuidance({dossiers:[d],investigations:[]},ws.catalog.guidance),selector);
  }
  const selected = relationshipPath(selector);
  if (selected) {
    const source = catalogAt(ws, selected.behavior);
    const b = source.dossiers[0]?.modules[0]?.behaviors[0];
    const link = b?.relationships?.find(r => r.id === selected.id);
    if (!link) throw new Error("Unknown address: " + selector);
    const scoped = link.check ? catalogAt(ws, selected.behavior + "/" + link.check) : source;
    scoped.dossiers[0].modules[0].behaviors[0].relationships = [link];
    return scoped;
  }
  if (selector === "evidence" || selector.startsWith("evidence/")) {
    const evidence = ws.catalog.evidence?.filter(v => at(v.address, selector));
    if (!evidence?.length) throw new Error("Unknown address: " + selector);
    return {dossiers:[], investigations:[], evidence};
  }
  const investigations = ws.catalog.investigations.flatMap((i): InvestigationView[] => {
    if (at("investigations/" + i.id, selector)) return [i];
    const checks = i.checks.filter(c => at(c.address, selector));
    if (!checks.length) return [];
    if (checks.length === i.checks.length) return [i];
    // A single new check cannot carry the finding for a larger comparison.
    const { conclusion, comparison, groups, groupIssues, ...context } = i;
    // Never display a partial group as though the author chose that comparison.
    const members = new Set([...i.references.map(c => c.address), ...checks.map(c => c.id)]);
    const completeGroups = groups?.filter(g => g.alternatives.every(a => members.has(a.check)));
    const issues = bindingIssues(completeGroups, i.references, checks);
    for (const link of context.support ?? []) {
      const item = ws.catalog.evidence?.find(v => v.address === link.record);
      if (!item || !supported(item)) issues.push(link.record + " · " + (item?.status ?? "missing"));
    }
    return [{ ...context, checks, ...(completeGroups?.length ? { groups: completeGroups } : {}),
      ...(issues.length ? {groupIssues: issues} : {}) }];
  });
  const references = new Set(investigations.flatMap(i => i.references.map(c => c.address)));
  const dossiers = ws.catalog.dossiers.flatMap(d => {
    const modules = d.modules.flatMap(m => {
      const behaviors = m.behaviors.flatMap(b => {
        const checks = b.checks.filter(c => at(c.address, selector) || references.has(c.address));
        if (!checks.length && !at(b.address, selector)) return [];
        if (checks.length === b.checks.length) return [{...b, checks}];
        const {propositions, example, ...context} = b;
        return [{...context, checks}];
      });
      return behaviors.length || at(d.id + "/" + m.id, selector) ? [{ ...m, behaviors }] : [];
    });
    if (!modules.length && !at(d.id, selector)) return [];
    const whole = selector === d.id ? "dossier" : modules.some(m => selector === d.id + "/" + m.id) ? "section" : undefined;
    const view = selectModules(d, modules, whole);
    return [whole === "dossier" ? view : scopedModels(selectedVerification(view),whole === "section")];
  });
  if (!dossiers.length && !investigations.length) throw new Error("Unknown address: " + selector);
  return forScope(ws.catalog, withGuidance({ dossiers, investigations }, ws.catalog.guidance), selector);
}

export function select(ws: Workspace, selector?: string): CheckView[] {
  if (selector && (rulePath(selector) || propositionPath(selector) || modelPath(selector)))
    throw new Error("This is a reader address. Use catalog, related, verify or impact to inspect it. Select a native check to run it.");
  if (relationshipPath(selector)) {
    const selected = catalogAt(ws, selector).dossiers[0].modules[0].behaviors[0];
    return selected.checks;
  }
  const picked = new Set([...ws.views.values()].filter(c => at(c.address, selector)));
  for (const study of ws.catalog.investigations) {
    if (at("investigations/" + study.id, selector) || study.checks.some(row => picked.has(row))) {
      for (const ref of study.references) picked.add(ref);
    }
  }
  return [...ws.views.values()].filter(row => picked.has(row));
}

function staged<T>(plan: Plan, use: (root: string) => T): T {
  if (plan.problem || plan.blocked) throw new Error(plan.address + ": " + (plan.problem ?? plan.blocked));
  const stage = mkdtempSync(join(tmpdir(), "dossier-"));
  try {
    for (const [path, contents] of plan.files) write(stage, path, contents);
    return use(stage);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

export function lint(ws: Workspace, rows: CheckView[], noSearch = false) {
  if (!rows.length) throw new Error("No Spock checks in this selection");
  return rows.map(({ address }) => {
    const plan = ws.plans.get(address)!;
    const { spec, maxStates = 100_000 } = plan.check;
    const base = { address, spec, model:plan.model, search:!noSearch,
      maxDistinct:noSearch ? undefined : maxStates };
    try {
      const report = staged(plan, root => lintSpock({ root, spec, model:plan.model }, maxStates, noSearch));
      return { ...base, report, error:undefined };
    } catch (e) {
      return { ...base, report:undefined, error:e instanceof Error ? e.message : String(e) };
    }
  });
}

export function inspectModel(plan?: Plan) {
  if (!plan || plan.blocked || plan.problem) return;
  return staged(plan, root => describeSpock({ root, spec: plan.check.spec, model: plan.model, appended:plan.appended }));
}

function run(plan: Plan): Result {
  return staged(plan, root => {
    const { check, model, inputs } = plan;
    const verdict = runSpock({ root, spec: check.spec, model, mode: check.mode ?? "check",
      trace: check.trace, maxStates: check.maxStates, includeNative: true });
    let startReplay: Result["startReplay"];
    if (plan.startDigest && plan.startSpec && check.startTrace) {
      replace(root, check.spec, plan.startSpec);
      startReplay = { digest: plan.startDigest,
        ...runSpock({ root, spec: check.spec, model:"dossier_start", mode:"trace", trace:check.startTrace, maxStates:check.maxStates }) };
    }
    return { engine: version, checkedAt: new Date().toISOString(), inputs, digest: plan.digest, ...verdict, startReplay };
  });
}

function readyPlans(ws: Workspace, rows: CheckView[]) {
  const plans = rows.map(row => ws.plans.get(row.address)!);
  for (const plan of plans) if (plan.problem || plan.blocked) throw new Error(plan.address + ": " + (plan.problem ?? plan.blocked));
  return plans;
}

export function preview(ws: Workspace, rows: CheckView[], selector?: string) {
  return readyPlans(ws, rows).map(plan => {
    const path = receiptPath(plan.address, plan.manifest);
    return { address: plan.address, mode: plan.check.mode ?? "check", model: plan.model, path,
      action: existsSync(resolveFile(ws.root, path)) ? "replace" : "create",
      referenced: !at(plan.address, selector) };
  });
}

// Reproduce native receipts without writing into the workspace. An identical
// refutation is a successful reproduction. Applicability remains independent.
export function replay(ws: Workspace, rows: CheckView[]) {
  if (!rows.length) throw new Error("No saved Spock checks in this selection");
  function start(result: Result) {
    if (!result.startReplay) return undefined;
    const { digest: input, status, report: {seconds, ...report} } = result.startReplay;
    const { integerPaths } = result.startReplay;
    return { input, status, outcome: digest(integerPaths ? {report, integerPaths} : report) };
  }
  function summary(result: Result) {
    return { status: result.status, inputs: result.digest, outcome: outcome(result),
      start: start(result), property: result.report.outcome, distinct: result.report.distinct };
  }
  return rows.map(row => {
    const plan = ws.plans.get(row.address)!;
    const base = { address:row.address, applicability:row.applicability.status };
    if (!complete(row) || !row.result || plan.blocked || plan.problem ||
        row.result.startReplay?.digest !== plan.startDigest) {
      const reason = plan.blocked ?? plan.problem ?? (row.changed.length ? row.changed.join(", ") :
        row.freshness !== "current" ? row.freshness :
        row.result?.startReplay?.digest !== plan.startDigest ? "Changed initial trace" : "No conclusive saved outcome");
      return { ...base, status:"unavailable", reason, actual:undefined, saved:undefined };
    }
    const saved = summary(row.result);
    const result = run(plan);
    const actual = summary(result);
    if (["error","inconclusive"].includes(result.status) ||
        (result.startReplay && ["error","inconclusive"].includes(result.startReplay.status))) {
      return { ...base, status:"unavailable", saved, actual, reason:["error","inconclusive"].includes(result.status) ? result.detail : result.startReplay!.detail };
    }
    const changed = [];
    if (saved.inputs !== actual.inputs) changed.push("inputs");
    if (saved.outcome !== actual.outcome) changed.push("native report");
    if (digest(saved.start ?? null) !== digest(actual.start ?? null)) changed.push("initial replay");
    return { ...base, status:changed.length ? "different" : "reproduced", saved, actual,
      reason:changed.length ? changed.join(", ") : undefined };
  });
}

export function execute(ws: Workspace, rows: CheckView[]): void {
  for (const plan of readyPlans(ws, rows)) {
    const result = run(plan);
    replace(ws.root, receiptPath(plan.address, plan.manifest), pretty({ result, checksum: digest({ address: plan.address, result }) }));
  }
}

// No saved check is required. No previous result or assessment is overwritten.
export function trial(ws: Workspace, data: Investigation): InvestigationView {
  investigation(data);
  const references = dependencies(ws, data);
  const checks = inquiryPlans(ws, "scratch", data, references).map((p): CheckView => {
    const result = run(p);
    return { ...checkInputs(p, result), address:p.address, observation:p.observation, result,
      freshness:"current", changed:[], applicability:{ status:"model-only", changed:[] } };
  });
  if (!checks.length) throw new Error("A trial needs at least one new check");
  return studyView(ws, data, "scratch", references, checks);
}
