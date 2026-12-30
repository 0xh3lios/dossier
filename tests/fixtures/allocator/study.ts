import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

type Snapshot = { asOf: string, values: Record<string, unknown> }
export function readCheckpoint(): Snapshot {
  return JSON.parse(readFileSync(new URL("./reads.json", import.meta.url), "utf8"))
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { rad, wad, shortfall } = project(readCheckpoint())
  assert.equal(shortfall, wad)
  console.log("Debt (rad)", String(rad), "Full wipe (wad)", String(wad), "Shortfall (wad)", String(shortfall))
}
