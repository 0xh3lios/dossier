import type { Catalog, CheckView, CoverageGoal } from "./types.ts";
import { at, catalogAt } from "./workspace.ts";
import type { Workspace } from "./workspace.ts";
import { supported, forScope } from "./evidence.ts";
import { complete } from "./assessment.ts";
import { withGuidance } from "./guidance.ts";
import { describeRelationship } from "./relationships.ts";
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
    return [selectModules(d, modules)];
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

// Count authored coverage and surface absent work independently of outcomes.
// A scoped question must not penalize unrelated checks elsewhere in the module.
export function report(ws: Workspace, rows: CheckView[], selector?: string) {
  const catalog = catalogAt(ws, selector);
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
  const guidance = (catalog.guidance ?? []).filter(g => g.status !== "ready")
    .map(({ id, status, changed, usedBy }) => ({ id, status, changed, usedBy }));
  for (const g of guidance) if (g.usedBy.length) gaps.push("guidance:" + g.id + " is " + g.status);
  for (const d of catalog.dossiers) {
    if (d.coverageGoal) coverageGoals.push({address: d.id, ...d.coverageGoal});
    if (!d.modules.length && !catalog.evidence?.some(e => e.owner === d.id) && at(d.id, selector)) gaps.push(d.id + " has no inventory");
    for (const m of d.modules) {
      const prefix = d.id + "/" + m.id;
      if (m.coverageGoal) coverageGoals.push({address: prefix, ...m.coverageGoal});
      if (!m.behaviors.length && at(prefix, selector)) gaps.push(prefix + " has no behaviors");
      for (const b of m.behaviors) if (!b.checks.length && at(b.address, selector)) {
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
  const evidence = catalog.evidence;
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
  return { ...(evidence?.length ? {evidence} : {}), ...(relationships.length ? {relationships} : {}), coverage, ...(coverageNote ? {coverageNote} : {}), ...(coverageGoals.length ? {coverageGoals} : {}), gaps, guidance, checks: rows.map(impact), withdrawnFindings: findings };
}
export function goalText(goal: CoverageGoal, address: string) {
  return ["Coverage goal  " + address + "  " + goal.target,
    ...(goal.remaining.length ? goal.remaining.map(item => "  Still open  " + item) : ["  No remaining work listed."])];
}

export function impactText(data: ReturnType<typeof report>) {
  return [
    ...data.evidence?.flatMap(f => [[f.address, f.status, f.title].join("  "), ...f.changed.map(c => "  Changed  " + c), ...f.usedBy.map(a => "  Used by  " + a)]) ?? [],
    ...data.guidance.flatMap(g => ["Guidance  " + g.id + "  " + g.status, ...g.changed.map(s => "  " + s)]),
    ...data.coverageGoals?.flatMap(g => goalText(g, g.address)) ?? [],
    ...(data.relationships?.map(r => r.address + "  " + r.from + " → " + r.to + "  " + r.kind + " · " + r.title + (r.when ? " · " + r.when : "")) ?? []),
    ...(data.coverageNote ? [data.coverageNote] : []),
    ...data.coverage.map(b => b.address + "  " + b.title + "  " + b.design.length + " design · " +
      b.recorded.length + " recorded · " + b.illustrative.length + " illustrative"),
    ...data.gaps, ...data.checks.flatMap(c => [
      [c.address, c.freshness, c.status, c.applicability, c.implementation && "implementation " + c.implementation,
        c.operation && "operation " + c.operation, c.reasoning && "reasoning " + c.reasoning, c.checkpoint, c.title].filter(Boolean).join("  "),
      ...(c.boundary ? ["  " + c.boundary] : []),
      ...c.changes.map(name => "  Changed  " + name), ...c.actions.map(action => "  " + action),
    ]), ...data.withdrawnFindings.map(id => "Review the previous finding in investigations/" + id),
  ].join("\n") || "No recorded work in this scope.";
}
