import { digest } from "./files.ts";
import type { Plan } from "./inputs.ts";
import type { CheckView, ComparisonGroup, Result, Start } from "./types.ts";

// Bindings set constants. Only Spock can say whether its initializer admits
// the supplied observation, and even a match can leave other starts possible.
export function startFor(plan: Plan, current?: Result): Start {
  const { check, observation, mapping, bind } = plan;
  const native = current?.native;
  const issues: string[] = [];
  const start: Start = {
    basis: observation?.kind ?? (check.snapshot ? "unavailable" : "model"),
    usage: !check.snapshot ? "model" : bind || check.mapping || check.bind ? "bindings" : "trace-only",
    assumptions: mapping?.assumptions ?? [],
    unknowns: mapping?.unknowns ?? [],
    defaults: bind ? native?.constants.filter(c => !Object.hasOwn(bind, c.name)).map(c => c.name) ?? [] : [],
    issues,
  };
  if (check.mapping && !mapping && plan.problem) {
    issues.push("Cannot load mapping " + check.mapping + ". " + plan.problem);
  }
  if (mapping) {
    start.expectedInit = mapping.init;
    if (current && native?.init !== mapping.init) {
      issues.push("Expected initializer " + mapping.init + ", found " + (native?.init ?? "no current initializer details") + ".");
    }
  }
  if (check.startTrace) {
    const replay = current?.startReplay;
    if (!plan.startDigest) {
      issues.push("Initial observation unavailable or invalid: " + check.startTrace);
    } else if (current && replay?.digest !== plan.startDigest) {
      issues.push("Initial observation changed or was never replayed. Rerun this check.");
    } else if (current && replay) {
      const { status } = replay;
      start.compatibility = status === "matches" || status === "diverges" || status === "error" ? status : "inconclusive";
      if (status !== "matches") issues.push("Initial observation " + start.compatibility + ". " + replay.detail);
    }
  }
  return start;
}

export function checkInputs(plan: Plan, current?: Result) {
  const { check } = plan;
  const scope = check.scope ?? (check.snapshot ? "operational" : "design");
  return {
    ...check, ...(plan.bind ? { bind: plan.bind } : {}),
    scope,
    start: startFor(plan, current),
  };
}

// This is intentionally narrower than equality of initial state sets. A group
// can change actions, properties or a native extension while fixing bindings.
export function bindingIssues(groups: ComparisonGroup[] | undefined, references: CheckView[], checks: CheckView[]) {
  const rows = new Map<string, CheckView>();
  for (const c of references) rows.set(c.address, c);
  for (const c of checks) rows.set(c.id, c);
  const problems: string[] = [];
  for (const group of groups ?? []) {
    if (!group.sameBindings) continue;
    let first: string | undefined;
    for (const {check} of group.alternatives) {
      const row = rows.get(check);
      if (!row?.snapshot || !row.bind || !Object.keys(row.bind).length || !row.observation) {
        problems.push(group.id + " requires a bound snapshot for " + check + ".");
        continue;
      }
      const key = digest([row.snapshot, row.observation, row.bind, row.start?.expectedInit]);
      if (first !== undefined && first !== key) {
        problems.push(group.id + " requires matching snapshots, bindings and declared initializers. Check " + check + ".");
      }
      first ??= key;
    }
  }
  return problems;
}
