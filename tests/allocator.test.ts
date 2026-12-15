import assert from "node:assert/strict";
import { test } from "node:test";
import { project, readCheckpoint, study } from "./fixtures/allocator/study.ts";

test("BLOOM full wipe needs exact funding and separate authorization and allowances", () => {
  const record = readCheckpoint();
  assert.equal(record.block?.number, 26037945);
  const { wad, rad, shortfall, projected } = project(record);
  assert.equal(wad, 1662286988113497000000000000n);
  assert.equal(rad, wad * (10n ** 27n));
  assert.equal(shortfall, wad);
  assert.deepEqual(projected, { funded: false, access: true, allowances: true, other: true });

  const vary = (changes: typeof record.values) => project({ ...record, values: { ...record.values, ...changes } });
  assert.equal(vary({ bufferWad: String(wad - 1n) }).shortfall, 1n);
  const funded = { bufferWad: String(wad) };
  assert.equal(vary(funded).projected.funded, true);
  assert.equal(vary({ ...funded, callerWard: false }).projected.access, false);
  assert.equal(vary({ ...funded, bufferToVault: String(wad - 1n) }).projected.allowances, false);
  assert.equal(vary({ ...funded, vaultToJoin: "0" }).projected.allowances, false);
  assert.equal(vary({ ...funded, bufferToSpender: "0" }).projected.other, false);
  assert.throws(() => vary({ base: "1" }), /changing rate/);
});

test("a conditional payment path, a preserved option and progress are different answers", () => {
  const { checks } = study();
  assert.deepEqual(checks.map(c => [c.id, c.result?.status, c.result?.report.distinct]), [
    ["alone", "violated", 2],
    ["possible", "holds", 5],
    ["shared", "violated", 5],
    ["reserved", "holds", 4],
    ["progress", "violated", 4],
  ]);
  type Step = { action: string | null };
  const [, possible, shared, , progress] = checks.map(c => c.result!.report);
  const [path] = possible.witnesses as { trace: Step[] }[];
  assert.deepEqual(path.trace.map(s => s.action), [null, "Buffer::request", "Buffer::contribute", "Buffer::wipe"]);
  assert.deepEqual((shared.trace as Step[]).map(s => s.action),
    [null, "Buffer::request", "Buffer::contribute", "Buffer::other_use"]);
  assert.equal(progress.back_to, 0);
  assert.deepEqual(progress.back_step, { action: "Buffer::decline", args: [] });
});
