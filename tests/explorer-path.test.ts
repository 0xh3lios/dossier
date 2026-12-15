import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { fieldHistory, pathFields, returnEdge } from "../explorer/PathFields.ts";
import { modelPaths, stateDelta } from "../explorer/evidence.ts";

test("the OSM matrix shows staging, elapsed time and promotion in separate columns", () => {
  const receipt = new URL("../examples/osm/dossiers/osm/results/updates/seed/first_two.json", import.meta.url);
  const [path] = modelPaths(JSON.parse(readFileSync(receipt, "utf8")).result);
  assert.equal(path.reconstructed, false);
  assert.equal(path.steps.length, 4);
  const series = (name: string) => fieldHistory(path.steps, 0, 3, name).map(x => [x.value, x.changed]);
  assert.deepEqual(series("current"), [["0",false], ["0",false], ["0",false], ["11",true]]);
  assert.deepEqual(series("next"), [["0",false], ["11",true], ["11",false], ["12",true]]);
  assert.deepEqual(series("currentValid"), [["false",false], ["false",false], ["false",false], ["true",true]]);
  assert.deepEqual(series("now"), [["3600",false], ["3600",false], ["7200",true], ["7200",false]]);
});

test("a field disappearing at a range boundary stays visible and distinct from explicit null", () => {
  const steps = Array.from({length: 5001}, (_, n) => ({state: n === 99 ? {name: null} : {n}}));
  assert.deepEqual(pathFields(steps, 100, 199), ["name", "n"]);
  assert.deepEqual(stateDelta(steps, 100, "Absent").changes, ["name = null → Absent", "n = Absent → 100"]);
  assert.deepEqual(pathFields(steps, 200, 299), ["n"]);
  assert.deepEqual(fieldHistory(steps, 99, 101, "name"), [
    {index:99, value:"null", changed:true},
    {index:100, value:"∅", changed:true},
    {index:101, value:"∅", changed:false},
  ]);
  assert.deepEqual(fieldHistory(steps, 5000, 5000, "n"), [{index:5000, value:"5000", changed:true}]);
});

test("the matrix draws only native loop edges and keeps hidden reconstructed steps", () => {
  const trace = [{state:{n:0}}, {state:{n:1}}, {state:{n:2}}];
  const behavior = [{line:1, state:{n:0}}, {line:null, state:{n:1}}];
  const report = {
    trace, back_to:0, behavior,
    witnesses: [{name:"self", trace, back_to:2}, {name:"outside", trace, back_to:3}],
  };
  const [loop, reconstructed, self, outside] = modelPaths({report,status:"violated"});
  const edges = (path: typeof loop) => path.steps.map((_, i) => returnEdge(i, path.steps.length - 1, path.backTo));
  assert.deepEqual(edges(loop), ["target","through","origin"]);
  assert.deepEqual(edges(self), [undefined,undefined,"self"]);
  assert.equal(self.loop, "State 2 → State 2");
  assert.equal(self.backStep, undefined);
  assert.deepEqual(edges(outside), [undefined,undefined,undefined]);
  assert.equal(reconstructed.reconstructed, true);
  assert.equal(reconstructed.steps[1].line, null);
});
