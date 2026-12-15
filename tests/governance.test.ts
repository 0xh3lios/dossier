import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { execute, grounded, load, select } from "../src/workspace.ts";

test("a plotted relay plan and its remote execution have distinct clocks and authority", t => {
  const root = mkdtempSync(join(tmpdir(), "dossier-governance-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(new URL("./fixtures/governance/dossiers/", import.meta.url), join(root, "dossiers"), { recursive: true });
  const ws = load(root);
  execute(ws, select(ws, "governance/relay/dispatch"));
  const [check] = select(load(root));
  assert.equal(check.freshness, "current");
  assert.equal(check.result?.status, "holds", check.result?.detail);
  assert.equal(check.applicability.status, "model-only");
  assert.equal(grounded(check), false);

  type Step = { action: string | null; state: Record<string, string | boolean> };
  const paths = check.result!.report.witnesses as { name: string; trace: Step[] }[];
  const path = (name: string) => {
    const witness = paths.find(p => p.name === "Route::" + name);
    assert.ok(witness, name);
    return witness.trace;
  };
  for (const name of ["early", "revoked_before_send"]) {
    const last = path(name).at(-1)!.state;
    assert.deepEqual([last.planned, last.refused, last.sent], [true, true, false]);
    assert.deepEqual([last.etaReached, last.ward], name === "early" ? [false, true] : [true, false]);
  }

  const waiting = path("outstanding");
  const failed = path("target_failed");
  const landed = path("revoked_after_send");
  assert.deepEqual(landed.map(step => step.action), [
    null, "Route::reach_eta", "Route::execute", "Route::deny", "Route::relay", "Route::observe",
  ]);
  for (const trace of [waiting, failed, landed]) {
    const send = trace.find(step => step.action === "Route::execute")!;
    assert.deepEqual([send.state.sent, send.state.planned, send.state.landing], [true, false, "Waiting"]);
    const end = trace.at(-1)!.state;
    assert.deepEqual([end.sent, end.planned, end.observed], [true, false, true]);
  }
  assert.deepEqual([waiting, failed, landed].map(trace => trace.at(-1)!.state.landing),
    ["Waiting", "Reverted", "Succeeded"]);
});
