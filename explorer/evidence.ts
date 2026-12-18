import type { Check, CheckView, Layer, Result, Support } from "../src/types.ts";
import { hitPath, type Book } from "./reader.ts";

export const reviewNames = { implementation: "Implementation", operation: "Operation", reasoning: "Reasoning" };

// The reviewed use of a theorem and a link to the implementation are distinct.
export function reviewStatus(check: CheckView, layer: Layer, shared = false) {
  const link = check.applicability[layer];
  if (link) return link.status;
  if (layer === "implementation" && (shared || check.support?.length)) return "No implementation review";
  if (layer === "reasoning" && check.support?.length) return "No reasoning review";
}

export function supportRows(book: Book, links?: Support[]) {
  return (links ?? []).map(link => {
    const target = book.pages.get(hitPath({address:link.record}));
    const fact = target?.kind === "evidence" ? target.fact : undefined;
    return {
      ...link, path:fact && target?.path, title:fact?.title ?? link.record, status:fact?.status ?? "unavailable",
      declaration:fact?.kind === "theorem" ? fact.declaration : undefined, assumptions:fact?.assumptions,
    };
  });
}

// A current result can outlive each review independently.
type Review = { status: string; basis?: string; assessedAt?: string };
type Reviews = { applicability: Review & Partial<Record<Layer, Review>> };

export function assessment(check: Reviews, layer: Layer) {
  const review = check.applicability[layer];
  if (!review) return;
  return {
    ...review,
    name: reviewNames[layer],
    basisLabel: review.basis && (review.status === "linked" ? "Author’s basis" : "Previous basis"),
  };
}

export function supportingFiles(check: Pick<Check, "snapshot" | "evidence" | "implementationEvidence">, layer: Layer) {
  if (layer === "reasoning") return;
  if (layer === "operation") return check.snapshot ? check.evidence : undefined;
  const design = check.snapshot ? [] : check.evidence ?? [];
  return [...new Set([...(check.implementationEvidence ?? []), ...design])];
}

export function changedInputs(names: string[]) {
  const inputs = new Map<string, { name: string; path?: string; problem?: string }>();
  for (const name of names) {
    if (!/^(source|evidence):/.test(name)) {
      inputs.set(name, { name });
      continue;
    }
    // A missing file can produce both a failed lookup and a digest change.
    const [ref, ...rest] = name.split(" · ");
    if (rest.length || !inputs.has(ref)) {
      inputs.set(ref, { name: ref, path: ref.slice(ref.indexOf(":") + 1), problem: rest.join(" · ") });
    }
  }
  return [...inputs.values()];
}

type Fields = Record<string, unknown>;
export function fields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function traceRanges(length: number) {
  const size = 100;
  return Array.from({ length: Math.ceil(length / size) }, (_, n) => {
    const first = n * size, last = Math.min(length, first + size) - 1;
    return { first, last, deferred: first > 0 && last < length - 1 };
  });
}

export function fieldValue(step: Fields | undefined, key: string, expand = false) {
  const state = step?.state;
  return fields(state) && Object.hasOwn(state, key) ? JSON.stringify(state[key], null, expand ? 2 : 0) : "∅";
}

// Compare with the preceding native state, including across deferred ranges.
// A missing key and an explicit null must remain distinguishable.
export function stateDelta(steps: Fields[], index: number, absent = "∅") {
  const current = steps[index].state, previous = steps[index - 1]?.state;
  const state = fields(current) ? current : {};
  const before = fields(previous) ? previous : {};
  const keys = new Set([...Object.keys(before), ...Object.keys(state)]);
  const changes = [], same = [];
  for (const key of keys) {
    const old = fieldValue(steps[index - 1], key);
    const next = fieldValue(steps[index], key);
    if (old === next) same.push(key + " = " + next);
    else changes.push(key + " = " + (index ? (old === "∅" ? absent : old) + " → " : "") + (next === "∅" ? absent : next));
  }
  return { changes, same };
}

function actionName(step: unknown, fallback: string) {
  if (!fields(step)) return fallback;
  const args = Array.isArray(step.args) && step.args.length
    ? "(" + step.args.map(value => JSON.stringify(value)).join(", ") + ")" : "";
  return (typeof step.action === "string" ? step.action : fallback) + args;
}

export function stepName(step: Fields, index: number) {
  const action = actionName(step, index === 0 ? "Initial state" : "State");
  const line = step.line === null ? "Hidden step" : typeof step.line === "number" ? "Line " + step.line : undefined;
  return { action, line };
}

function returnIndex(steps: unknown, report: Fields) {
  const to = report.back_to;
  if (!Array.isArray(steps) || typeof to !== "number" || !Number.isInteger(to) || to < 0 || to >= steps.length) return;
  return to;
}

export function traceLoop(steps: unknown, report: Fields) {
  const to = returnIndex(steps, report);
  if (to === undefined || !Array.isArray(steps)) return;
  return ["State " + (steps.length - 1), actionName(report.back_step, ""), "State " + to].filter(Boolean).join(" → ");
}

export type Path = {
  title: string;
  steps: Fields[];
  reconstructed: boolean;
  loop?: string;
  backTo?: number;
  backStep?: unknown;
};

type PathResult = Pick<Result, "report" | "status">;

// A failed branching property can depend on every continuation from a state.
// Only the native marker distinguishes its prefix from a short linear path.
export function hasBranchingPrefix(result?: PathResult) {
  if (result?.status !== "violated" || result.report.trace_kind !== "branching_prefix") return false;
  const { trace } = result.report;
  return Array.isArray(trace) && trace.length > 0 && trace.every(step => fields(step) && fields(step.state));
}

export function modelPaths(result: PathResult) {
  const { report, status } = result;
  const paths: Path[] = [];
  function add(title: string, steps: unknown, owner: Fields, reconstructed = false) {
    // A trace-mode report stores a file name in trace and native states in behavior.
    // Never filter individual states, which would renumber the return edge.
    if (!Array.isArray(steps) || !steps.length || !steps.every(fields)) return;
    paths.push({ title, steps, reconstructed, loop: traceLoop(steps, owner),
      backTo: returnIndex(steps, owner), backStep: owner.back_step });
  }
  const title = status === "violated" ? "Model counterexample" : "Model path";
  const prefixTitle = Array.isArray(report.trace) && report.trace.length === 1
    ? "Starting state where the property fails" : "Path to the state where the property fails";
  add(hasBranchingPrefix(result) ? prefixTitle : title, report.trace, report);
  add(status === "diverges" ? "Matching prefix" : status === "matches" ? "One matching model path" : title,
    report.behavior, report, true);
  if (Array.isArray(report.witnesses)) {
    for (const witness of report.witnesses) {
      if (fields(witness)) add("Model witness · " + witness.name, witness.trace, witness);
    }
  }
  return paths;
}
