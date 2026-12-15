import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { nativeModel, type NativeModel } from "./native.ts";

export type SpockResult = {
  status: "holds" | "violated" | "matches" | "diverges" | "proved" | "inconclusive" | "error";
  report: Record<string, unknown>;
  detail: string;
  native?: NativeModel;
};

type Job = {
  root: string;
  spec: string;
  model: string;
  mode: "check" | "trace" | "prove";
  trace?: string;
  maxStates?: number;
  timeoutMs?: number;
  includeNative?: boolean;
};

export const version = "0.17.0";

// Start the native process directly so a timeout stops the search itself.
const executable = process.platform === "win32" ? "spock.exe" : "spock";
const bundled = fileURLToPath(new URL(
  `../node_modules/spock-cli/vendor/${process.platform}-${process.arch}/${executable}`, import.meta.url,
));

class TimedOut extends Error {}

function invoke(args: string[], timeout: number, cwd?: string) {
  // A zero timeout disables the child process limit.
  if (timeout <= 0) throw new TimedOut("Spock timed out.");
  const child = spawnSync(existsSync(bundled) ? bundled : executable, args, {
    cwd, encoding: "utf8", timeout, killSignal: "SIGKILL", maxBuffer: 8 * 1024 * 1024,
  });
  const failure: NodeJS.ErrnoException | undefined = child.error;
  if (failure?.code === "ENOENT") throw new Error(`Spock ${version} is missing. Run npm ci --omit=dev --ignore-scripts in the Dossier plugin directory or put spock ${version} on PATH.`);
  if (failure?.code === "ETIMEDOUT") throw new TimedOut("Spock timed out.");
  if (failure?.code === "ENOBUFS") throw new Error("Spock output exceeded 8 MiB.");
  if (failure) throw failure;
  if (child.signal) throw new Error(`Spock stopped with ${child.signal}.`);
  return child;
}

export function engineVersion(): string {
  const child = invoke(["--version"], 5_000);
  if (child.status !== 0 || child.stdout.trim() !== `spock ${version}`) {
    throw new Error(`Expected Spock ${version}, received ${child.stdout.trim().slice(0, 80) || "no version"}.`);
  }
  return version;
}

// Optional model inventory is collected only on staged inputs. Neither command
// runs a search. An unsupported model or tool failure leaves the verdict intact.
type Selection = Pick<Job, "root" | "spec" | "model">;

export function describeSpock(selection: Selection) {
  if (!isAbsolute(selection.root) || !selection.spec || isAbsolute(selection.spec) || selection.spec.split(/[\\/]/).includes("..")) return;
  try { engineVersion(); } catch { return; }
  return details(selection);
}

function details({root, spec, model}: Selection, deadline = Infinity, resolved?: string) {
  try {
    const remaining = () => Math.min(5_000, deadline - Date.now());
    const args = ["--root", ".", "--model=" + model, "--", spec];
    const generated = invoke(["generate", "--json", ...args], remaining(), root);
    if (generated.status !== 0) return;
    if (!resolved) {
      const ir = invoke(["check", "--no-config", "--no-cache", "--ir", ...args], remaining(), root);
      if (ir.status !== 0) return;
      resolved = ir.stdout;
    }
    return nativeModel(JSON.parse(generated.stdout), resolved, spec, model);
  } catch { return; }
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positive(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

// A successful JSON check doesn't distinguish an empty property list or pruned
// exploration. Ask this same Spock build for the resolved model, including inheritance.
function scopeLimit(ir: string, name: string): string | undefined {
  const model = /^    model: Model \{\n([\s\S]*?)^    \},/m.exec(ir)?.[1];
  if (!model?.startsWith(`        name: ${JSON.stringify(name)},`)) return "Cannot establish the selected model's scope.";
  if (!model.includes("        constraints: [],") || !model.includes("        step_constraints: [],")
      || !model.includes("        view: None,") || !model.includes("        symmetry: [],")) {
    return "The model restricts or merges explored states.";
  }
  if (!/^        (invariants|properties|step_properties): \[$/m.test(model) && !model.includes("        deadlock: true,")) {
    return "The model has no property and deadlock checking is off.";
  }
}

function proofFailure(report: SpockResult["report"]): string {
  const failures = Array.isArray(report.failures) ? report.failures.filter(object) : [];
  if (failures.some(f => f.kind === "vacuity")) return "The model's assumptions are contradictory.";
  const paths = failures.map(f => f.reachability).filter(object);
  if (paths.some(p => p.kind === "reachable")) {
    return "Induction failed. Spock reached the starting state of a failed step.";
  }
  const bound = paths.find(p => p.kind === "unreachable")?.depth;
  if (positive(bound)) return `Induction failed. Spock found no path to a failed step's starting state within ${bound} steps.`;
  return "Induction failed. A counterexample to induction may be unreachable.";
}

function uncheckedRequirements(value: unknown): string {
  if (!Array.isArray(value)) return "Spock did not report whether any requirements were unchecked.";
  return value.length ? `Spock left ${value.join(", ")} unchecked.` : "";
}

export function runSpock(job: Job): SpockResult {
  const { root, spec, model, mode, trace, maxStates = 100_000, timeoutMs = 30_000 } = job;
  let deadline = 0;
  let report: SpockResult["report"] = {};
  const result = (status: SpockResult["status"], detail: string, resolved?: string): SpockResult => {
    const answer: SpockResult = { status, report, detail };
    if (job.includeNative && status !== "error" && report.model === model) answer.native = details(job, deadline, resolved);
    return answer;
  };
  if (!positive(maxStates) || !positive(timeoutMs) || timeoutMs > 2 ** 31 - 1) {
    return result("error", "Spock needs a positive state limit and a valid timeout.");
  }
  const paths = mode === "trace" ? [spec, trace ?? ""] : [spec];
  if (!isAbsolute(root) || paths.some(path => !path || isAbsolute(path) || path.split(/[\\/]/).includes(".."))) {
    return result("error", "Provide relative input paths within the staged workspace.");
  }
  try {
    engineVersion();
    const args = [mode, "--root", ".", `--model=${model}`];
    if (mode === "trace") args.push("--max-states", String(maxStates));
    else args.push("--no-cache", "--workers", "1", "--ignore-expect");
    if (mode === "check") args.push("--exact", "--no-gpu", "--no-config", "--max-distinct", String(maxStates));

    deadline = Date.now() + timeoutMs;
    const child = invoke([...args, "--json", "--", ...paths], timeoutMs, root);
    // Selection errors such as a missing model only produce a JSON diagnostic on stderr.
    const raw = child.stdout.trim() || child.stderr.trim();
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw, (_, value) => {
        if (Number.isInteger(value) && !Number.isSafeInteger(value)) throw new RangeError("Unsafe integer");
        return value;
      });
    } catch (error) {
      return result("error", error instanceof RangeError ? "Spock reported an integer outside the safe range."
        : "Spock returned no single readable JSON report.");
    }
    if (!object(parsed) || parsed.version !== 1) return result("error", "Unrecognized Spock report.");
    report = parsed;
    const outcome = report.outcome;
    if (!object(outcome)) {
      return result("error", typeof report.message === "string" ? report.message : "Missing Spock outcome.");
    }
    const { kind, message } = outcome;
    // Native syntax errors can precede model selection and carry a null model.
    if (kind === "error") {
      const reason = typeof message === "string" ? message : "Spock reported an error.";
      // Spock 0.17 reports a false assumption as an error in trace mode only.
      const incomplete = mode === "trace"
        ? /^the run could be in more than \d+ states|^the assumption \S+ doesn't hold$/.test(reason)
        : /^stopped after \d+ distinct states/.test(reason);
      return result(incomplete ? "inconclusive" : "error", reason);
    }
    if (report.spec !== spec || report.model !== model || (mode === "trace" && report.trace !== trace)) {
      return result("error", "Spock returned a report for different inputs.");
    }
    if (kind === "assumption") return result("inconclusive", `An assumption failed (${outcome.name}).`);
    const unchecked = mode === "trace" ? "" : uncheckedRequirements(report.unchecked);
    // Spock may dispatch an abstract model to induction even under 'check'.
    if (mode === "prove" || "obligations" in report) {
      if (kind === "proved" && !unchecked && positive(report.obligations) && report.proved === report.obligations
          && report.unknown === 0 && report.failed === 0 && child.status === 0) {
        return result("proved", `Spock proved all induction obligations (${report.obligations}). Reachability remains unverified.`);
      }
      const failure = report.failed ? proofFailure(report) : "";
      return result("inconclusive", [failure, unchecked].filter(Boolean).join(" ") || "Spock did not complete a nonempty proof.");
    }
    const exceeded = positive(report.distinct) && report.distinct > maxStates
      ? `The search exceeded ${maxStates} distinct states.` : "";
    const incomplete = [unchecked, exceeded].filter(Boolean).join(" ");
    if (kind === "invariant" || kind === "step_property" || kind === "property" || kind === "deadlock") {
      const witness = mode === "trace" ? report.behavior : report.trace;
      if (!Array.isArray(witness) || !witness.length) return result("inconclusive", "Missing counterexample.");
      let detail = kind === "deadlock" ? "Spock found a deadlock" : `Spock found a violation of ${outcome.name}`;
      if (mode === "trace" && positive(outcome.line)) {
        if (witness.at(-1)?.line === null) detail += " on a hidden step";
        detail += ` while matching trace line ${outcome.line}`;
      }
      if (incomplete) return result("inconclusive", detail + ". " + incomplete);
      return result("violated", detail + ".");
    }
    if (incomplete) return result("inconclusive", incomplete);
    if (mode === "trace") {
      if (kind === "diverges") return result("diverges", `No behavior matches trace line ${outcome.line}.`);
      if (kind !== "matches" || child.status !== 0) return result("inconclusive", "Spock did not establish a trace match.");
      const coverage = report.coverage;
      if (!positive(report.states) || report.matched !== report.states || !object(coverage)
          || ![coverage.observed_fields, coverage.actions].some(items => Array.isArray(items) && items.length)) {
        return result("inconclusive", "The trace lacks a complete match with observed fields or actions.");
      }
      return result("matches", "At least one behavior matches all recorded observations.");
    }
    if (kind !== "ok" || child.status !== 0 || !positive(report.distinct)) {
      return result("inconclusive", "Spock did not complete a nonempty search.");
    }
    const ir = invoke([...args, "--ir", "--", spec], deadline - Date.now(), root);
    const limit = scopeLimit(ir.stdout, model);
    if (limit || ir.status !== 0) return result("inconclusive", limit ?? "Cannot establish model scope.", ir.stdout);
    return result("holds", `Spock checked ${report.distinct} distinct ${report.distinct === 1 ? "state" : "states"} in this model.`, ir.stdout);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return result(error instanceof TimedOut ? "inconclusive" : "error", detail);
  }
}
