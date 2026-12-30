import test from "node:test"
import assert from "node:assert/strict"
import { load } from "../src/workspace.ts"
import { run } from "../src/receipts.ts"
import { read } from "../src/files.ts"
import { checkpoint,reconcile } from "./fixtures/vat/reconcile.ts"
import { project,readCheckpoint } from "./fixtures/allocator/study.ts"

test("Vat keeps exact amounts and distinguishes a failed invariant from a settlement path",() => {
  const ledger = checkpoint()
  assert.equal(reconcile(ledger).difference,0n)
  ledger.ilks.pop()
  assert.throws(() => reconcile(ledger),/Missing/)
  const w = load("tests/fixtures/vat")
  const attempt = (id:string) => run(w,"settlement/search/"+id).record
  assert.match(attempt("accounting").note,/never reached in 6 states/)
  assert.match(attempt("automatic").note,/harm was reached in 1 step\./)
  assert.match(attempt("option").note,/goal was reached/)
})
test("The recorded projection distinguishes existing cash from a possible contribution",() => {
  const w = load("tests/fixtures/allocator")
  const {projected,shortfall,wad} = project(readCheckpoint())
  assert.deepEqual(projected,JSON.parse(read(w.root,"projection.json")))
  assert.equal(shortfall,wad)
  assert.match(run(w,"allocator/search/alone").record.note,/never reached/)
  assert.match(run(w,"allocator/search/possible").record.note,/goal was reached/)
})
test("The source can finish with delivery pending",() => {
  const w = load("tests/fixtures/governance")
  assert.match(run(w,"governance/search/delivery").record.note,/goal was reached/)
})
