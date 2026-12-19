import type { Catalog, CheckView, CoverageGoal } from "./types.ts";
import { at, catalogAt, select } from "./workspace.ts";
import type { Workspace } from "./workspace.ts";
import { supported, forScope } from "./evidence.ts";
import { complete } from "./assessment.ts";
import { withGuidance } from "./guidance.ts";
import { describeRelationship } from "./relationships.ts";
import { passageState, propositionPath, rulePath, ruleAddress, ruleStatus, selectedVerification } from "./propositions.ts";
import { scopedModels, modelPath } from "./structure.ts";
import { selectModules } from "./conditions.ts";

export function behaviorInventory(catalog: Catalog) {
  return catalog.dossiers.flatMap(d => d.modules.flatMap(m => m.behaviors));
}

export function participant(catalog: Catalog, name: string): Catalog {
  const dossiers = catalog.dossiers.flatMap(d => {
    const modules = d.modules.flatMap(m => {
      const behaviors = m.behaviors.filter(b => b.participants?.includes(name));
      return behaviors.length ? [{...m, behaviors}] : [];
    });
    if (!modules.length) return [];
    return [scopedModels(selectedVerification(selectModules(d, modules)))];
  });
  if (!dossiers.length) throw new Error("No behavior lists participant " + name);
  const included = new Set(behaviorInventory({dossiers, investigations: []}).flatMap(b => b.checks.map(c => c.address)));
  const investigations = catalog.investigations.filter(i => i.references.some(c => included.has(c.address)));
  return forScope(catalog, withGuidance({ dossiers, investigations }, catalog.guidance));
}

function impact(row: CheckView) {
  const { address, freshness, result, changed, applicability, intent, scope, observation } = row;
  const changes = [...new Set([...changed, ...applicability.changed])];
  const actions: string[] = [];
  if (changes.some(name => name.includes("guidance:"))) {
    actions.push("Read the shared entry and check its sources before reusing this result.");
  }
  if (changes.some(name => name.startsWith("source:"))) {
    actions.push(changes.some(name => name.startsWith("source:") && name.includes(" · "))
      ? "Restore the cited source and confirm its identity before reviewing the implementation."
      : "Exercise the revised implementation and compare it with the model.");
  }
  if (changes.some(name => /^(deployment|@snapshot):/.test(name) || /different deployment|(?:Unknown|Ambiguous|Unavailable) deployment:/.test(name))) {
    actions.push("Verify the deployment and collect evidence for the selected checkpoint.");
  }
  if (changes.some(name => name.startsWith("evidence:"))) {
    actions.push("Reproduce the observation or implementation exercise from its original inputs.");
  }
  if (!complete(row)) actions.push(freshness === "current" ? result!.detail : "Resolve inputs and run the model.");
  if (applicability.status === "review" || applicability.status === "unassessed") {
    actions.push("Compare the model with its source and evidence before relying on it.");
  } else if (applicability.status === "model-only") {
    actions.push("Supply a source or observation to relate this model to an implementation.");
  }
  return { address, title: row.title, boundary: row.boundary, scope, intent, start:row.start, checkpoint: observation?.asOf, freshness, status: result?.status,
    applicability: applicability.status, implementation: applicability.implementation?.status,
    operation: applicability.operation?.status, reasoning: applicability.reasoning?.status, changes, actions };
}

// Read-only questions may select a statement, CVL rule, or operation.
// Keep the command that can write Spock receipts on its narrower selector.
export function inspection(ws:Workspace, selector?:string) {
  const reader = selector && (rulePath(selector) || propositionPath(selector) || modelPath(selector));
  if (!reader) return select(ws,selector);
  const target = catalogAt(ws,selector);
  if (rulePath(selector)) return [];
  return behaviorInventory(target).flatMap(b=>b.checks);
}

// Count authored coverage and surface absent work independently of outcomes.
// A scoped question must not penalize unrelated checks elsewhere in the module.
export function report(ws: Workspace, rows: CheckView[], selector?: string) {
  const catalog = catalogAt(ws, selector);
  const forRule = selector && rulePath(selector);
  const forClaim = selector && propositionPath(selector);
  const checkingClaims = !selector || !!forClaim ||
    catalog.dossiers.some(d=>d.id===selector || d.modules.some(m=>d.id + "/" + m.id===selector || m.behaviors.some(b=>b.address===selector)));
  // Named rule inspection includes its premises. Other uses of the same
  // proposition remain discoverable in the catalog and cannot change that rule.
  const verification = !checkingClaims && !forRule ? [] : catalog.dossiers.flatMap(d=>(d.certora ?? []).flatMap(run=>{
    const needed = new Set<string>();
    if (forRule) {
      if (run.id !== forRule.run) return [];
      needed.add(forRule.name);
      for (const r of [...run.rules].reverse()) if (needed.has(r.name)) for (const p of r.requires ?? []) needed.add(p);
    }
    return run.rules.filter(r=>!forRule || needed.has(r.name)).map(r=>({
      address:ruleAddress(d.id,run.id,r.name),title:r.title,kind:r.kind,status:ruleStatus(run,r),
      outcome:r.outcome,detail:r.detail,changed:[...run.changed,...r.issues],source:run.source,spec:run.spec,revision:run.revision,
      usedBy:d.modules.flatMap(m=>m.behaviors.flatMap(b=>(b.propositions??[])
        .filter(p=>p.uses.some(u=>"rule" in u && u.rule===run.id+"/"+r.name))
        .map(p=>b.address+"/propositions/"+p.id))),
    }));
  }));
  const propositions = !checkingClaims ? [] : catalog.dossiers.flatMap(d=>d.modules.flatMap(m=>m.behaviors.flatMap(b=>
    (b.propositions ?? []).map(p=>({
      address:b.address + "/propositions/" + p.id,statement:p.statement,
      status:passageState(d,b,catalog.evidence ?? [],p),gap:p.gap,
    })))));
  const coverage = behaviorInventory(catalog).map(b => ({
    address: b.address, title: b.title,
    design: b.checks.filter(c => !c.snapshot).map(c => c.address),
    recorded: b.checks.filter(c => c.observation?.kind === "recorded").map(c => c.address),
    illustrative: b.checks.filter(c => c.observation?.kind === "illustrative").map(c => c.address),
    limitations: b.limitations ?? [],
  }));
  const relationships = catalog.dossiers.flatMap(d => d.modules.flatMap(m =>
    m.behaviors.flatMap(b => (b.relationships ?? []).map(r => describeRelationship(d, b, r)))));
  const coverageGoals: (CoverageGoal & {address: string})[] = [];
  const gaps: string[] = [];
  const modelIssues:string[] = [];
  for (const r of verification) if (!["verified","violated"].includes(r.status)) gaps.push(r.address + " is " + r.status);
  for (const p of propositions) if (p.status==="review" || (forClaim && p.status==="open"))
    gaps.push(p.address + " is " + p.status);
  const guidance = (forRule ? [] : catalog.guidance ?? []).filter(g => g.status !== "ready")
    .map(({ id, status, changed, usedBy }) => ({ id, status, changed, usedBy }));
  for (const g of guidance) if (g.usedBy.length) gaps.push("guidance:" + g.id + " is " + g.status);
  for (const d of catalog.dossiers) {
    for (const issue of new Set(Object.values(d.models?.issues ?? {}))) modelIssues.push(d.id + " · " + issue);
    if (d.coverageGoal) coverageGoals.push({address: d.id, ...d.coverageGoal});
    if (!d.modules.length && !d.certora?.length && !catalog.evidence?.some(e => e.owner === d.id) && at(d.id, selector)) gaps.push(d.id + " has no inventory");
    for (const m of d.modules) {
      const prefix = d.id + "/" + m.id;
      if (m.coverageGoal) coverageGoals.push({address: prefix, ...m.coverageGoal});
      if (!m.behaviors.length && at(prefix, selector)) gaps.push(prefix + " has no behaviors");
      for (const b of m.behaviors) if (!b.checks.length && !b.propositions?.length && at(b.address, selector)) {
        gaps.push(b.address + " has no checks");
      }
    }
  }
  for (const study of catalog.investigations) {
    for (const issue of study.groupIssues ?? []) gaps.push("investigations/" + study.id + " · " + issue);
    if (!study.checks.length && !study.references.length) gaps.push("investigations/" + study.id + " has no checks");
    if (study.conclusionStale && at("investigations/" + study.id, selector)) {
      gaps.push("investigations/" + study.id + " has a withdrawn finding. Reassess the comparison.");
    }
  }
  // Warn about dependent findings without broadening the execution scope.
  // Deployment links belong to a dossier, not to each of its behaviors.
  const selected = new Set(rows.map(row => row.address));
  const evidence = forRule ? undefined : catalog.evidence;
  const consumers = new Set(evidence?.flatMap(v => v.usedBy));
  for (const v of evidence ?? []) if (!supported(v)) gaps.push(v.address + " is " + v.status);
  for (const b of behaviorInventory(catalog)) for (const link of b.support ?? []) {
    if (!ws.evidence.has(link.record)) gaps.push(b.address + " · missing " + link.record);
  }
  const findings = ws.catalog.investigations.filter(s => s.conclusionStale && (
    consumers.has("investigations/" + s.id) || [...s.references, ...s.checks].some(c => consumers.has(c.address)) ||
    catalog.investigations.some(i => i.id === s.id) || s.references.some(ref => selected.has(ref.address)) ||
    s.checks.some(c => c.deploymentOwners?.some(owner => owner.dossier === selector))
  )).map(s => s.id);
  // Only prompt on whole behaviors. A check or a reference can be a partial selection.
  const coverageNote = coverage.some(b => at(b.address, selector))
    ? "Coverage lists authored checks. Compare each claim with its property and bounds. A behavior can have checks and still make an untested claim."
    : undefined;
  return { ...(verification.length ? {verification} : {}), ...(propositions.length ? {propositions} : {}),
    ...(modelIssues.length ? {modelIssues} : {}), ...(evidence?.length ? {evidence} : {}), ...(relationships.length ? {relationships} : {}), coverage, ...(coverageNote ? {coverageNote} : {}), ...(coverageGoals.length ? {coverageGoals} : {}), gaps, guidance, checks: rows.map(impact), withdrawnFindings: findings };
}
export function goalText(goal: CoverageGoal, address: string) {
  return ["Coverage goal  " + address + "  " + goal.target,
    ...(goal.remaining.length ? goal.remaining.map(item => "  Still open  " + item) : ["  No remaining work listed."])];
}

export function claimText(data:ReturnType<typeof report>) {
  return [
    ...data.propositions?.flatMap(p=>[p.address+"  "+p.status+"  "+p.statement,...p.gap ? ["  Open  "+p.gap] : []]) ?? [],
    ...data.verification?.flatMap(r=>[r.address+"  "+r.status+"  "+r.title,
      ...r.changed.map(c=>"  Changed  "+c),...r.detail?.reasons.map(c=>"  "+c) ?? [],...r.usedBy.map(a=>"  Used by  "+a)]) ?? [],
  ];
}

export function impactText(data: ReturnType<typeof report>) {
  return [
    ...claimText(data),
    ...data.evidence?.flatMap(f => [[f.address, f.status, f.title].join("  "), ...f.changed.map(c => "  Changed  " + c), ...f.usedBy.map(a => "  Used by  " + a)]) ?? [],
    ...data.guidance.flatMap(g => ["Guidance  " + g.id + "  " + g.status, ...g.changed.map(s => "  " + s)]),
    ...data.coverageGoals?.flatMap(g => goalText(g, g.address)) ?? [],
    ...(data.relationships?.map(r => r.address + "  " + r.from + " → " + r.to + "  " + r.kind + " · " + r.title + (r.when ? " · " + r.when : "")) ?? []),
    ...(data.coverageNote ? [data.coverageNote] : []),
    ...data.coverage.map(b => b.address + "  " + b.title + "  " + b.design.length + " design · " +
      b.recorded.length + " recorded · " + b.illustrative.length + " illustrative"),
    ...(data.modelIssues ?? []).map(issue=>"Model inventory  " + issue),
    ...data.gaps, ...data.checks.flatMap(c => [
      [c.address, c.freshness, c.status, c.applicability, c.implementation && "implementation " + c.implementation,
        c.operation && "operation " + c.operation, c.reasoning && "reasoning " + c.reasoning, c.checkpoint, c.title].filter(Boolean).join("  "),
      ...(c.boundary ? ["  " + c.boundary] : []),
      ...c.changes.map(name => "  Changed  " + name), ...c.actions.map(action => "  " + action),
    ]), ...data.withdrawnFindings.map(id => "Review the previous finding in investigations/" + id),
  ].join("\n") || "No recorded work in this scope.";
}
