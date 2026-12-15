import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Pool } from "./pool.mjs";

const raw = JSON.parse(readFileSync(new URL("observation.json", import.meta.url), "utf8"));
const open = () => new Pool(Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, BigInt(value)])));
const start = open().balances();
assert.deepEqual(start, { locked: 1n, free: 0n, due: 2n });
if (process.argv[2] === "--start") {
  console.log(JSON.stringify({ state: start }, (_, x) => typeof x === "bigint" ? Number(x) : x));
} else {
  const partial = open();
  const funded = open();
  const calls = [];
  function attempt(pool, method, amount, expected, locked, free, due) {
    const result = pool[method](amount);
    const state = pool.balances();
    assert.equal(result, expected);
    assert.deepEqual(state, { locked, free, due });
    calls.push({ path: pool === partial ? "short" : "funded", method, amount, result, state });
  }
  attempt(partial, "release", 1n, true, 0n, 1n, 2n);
  attempt(partial, "pay", 2n, false, 0n, 1n, 2n);
  attempt(partial, "pay", 1n, true, 0n, 0n, 1n);
  attempt(partial, "pay", 1n, false, 0n, 0n, 1n);
  attempt(funded, "release", 1n, true, 0n, 1n, 2n);
  attempt(funded, "contribute", 1n, true, 0n, 2n, 2n);
  attempt(funded, "pay", 2n, true, 0n, 0n, 0n);
  console.log(JSON.stringify({ start, calls }, (_, x) => typeof x === "bigint" ? String(x) : x, 2));
}
