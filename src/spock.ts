import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const version = "0.21.0";
// One attempt of any kind ends after half an hour.
export const patience = 30 * 60 * 1000;

// Start the native process directly so a timeout stops the search itself.
const executable = process.platform === "win32" ? "spock.exe" : "spock";
export const bundled = fileURLToPath(new URL(
  `../node_modules/spock-cli/vendor/${process.platform}-${process.arch}/${executable}`, import.meta.url,
));

class TimedOut extends Error {}

export function invoke(args: string[], timeout: number, cwd?: string) {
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

// JSON numbers in state and action values can span Spock's native 64-bit
// range. Store the exact decimal text and mark only converted values. Counts,
// verdict fields and other metadata must retain their normal, safe types.
const traceNumber = /^\/(?:witnesses\/\d+\/trace|trace|behavior)\/\d+\/(?:state|args)(?:\/|$)/;

function wideInteger(value: unknown): value is string {
  if (typeof value !== "string" || !/^-?[1-9]\d{15,19}$/.test(value)) return false;
  const n = BigInt(value);
  return n >= -(1n << 63n) && n < (1n << 64n) && (n < -9007199254740991n || n > 9007199254740991n);
}

class UnsafeReport extends Error {}

export function readReport(raw: string): { report: unknown; integerPaths?: string[] } {
  // Capture the token directly. Stringifying the parsed Number would lose
  // one-unit differences. A marker never comes from the wire.
  const token = Symbol("integer");
  let tagged = false;
  const report: unknown = JSON.parse(raw, (_key, value, context?: { source?: string }) => {
    if (typeof value === "number" && (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
      tagged = true;
      return { [token]: context?.source ?? "" };
    }
    return value;
  });
  if (!tagged) return { report };
  const paths: string[] = [];
  function convert(node: unknown, path: string): unknown {
    if (!node || typeof node !== "object") return node;
    if (token in node) {
      const text = node[token];
      if (!traceNumber.test(path) || !wideInteger(text)) {
        const literal = typeof text === "string" && text.length && text.length <= 80 ? " (" + text + ")" : "";
        throw new UnsafeReport("Spock reported an unsupported integer at " + (path || "the report root") + literal + ".");
      }
      paths.push(path);
      return text;
    }
    for (const [key, child] of Object.entries(node)) {
      const field = key.replaceAll("~", "~0").replaceAll("/", "~1");
      (node as Record<string, unknown>)[key] = convert(child, path + "/" + field);
    }
    return node;
  }
  return { report: convert(report, ""), integerPaths: paths.sort() };
}
