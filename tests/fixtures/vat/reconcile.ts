import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

type Ledger = {
  debt: string;
  vice: string;
  initialized: string[];
  ilks: [string, string, string][];
};

export function checkpoint(): Ledger {
  return JSON.parse(readFileSync(new URL("./checkpoint.json", import.meta.url), "utf8"));
}

function uint(value: string): bigint {
  assert.ok(typeof value === "string" && /^(0|[1-9][0-9]*)$/.test(value), "Expected an unsigned decimal string");
  return BigInt(value);
}

// This checkpoint has a fixed domain. Never silently drop a key with zero Art.
export function reconcile(data: Ledger) {
  const pending = new Set(data.initialized);
  assert.ok(pending.size === 78 && data.initialized.length === pending.size, "Expected 78 distinct init events");
  const other = new Set(["", "PAX-A", "RWA-001", "USDP-A"]);
  let backed = 0n;
  let discardedByWadRounding = 0n;
  for (const [ilk, art, rate] of data.ilks) {
    const wad = uint(art), ray = uint(rate);
    if (other.delete(ilk)) {
      assert.ok(wad === 0n && ray === 0n, "Unexpected balance on a fold-only key");
      continue;
    }
    assert.ok(pending.delete(ilk), "Duplicate or unrecognized ilk " + ilk);
    const rad = wad * ray;
    backed += rad;
    discardedByWadRounding += rad % (10n ** 27n);
  }
  assert.ok(!pending.size && !other.size, "Missing Vat getter");
  const debt = uint(data.debt), vice = uint(data.vice);
  return { debt, vice, backed, difference: debt - vice - backed, discardedByWadRounding };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = reconcile(checkpoint());
  for (const [key, rad] of Object.entries(result)) console.log(key, rad.toString(), "rad");
  if (result.difference !== 0n) process.exitCode = 1;
}
