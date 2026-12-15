import { existsSync } from "node:fs";
import { posix } from "node:path";
import { digest, json, pretty, read, replace, resolveFile } from "./files.ts";
import type { Plan } from "./inputs.ts";
import type { Applicability, CheckView, Layer, Link, Result } from "./types.ts";
import { version } from "./spock.ts";

// A run can replace a result. Only an explicit assessment can replace the
// explanation of why that model is relevant to the subject.
export function recordPath(address: string, category: "results" | "assessments", manifest?: string) {
  const [id, ...rest] = address.split("/");
  const study = id === "investigations";
  const parent = manifest ? posix.dirname(manifest) : study ? "investigations/" + rest[0] : "dossiers/" + id;
  return [parent, category, ...(study ? rest.slice(1) : rest)].join("/") + ".json";
}
export function differences(previous: Record<string,string>, current: Record<string,string>) {
  return [...new Set([...Object.keys(previous), ...Object.keys(current)])].filter(k => previous[k] !== current[k]);
}

export function complete(check: CheckView) {
  return check.freshness === "current" && !!check.result &&
    ["holds", "matches", "proved", "violated", "diverges"].includes(check.result.status);
}

// Preserve different native witnesses. Ignore elapsed time and calendar time.
export function outcome(result: Result) {
  const { seconds, ...report } = result.report;
  return digest({ report, integerPaths: result.integerPaths, status: result.status, engine: result.engine });
}

type Review = {
  inputs: Record<string, string>;
  engine: string;
  outcome: string;
  basis: string;
  assessedAt: string;
};
type Assessment = { address: string; implementation?: Review; operation?: Review; reasoning?: Review };

function readAssessment(root: string, plan: Plan): Assessment {
  const path = recordPath(plan.address, "assessments", plan.manifest);
  if (!existsSync(resolveFile(root, path))) return { address: plan.address };
  const { assessment, checksum } = json(read(root, path), path) as {assessment: Assessment; checksum: string};
  if (!assessment || assessment.address !== plan.address || digest(assessment) !== checksum ||
      (!assessment.implementation && !assessment.operation && !assessment.reasoning)) throw new Error("Invalid assessment: " + path);
  for (const layer of [assessment.implementation, assessment.operation, assessment.reasoning]) {
    if (layer && (!layer.basis.trim() || !layer.inputs)) throw new Error("Invalid assessment: " + path);
  }
  return assessment;
}

function required(plan: Plan, layer: Layer): boolean {
  if (layer === "reasoning") return !!plan.reasoning;
  if (layer === "operation") return !!plan.check.snapshot && (plan.observation?.kind === "recorded" || !!plan.check.evidence?.length);
  return !!(plan.sources.length || plan.check.implementationEvidence?.length || (!plan.check.snapshot && plan.check.evidence?.length));
}

function inputs(plan: Plan, layer: Layer) {
  return { "@model": plan.digest, ...plan[layer] };
}

export function assess(root: string, plan: Plan, row: CheckView, basis: string, layer?: Layer) {
  if (!basis.trim()) throw new Error("Explain the correspondence and limits with --basis");
  if (!complete(row)) throw new Error("A current, conclusive model result is required");
  const layers = layer ? [layer] : (["implementation", "operation", "reasoning"] as const).filter(key => required(plan, key));
  if (!layers.length) throw new Error("Cite source or independent evidence first");
  // A targeted renewal must keep the other review and its original fingerprints.
  const assessment: Assessment = layer ? readAssessment(root, plan) : { address: plan.address };
  for (const key of layers) {
    const problems = plan[`${key}Problems`] ?? [];
    if (problems.length) throw new Error(problems.join(", "));
    if (!required(plan, key)) throw new Error("Missing " + key + " evidence");
    if (key === "operation" && !plan.check.evidence?.length) {
      throw new Error("Cite the underlying measurement or its reproduction in evidence");
    }
    assessment[key] = { inputs: inputs(plan, key), engine: version, basis: basis.trim(),
      assessedAt: new Date().toISOString(), outcome: outcome(row.result!) };
  }
  replace(root, recordPath(row.address, "assessments", plan.manifest), pretty({ assessment, checksum: digest(assessment) }));
}

function link(plan: Plan, result: Result | undefined, layer: Layer, review?: Review): Link | undefined {
  const changed = [...plan[`${layer}Problems`] ?? []];
  if (!review) {
    if (changed.length) return { status: "review", changed };
    return required(plan, layer) ? { status: "unassessed", changed } : undefined;
  }
  if (!required(plan, layer)) changed.push("Removed " + layer + " evidence");
  changed.push(...differences(review.inputs, inputs(plan, layer)));
  if (plan.problem) changed.push(plan.problem);
  if (review.engine !== version || result?.engine !== version) changed.push("Spock version");
  if (!result || result.digest !== plan.digest || review.outcome !== outcome(result)) changed.push("Model outcome");
  return { status: changed.length ? "review" : "linked", basis: review.basis, assessedAt: review.assessedAt, changed };
}

export function applicability(root: string, plan: Plan, result: Result | undefined): Applicability {
  try {
    const saved = readAssessment(root, plan);
    const implementation = link(plan, result, "implementation", saved.implementation);
    const operation = link(plan, result, "operation", saved.operation);
    const reasoning = link(plan, result, "reasoning", saved.reasoning);
    const links = [implementation, operation, reasoning].filter((item): item is Link => !!item);
    const changed = [...new Set(links.flatMap(item => item.changed))];
    const status = changed.length ? "review" : links.some(item => item.status === "unassessed") ? "unassessed"
      : links.length ? "linked" : "model-only";
    const basis = [...new Set(links.map(item => item.basis).filter(Boolean))].join("\n") || undefined;
    const assessedAt = links.map(item => item.assessedAt).filter(Boolean).sort().at(-1);
    return { status, implementation, operation, reasoning, changed, basis, assessedAt };
  } catch (error) {
    return { status: "review", changed: [String(error)] };
  }
}
