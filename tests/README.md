# Testing the core

Install everything with `npm ci --ignore-scripts`. Run `npm test` for the
tests and `npm run build` for the TypeScript check. Tests run in sequence.
Use `node --test tests/search.test.ts` for a single file.

The pool covers the path from files to answers, receipts and signed reviews.
The three fixtures separate exact accounting, possible repayment and message
delivery. The authority tests cover missing data and removal of access. The harbour
is a made-up protocol whose answers were written by hand.
Prover report tests use synthetic native builds. They need no remote service.
`tests/lean.test.mjs` proves the example's theorem again. It is skipped if the Lean
version of the example is not installed.
