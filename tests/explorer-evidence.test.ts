import assert from "node:assert/strict";
import { test } from "node:test";
import { hasBranchingPrefix, modelPaths, stateDelta, stepName } from "../explorer/evidence.ts";

test("a native trace file, observed lines and hidden model steps stay distinct", () => {
  const behavior = [
    { line: 1, action: null, args: [], state: { n: 0 } },
    { line: null, action: "State::add", args: [0, false, "A"], state: { n: 2 } },
  ];
  const report = { trace: "hidden.jsonl", behavior };
  const [path] = modelPaths({ report, status: "violated" });
  assert.equal(path.title, "Model counterexample");
  assert.equal(path.steps, behavior);
  assert.deepEqual(stepName(path.steps[0], 0), { action: "Initial state", line: "Line 1" });
  assert.deepEqual(stepName(path.steps[1], 1), { action: 'State::add(0, false, "A")', line: "Hidden step" });
  assert.deepEqual(stateDelta(path.steps, 1), { changes: ["n = 0 → 2"], same: [] });
  assert.equal(modelPaths({ report, status: "matches" })[0].title, "One matching model path");
  assert.equal(modelPaths({ report, status: "diverges" })[0].title, "Matching prefix");
  assert.equal(modelPaths({ report, status: "inconclusive" })[0].title, "Model path");
});

test("a native branching prefix and a linear counterexample can have the same length", () => {
  const trace = [{ state: { n: 2 } }, { action: "next", state: { n: 3 } }];
  const report = { trace_kind: "branching_prefix", trace, distinct: 4 };
  const failure = { report, status: "violated" as const };
  assert.equal(modelPaths(failure)[0].title, "Path to the state where the property fails");
  assert.equal(modelPaths({ status: "violated", report: { trace } })[0].title, "Model counterexample");
  assert.equal(modelPaths({ status: "violated", report: { trace: trace.slice(0, 1) } })[0].title, "Model counterexample");
  assert.equal(hasBranchingPrefix({ report, status: "inconclusive" }), false);
  for (const invalid of ["trace.jsonl", [], [null], [{}]]) {
    assert.equal(hasBranchingPrefix({ ...failure, report: { ...report, trace: invalid } }), false);
  }
});

test("the return edge belongs to its native path and keeps the original state numbers", () => {
  const trace = [{ state: { n: 1 } }, { action: "State::add", state: { n: 2 } }];
  const report = {
    trace, back_to: 0, back_step: { action: "State::reset" },
    witnesses: [
      { name: "State::possible", trace },
      { name: "State::waiting", trace, back_to: 1, back_step: { action: "State::wait" } },
    ],
  };
  const [violation, witness, waiting] = modelPaths({ report, status: "violated" });
  assert.equal(violation.loop, "State 1 → State::reset → State 0");
  assert.equal(witness.title, "Model witness · State::possible");
  assert.equal(witness.loop, undefined);
  assert.equal(waiting.loop, "State 1 → State::wait → State 1");
  assert.equal(modelPaths({ report: { trace, back_to: 2 }, status: "error" })[0].loop, undefined);
  assert.deepEqual(modelPaths({ report: { trace: [trace[0], null, trace[1]] }, status: "error" }), []);
});
