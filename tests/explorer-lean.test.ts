import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { readCatalog } from "../src/query.ts";
import { reviewNames, reviewStatus, supportRows } from "../explorer/evidence.ts";
import { organize } from "../explorer/reader.ts";
import { comparisonChecks } from "../explorer/views.ts";

const pool = () => readCatalog(join(import.meta.dirname,"../examples/pool"));

test("the funding comparison distinguishes shared evidence from support for each alternative", () => {
  const catalog = pool();
  const book = organize(catalog);
  const study = catalog.investigations[0];
  const [short,funded] = comparisonChecks(study);
  const [shared] = supportRows(book,study.support);
  assert.equal(shared.declaration,"Pool.capacity");
  assert.equal(shared.status,"proved");
  assert.equal(shared.relation,"reviewed");
  assert.equal(book.resolve(shared.path!)?.kind,"evidence");
  assert(shared.assumptions?.length);
  const rows = supportRows(book,short.support);
  assert.deepEqual(rows.map(r=>r.status),["proved","calculated","executed"]);
  assert.deepEqual(supportRows(book,funded.support),rows.slice(1));
  assert.equal(reviewNames.reasoning,"Reasoning");
});

test("a proved theorem alone gives a design check no implementation review", () => {
  const catalog = pool();
  const check = catalog.investigations[0].references[0];
  delete check.snapshot;
  check.scope = "design";
  delete check.applicability.implementation;
  delete check.applicability.operation;
  check.applicability.reasoning = {status:"unassessed",changed:[]};
  assert.equal(reviewStatus(check,"reasoning"),"unassessed");
  assert.equal(reviewStatus(check,"implementation"),"No implementation review");
  assert.equal(reviewStatus(check,"operation"),undefined);
  check.applicability.reasoning.status = "linked";
  assert.equal(reviewStatus(check,"implementation"),"No implementation review");
  const [link] = check.support!;
  const fact = catalog.evidence!.find(f=>f.address === link.record)!;
  const book = organize(catalog);
  for (const status of ["proved","stale","failed"] as const) {
    fact.status = status;
    const [row] = supportRows(book,[{...link,relation:"assumed"}]);
    assert.equal(row.status,status);
    assert.equal(row.relation,"assumed");
  }
  const [missing] = supportRows(book,[{...link,record:"evidence/pool/missing"}]);
  assert.equal(missing.path,undefined);
  assert.equal(missing.status,"unavailable");
});
