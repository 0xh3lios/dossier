import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { digest } from "../src/files.ts";
import { readCatalog } from "../src/query.ts";
import type { BehaviorView } from "../src/types.ts";
import { excerpt, executionUses, passedTests, recordedTests, sourceInventory, sourceText } from "../explorer/code.ts";
import { organize } from "../explorer/reader.ts";
import { areaSelection, localAreas, subjectLink } from "../explorer/reading.ts";

const b = (sources:string[]):BehaviorView => ({id:"example",address:"project/group/example",title:"Transfer",
  description:"Two entries change together.",checks:[],sources});

test("a source file keeps its own pin, merges overlapping citations and separates supporting records", () => {
  const record = "observations/review.json#L3-L6";
  const result = sourceInventory([
    b(["@a/src/Token.sol#L7-L21","@a/src/Token.sol#L4-L10","@a/src/Token.sol#L40",record]),
    b(["@b/src/Token.sol#L4-L10","@a/src/Token.sol","@a/src/Token.sol#L7-L21",record,"ledger.mjs"]),
  ],[]);
  assert.deepEqual(result.files,[
    {path:"@a/src/Token.sol",ranges:[{first:4,last:21},{first:40,last:40}]},
    {path:"@b/src/Token.sol",ranges:[{first:4,last:10}]},
    {path:"ledger.mjs",ranges:[]},
  ]);
  assert.deepEqual(result.records,[record]);
});

test("cited declaration navigation ignores comments, quoted text, calls and neighboring functions", () => {
  const rows = ["contract Token {","  /*", "    function omitted() external {}", "  */",
    '  string url = "https://example.org/ function cancelled()"; // function missing()',
    "  function transfer(address user) external { credit(user); }",
    "  function transfer", "    (bytes memory) external {}", "  receive() external payable {}",
    "  function elsewhere() external {}", "}"];
  const parsed = sourceText(rows,{path:"@x/Token.sol",ranges:[{first:3,last:9}]});
  assert.deepEqual(parsed.declarations,[{name:"transfer",line:6},{name:"transfer",line:7},{name:"receive",line:9}]);
  assert.deepEqual(parsed.tokens.map(line => line.map(token => token.text).join("")),rows);
  assert.equal(parsed.tokens[2][0].kind,"comment");
  assert.deepEqual(sourceText(["// example","export function pay() {}"],{path:"pool.mjs",ranges:[]}).declarations,
    [{name:"pay",line:2}]);
});

test("an excerpt never silently substitutes a different range for a missing citation", () => {
  const r = {first:8,last:15};
  assert.deepEqual(excerpt(19,r,8,false),r);
  assert.deepEqual(excerpt(19,r,8,true),{first:3,last:19});
  assert.equal(excerpt(14,r,8,false),undefined);
  assert.equal(excerpt(50,r,20,true),undefined);
  assert.equal(excerpt(50,{first:0,last:9},1,false),undefined);
  assert.equal(excerpt(50,{first:8,last:6},8,true),undefined);
});

test("execution names come only from structured output matching the saved file receipt",async () => {
  const output = JSON.stringify({passed:{"Transfer.t.sol":["testCredit()","testDebit()"],"Fee.t.sol":["testDebit()"]}}) + "\n";
  assert.deepEqual(await recordedTests(output,digest(output)),[
    {suite:"Transfer.t.sol",name:"testCredit()"},{suite:"Transfer.t.sol",name:"testDebit()"},{suite:"Fee.t.sol",name:"testDebit()"},
  ]);
  assert.equal(await recordedTests(output.replace("Credit","Fees"),digest(output)),undefined);
  assert.equal(await recordedTests(output.trim(),digest(output)),undefined);
  for (const value of ["", "true", "{}", "[]", '{"passed":2}', '{"passed":{"a":["foo",null]}}', '{"calls":["test"]}'])
    assert.deepEqual(passedTests(value),[]);
});

test("views follow the evidence of the selected proposition, without inheriting its neighbors' executions or proofs", () => {
  const cat = readCatalog(join(import.meta.dirname,"../examples/pool"));
  const page = organize(cat).resolve("#/dossiers/pool/claims/payment");
  assert(page?.kind === "behavior");
  const evidence = cat.evidence ?? [];
  const params = (proposition:string) => new URLSearchParams({view:"implementation",proposition});
  const ids = (p:string) => localAreas(page,params(p),evidence).map(([id])=>id);
  assert.deepEqual(ids("refusal"),["","implementation"]);
  assert.deepEqual(ids("full"),["","implementation","models","operations"]);
  assert.deepEqual(ids("release"),["","implementation","operations"]);
  const selection = areaSelection(page,params("full"),evidence);
  assert(selection.focused);
  assert.equal(selection.level,"behavior");
  assert.deepEqual(selection.facts.map(f=>f.kind),["theorem","calculation","execution"]);
  const indirect = executionUses(selection,"evidence/pool/exercise");
  assert.equal(indirect.linked.length,0);
  assert.equal(indirect.comparisons.length,1);
  assert.equal(indirect.comparisons[0].support.relation,"differential");
  const direct = executionUses(areaSelection(page,params("refusal"),evidence),"evidence/pool/exercise");
  assert.equal(direct.linked[0].use.location,"First run, calls 2 and 3");
  assert.equal(direct.comparisons.length,0);
  assert.deepEqual(selection.rows[0].sources,["pool.mjs"]);
  assert.equal(subjectLink(page,params("full"),evidence,"refusal"),page.path+"?view=implementation&proposition=refusal");
  assert.deepEqual(areaSelection(page,params("refusal"),evidence).facts.map(f=>f.kind),["execution"]);
  assert.equal(areaSelection(page,new URLSearchParams("view=implementation&scope=all"),evidence).level,"dossier");
});
