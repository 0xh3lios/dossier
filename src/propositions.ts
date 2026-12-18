import type { BehaviorView, CertoraView, DossierView, EvidenceView, Proposition, Use } from "./types.ts";

export function propositionPath(address: string) {
  const match = address.match(/^([^/]+\/[^/]+\/[^/]+)\/propositions\/([^/]+)$/);
  return match && {behavior:match[1], id:match[2]};
}

export function rulePath(address: string) {
  const match = address.match(/^([^/]+)\/verification\/([^/]+)\/rules\/([a-zA-Z_]\w*)$/);
  return match && {owner:match[1], run:match[2], name:match[3]};
}
export function ruleAddress(owner:string, run:string, name:string) {
  return owner + "/verification/" + run + "/rules/" + name;
}

export function ruleStatus(run: CertoraView, r: CertoraView["rules"][number]) {
  return run.changed.length || r.issues.length ? "review" : r.outcome;
}

export function citedRule(runs: CertoraView[] | undefined, rule: string) {
  const [project, name] = rule.split("/");
  const run = runs?.find(c => c.id === project);
  const r = run?.rules.find(r => r.name === name);
  return run && r ? {run, rule:r} : undefined;
}

// This is the disposition of one citation, never a vote on the statement.
// An unreviewed model still has its own outcome.
export function resolveUse(d: DossierView, b: BehaviorView, facts: EvidenceView[], u: Use) {
  if ("check" in u) {
    const c = b.checks.find(c => c.id === u.check);
    const outcome = c?.freshness === "current" ? c.result?.status : c?.freshness;
    const changed = [...c?.changed ?? [], ...c?.applicability.changed ?? []];
    const ready = c && c.freshness === "current" && c.applicability.status === "linked" &&
      ["holds","matches","violated","diverges","proved"].includes(outcome ?? "");
    return {kind:"check" as const, check:c, outcome, changed, ready:!!ready};
  }
  if ("fact" in u) {
    const f = facts.find(f => f.address === "evidence/" + d.id + "/" + u.fact);
    return {kind:"fact" as const, fact:f, outcome:f?.status, changed:f?.changed ?? [],
      ready:!!f && ["executed","proved","calculated"].includes(f.status)};
  }
  const found = citedRule(d.certora, u.rule);
  const changed = found ? [...found.run.changed, ...found.rule.issues] : [];
  return {kind:"rule" as const, ...found, outcome:found?.rule.outcome, changed,
    ready:!!found && !changed.length && ["verified","violated"].includes(found.rule.outcome)};
}

export function checksFor(b: BehaviorView, p: Proposition) {
  return b.checks.filter(c => p.uses.some(u => "check" in u && u.check === c.id));
}

// The reader keeps a cited rule's assumptions and all of its prerequisites.
// Prerequisites precede their consumers in each validated run.
export function selectedVerification(d: DossierView, explicit?: string): DossierView {
  if (!d.certora) return d;
  const needed = new Set(explicit ? [explicit] : []);
  for (const m of d.modules) for (const b of m.behaviors) for (const p of b.propositions ?? [])
    for (const u of p.uses) if ("rule" in u) needed.add(u.rule);
  const {certora, ...rest} = d;
  const runs = certora.flatMap(run => {
    for (let i = run.rules.length - 1; i >= 0; i--) {
      const r = run.rules[i];
      if (needed.has(run.id + "/" + r.name)) for (const name of r.requires ?? []) needed.add(run.id + "/" + name);
    }
    const rules = run.rules.filter(r => needed.has(run.id + "/" + r.name));
    return rules.length ? [{...run, rules}] : [];
  });
  return runs.length ? {...rest, certora:runs} : rest;
}

export function selectedStatements(b: BehaviorView, ps: Proposition[]): BehaviorView {
  const checks = b.checks.filter(c => ps.some(p => p.uses.some(u => "check" in u && u.check === c.id)));
  const example = b.example?.propositions.every(id => ps.some(p => p.id === id)) ? b.example : undefined;
  const {support: _, ...rest} = b;
  return {...rest, checks, propositions:ps, example};
}

export function passageState(d: DossierView, b: BehaviorView, facts: EvidenceView[], p: Proposition) {
  const uses = p.uses.map(u => ({u, result:resolveUse(d,b,facts,u)}));
  if (uses.some(({u,result}) => u.role !== "illustrates" && (!result.ready || result.changed.length))) return "review";
  if (uses.some(({u,result}) => u.role !== "illustrates" && (u.role === "challenges" ||
      ["violated","diverges"].includes(result.outcome ?? "")))) return "challenged";
  if (p.gap || !uses.some(({u}) => u.role === "supports")) return "open";
  return "documented";
}
