import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { write } from "./files.ts";
import { patience } from "./spock.ts";
import type { EvidenceItem } from "./records/evidence.ts"
import type { ProofResult } from "./records/receipt.ts"

type Theorem = Required<EvidenceItem>
export const foundation = ["propext", "Classical.choice", "Quot.sound"];

// Inspect the elaborated environment. A matching string, an example or a
// declaration imported from another module is insufficient.
function inspector(f: Theorem) {
  return [
    "import Lean", "import " + f.module,
    "open Lean Elab Command",
    "run_cmd do",
    "  let env ← getEnv",
    "  let n := `" + f.declaration,
    '  let some (.thmInfo thm) := env.find? n | throwError "Expected a theorem"',
    '  let some idx := env.getModuleIdxFor? n | throwError "Missing defining module"',
    "  let mod := env.header.moduleNames[idx.toNat]!",
    "  let axs ← collectAxioms n",
    "  let type ← liftTermElabM do Meta.ppExpr thm.type",
    '  IO.println ("DOSSIER " ++ (toJson (mod.toString, type.pretty, axs.map Name.toString)).compress)',
  ].join("\n") + "\n";
}

export class Unavailable extends Error {}

// Run the declared build from the repository root. Inspect its selected environment.
export function inspectLean(root:string, f: Theorem, files: Map<string,string>): { proof: ProofResult, version: string, lake:string } {
  const dir = mkdtempSync(join(tmpdir(), "dossier-lean-"));
  const env = {PATH:process.env.PATH}
  const call = (cmd: string, ...args: string[]) => {
    const r = spawnSync(cmd, args, { cwd: root, env, encoding: "utf8", timeout: patience, maxBuffer: 4*1024*1024 });
    if (r.error) throw new Unavailable(r.error.message);
    if (r.status !== 0) throw new Error((r.stdout + r.stderr).replaceAll(dir, "<project>").trim().slice(-1600) || cmd + " failed");
    return r.stdout.trim();
  };
  try {
    const toolchain = files.get(f.project + "/lean-toolchain")!.trim();
    const pin = /^leanprover\/lean4:v(\d+\.\d+\.\d+)$/.exec(toolchain);
    if (!pin) throw new Error("Pin a stable Lean toolchain");
    for (const [path, text] of files) {
      const local = path.slice(f.project.length + 1);
      if (!local.endsWith(".lean") && !["lean-toolchain","lakefile.toml","lake-manifest.json"].includes(local)) {
        throw new Error("Unsupported Lean project input " + path);
      }
      if (local === "lakefile.toml" && /\brequire\b/.test(text)) throw new Error("Use a self-contained Lean project without external Lake dependencies");
      if (local === "lake-manifest.json" && JSON.parse(text).packages?.length) throw new Error("External Lake packages are unsupported");
    }
    const lake = call("lake","--version")
    const lean = (...args:string[]) => call("lake","-d",f.project,"env","lean",...args)
    const version = lean("--version")
    if (version.match(/\(version (\d+\.\d+\.\d+)(?=[, )])/)?.[1] !== pin[1])
      throw new Unavailable("Expected " + toolchain + ", found " + version)
    const [program,...args] = f.command
    call(program,...args)
    write(dir,"DossierInspect.lean",inspector(f))
    const lines = lean(join(dir,"DossierInspect.lean")).split("\n").filter(s => s.startsWith("DOSSIER "))
    if (lines.length !== 1) throw new Error("Missing or ambiguous Lean declaration report");
    const [module, [type, axioms]] = JSON.parse(lines[0].slice(8));
    if (module !== f.module || !type?.trim() || !Array.isArray(axioms)) throw new Error("Declaration is defined in " + module + ", expected " + f.module);
    return {proof:{module, declaration: f.declaration, type, axioms: axioms.sort()},version,lake}
  } finally {
    rmSync(dir, {recursive:true, force:true});
  }
}
