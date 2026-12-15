import assert from "node:assert/strict";
import { copyFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { snapshot } from "../../../src/schema.ts";
import type { Check, Snapshot } from "../../../src/types.ts";
import { load, trial } from "../../../src/workspace.ts";

export function readCheckpoint() {
  return snapshot(JSON.parse(readFileSync(new URL("./reads.json", import.meta.url), "utf8")));
}

// Keep the amounts in BigInt. Spock sees only thresholds for a single full wipe.
export function project(record: Snapshot) {
  const v = record.values;
  function uint(k: string) {
    const n = v[k];
    assert.ok(typeof n === "string" && /^(0|[1-9][0-9]*)$/.test(n), "Missing or invalid " + k);
    return BigInt(n);
  }
  const ray = 10n ** 27n;
  const art = uint("art"), rate = uint("rate"), balance = uint("bufferWad");
  assert.ok(v.live === true && v.decimals === 18 && art > 0n && rate > 0n);
  assert.ok(uint("base") + uint("duty") === ray, "A changing rate needs a new projection");
  assert.ok(BigInt(Date.parse(record.asOf) / 1000) >= uint("rho"));
  assert.ok(typeof v.callerWard === "boolean" && typeof v.callerWipeRole === "boolean");
  const rad = art * rate;
  const wad = (rad + ray - 1n) / ray;
  assert.equal(wad * ray / rate, art, "A single wipe would not clear exactly this art");
  const projected = {
    funded: balance >= wad,
    access: v.callerWard || v.callerWipeRole,
    allowances: uint("bufferToVault") >= wad && uint("vaultToJoin") >= wad,
    other: uint("bufferToSpender") >= wad,
  };
  return { rad, wad, shortfall: balance >= wad ? 0n : wad - balance, projected };
}

export function study() {
  const root = mkdtempSync(join(tmpdir(), "dossier-allocator-"));
  try {
    const reads = readCheckpoint();
    cpSync(new URL("./dossiers/", import.meta.url), join(root, "dossiers"), { recursive: true });
    const { projected } = project(reads);
    for (const file of ["reads.json", "study.ts", "repayment.spock"]) {
      copyFileSync(new URL(file, import.meta.url), join(root, file));
    }
    writeFileSync(join(root, "inputs.json"), JSON.stringify({ ...reads, values: projected }));
    function check(model: string, title: string, intent: Check["intent"], reserve = false): Check {
      return {
        id: model, model, title, intent, scope: reserve ? "counterfactual" : "operational",
        spec: "repayment.spock", snapshot: "inputs.json", evidence: ["reads.json", "study.ts"],
        bind: { FUNDED: "funded", WIPE_ACCESS: "access", WIPE_ALLOWANCES: "allowances", OTHER_ALLOWANCE: "other" },
      };
    }
    return trial(load(root), {
      title: "BLOOM repayment at Ethereum block 26,037,945",
      objective: "Compare repayment capacity and the choices that preserve it.",
      question: "Can the Vault clear its debt, and which choices preserve that option?",
      assumptions: [
        "Fixed rate, authority and downstream execution. One full contribution may arrive, except in the first check.",
        "The competing spender can exercise its allowance unless the scenario reserves the funds. The external funder may decline every request.",
      ],
      checks: [
        check("alone", "Existing cash can cover a full wipe", "possibility"),
        check("possible", "An external contribution can enable repayment", "possibility"),
        check("shared", "Repayment remains possible after every permitted step", "preservation"),
        check("reserved", "Excluding the competing use preserves the option", "preservation", true),
        check("progress", "Excluding the competing use ensures eventual repayment", "progress", true),
      ],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { rad, wad, shortfall } = project(readCheckpoint());
  console.log("Debt (rad)", String(rad), "Full wipe (wad)", String(wad), "Shortfall (wad)", String(shortfall));
  for (const c of study().checks) {
    console.log(c.id, c.result!.status, c.title);
    if (["inconclusive", "error"].includes(c.result!.status)) process.exitCode = 2;
  }
}
