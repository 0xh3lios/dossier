import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { execute, load, select } from "../src/workspace.ts";
import { checkpoint, reconcile } from "./fixtures/vat/reconcile.ts";

test("the Vat checkpoint reconciles in rad and a one-rad difference remains visible", () => {
  const ledger = checkpoint();
  const result = reconcile(ledger);
  assert.equal(result.backed, 11305399976522722590702344538383905803066127424778692459n);
  assert.equal(result.difference, 0n);
  assert.equal(result.discardedByWadRounding, 5383905803066127424778692459n);
  const tiny = ledger.ilks.find(([name]) => name === "SAI")!;
  assert.equal(tiny[1], "1");
  tiny[2] = (BigInt(tiny[2]) + 1n).toString();
  assert.equal(reconcile(ledger).difference, -1n);
});

test("a zero contribution cannot hide an incomplete or duplicated Vat key set", () => {
  const ledger = checkpoint();
  const index = ledger.ilks.findIndex(([name]) => name === "AAVE-A");
  assert.equal(ledger.ilks[index][1], "0");
  ledger.ilks.splice(index, 1);
  assert.throws(() => reconcile(ledger), /Missing Vat getter/);
  ledger.ilks.push(ledger.ilks[1]);
  assert.throws(() => reconcile(ledger), /Duplicate/);
});

function system(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "dossier-settlement-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(fileURLToPath(new URL("./fixtures/vat/", import.meta.url)), root, { recursive: true });
  return root;
}

test("the combined Jug, Vat and Vow model separates fee credit, release and settlement", t => {
  const root = system(t);
  const ws = load(root);
  execute(ws, select(ws, "settlement"));
  const checked = load(root);
  const result = (id: string) => checked.views.get("settlement/fees/credit/" + id)!.result!;
  assert.equal(result("balance").status, "holds");
  assert.equal(result("balance").report.distinct, 6);
  assert.equal(result("automatic").status, "violated");
  type Step = { action: string | null; state: Record<string, number> };
  const counterexample = result("automatic").report.trace as Step[];
  assert.equal(counterexample[1].action, "Ledger::drip");
  assert.deepEqual(counterexample[1].state, { rate: 3, debt: 8, vice: 2, vow_dai: 2, vow_sin: 2, queued: 2 });
  assert.equal(result("path").status, "holds");
  const [witness] = result("path").report.witnesses as { trace: Step[] }[];
  const path = witness.trace.map(s => s.action);
  assert.deepEqual(path.slice(1, 3).sort(), ["Ledger::drip", "Ledger::flog"]);
  assert.equal(path[3], "Ledger::heal");
  assert.equal(witness.trace.at(-1)!.state.vow_sin, 0);
});

test("losing the Vow queue guard breaks the joint invariant even when the Vat balances", t => {
  const root = system(t);
  const spec = join(root, "dossiers/settlement/fees.spock");
  const code = readFileSync(spec, "utf8");
  writeFileSync(spec, code.replace("amount <= self.vow_sin - self.queued", "amount <= self.vow_sin"));
  const ws = load(root);
  const address = "settlement/fees/credit/balance";
  execute(ws, select(ws, address));
  const result = load(root).views.get(address)!.result!;
  assert.equal(result.status, "violated");
  const steps = result.report.trace as { state: Record<string, number> }[];
  const last = steps.at(-1)!.state;
  assert.equal(last.debt, last.vice + 2 * last.rate);
  assert.ok(last.vow_sin < last.queued);
});
