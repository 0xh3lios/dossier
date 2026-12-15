# Full payment with one additional unit

The pool owes two units. A fixed reservation leaves only one locked unit for this claim. Releasing it makes partial payment possible. A contribution of one more unit permits full payment. The [funding comparison](dossiers/investigations/funding/investigation.json) includes a path that succeeds. Nobody is required to take it.

| Evidence | What it establishes |
| --- | --- |
| [Calculation](calculate.mjs) | Subtracting the two raw decimal counts with BigInt leaves one unit. Converting both counts to JavaScript numbers first would lose the difference. |
| [Lean theorem](lean/Pool.lean) | Any finite sequence preserving the stated accounting leaves debt outstanding while total resources fall short. |
| [Spock search](dossiers/pool/pool.spock) | The claim cannot be paid in full in the three states with existing funds. Allowing a single contribution adds a path through release, contribution and payment. |
| [JavaScript exercise](exercise.mjs) | Seven calls on two instances of the [implementation](pool.mjs) reproduce a partial payment, two refusals and the funded path. |

The balances are illustrative. Lean counts payments and contributions across calls. Spock tracks whether the one permitted contribution has arrived. The [dossier](dossiers/pool/dossier.json) explains the link. A debit or fee changes the ledger rule and requires a fresh argument.

## Inspect and reproduce

Run these commands from the plugin root. The last command exits 1 because the unfunded possibility is refuted.

```sh
node examples/pool/calculate.mjs | cmp - examples/pool/balance.json
node examples/pool/exercise.mjs | cmp - examples/pool/exercise.json
node examples/pool/exercise.mjs --start | cmp - examples/pool/start.jsonl
bin/dossier --root examples/pool evidence evidence/pool/capacity --text
bin/dossier --root examples/pool verify investigations/funding --text
```

To rerun the theorem and the search, work on a disposable copy with [Lean 4.24.0](lean/lean-toolchain), Lake and Spock available. Use `prove evidence/pool/capacity` and `investigate funding` with that copy as the root. The saved evidence is readable without those tools.

## Model-based tests

The [test](drive/check.spock) imports the same release and payment operations as the investigation. The [driver](drive/driver.mjs) starts the JavaScript pool from the [recorded inputs](observation.json) and returns the three balances after each call. Inaction leaves the instance alone. The fourth field, `received`, stays false because the schedule excludes contributions.

Run this from the plugin root after installing the pinned dependencies. The command executes local JavaScript.

```sh
(cd examples/pool && ../../node_modules/.bin/spock test --local --root . --json drive/check.spock)
```

Spock tries eight seeds with up to four steps each. Its coverage report counts actions and fields. These runs sample a small domain. The [explicit cases](exercise.mjs) also exercise refusal and funding.

In a disposable copy, change `this.#due -= amount;` in `pool.mjs` to `this.#due -= amount - 1n;`. The payment now leaves one extra unit due. The test reports a divergence at `Pool::pay`. Repeat the same command with `--seed` and the reported `failed_seed` before the file name to inspect that sequence.
