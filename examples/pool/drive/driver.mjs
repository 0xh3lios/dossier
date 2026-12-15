import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Pool } from "../pool.mjs";

const observed = JSON.parse(readFileSync(new URL("../observation.json", import.meta.url)));
const inputs = Object.fromEntries(Object.entries(observed).map(([key, value]) => [key, BigInt(value)]));
const calls = new Map([["pool::Pool::release", "release"], ["pool::Pool::pay", "pay"]]);
let pool;

function balances() {
  const state = {};
  for (const [key, amount] of Object.entries(pool.balances())) {
    if (!Number.isSafeInteger(Number(amount))) throw Error("Outside the test domain");
    state[key] = Number(amount);
  }
  // The selected schedule excludes contributions. This flag belongs to
  // the model. All three quantities come from the implementation.
  return { ...state, received: false };
}

function respond({ op, action, args }) {
  if (op === "reset") {
    pool = new Pool(inputs);
    return { state: balances() };
  }
  if (op !== "step") return { error: "Unexpected request " + op };
  if (action === "pool::Pool::ordinary" && args.length === 0) {
    // The self branch represents inaction. No implementation call occurs.
    return { outcome: "took", state: balances() };
  }
  const method = calls.get(action);
  if (!method || args.length !== 1 || !Number.isSafeInteger(args[0])) {
    return { error: "Unexpected action or arguments for " + action };
  }
  const ok = pool[method](BigInt(args[0]));
  return { outcome: ok ? "took" : "refused", state: balances() };
}

for await (const line of createInterface({ input: process.stdin })) {
  const request = JSON.parse(line);
  if (request.op === "quit") break;
  console.log(JSON.stringify(respond(request)));
}
