# How Do We Show That a Sentence Is True?

| The question | Here |
| --- | --- |
| What is left after the reservation? | The calculation in `calculate.mjs` |
| What do these calls do in this order? | The test in `exercise.mjs` |
| Can any order pay the whole debt? | The searches in [searches.json](../pool/searches.json) |
| Can moving funds between balances ever add some? | The proof in `lean/Pool.lean` |

1. Run `dossier run <address> --save` from the example's folder. All of them take seconds, so run them without asking.
2. Lean is the only extra program. Its version stands in `lean/lean-toolchain`.
3. A path from a search counts after the same calls ran in the test.

**Worth copying.** The test reads both return values and all three balances after every call.

**What went wrong before.** The calculation first turned both inputs into small numbers and lost one unit. Subtract first, then convert.
