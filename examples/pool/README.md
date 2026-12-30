# What can the saver collect after a refusal?

The pool owes two units and can release one. Ask for both and the payment
fails. The saver can still take one. The other unit stays due until somebody
adds funds. The balances and the chain in this example are invented.

Start here. Run these commands from this directory with Dossier on your path.

```sh
dossier read pool/claims/payment
dossier run pool/calculation/balance
dossier run pool/run/exercise
dossier run pool/search/short
dossier run pool/search/funded
```

The [calculation](calculate.mjs) subtracts the reservation before converting
the result to a small number. Rounding the two inputs first loses one unit.
The [test](exercise.mjs) checks both return values and balances on the
[pool](pool.mjs). It covers seven calls across two sequences.

The [searches](dossiers/pool/searches.json) ask whether any order can
clear the debt. In the first model none of three states clears it. In the
second, release, contribution and payment suffice. That path describes
a possibility. Nobody has promised to contribute.

The [theorem](lean/Pool.lean) accounts for payments and contributions over
any finite list of ledger calls. Use `dossier run pool/proof/capacity` with
the [pinned Lean toolchain](lean/lean-toolchain) and Lake installed. Read
the type and check that each ledger step describes what the pool actually
does. The [argument](dossiers/pool/arguments.json) explains the remaining
shortfall. It awaits review.

## Who can freeze the operator?

Alex has an operator key and a freezer key. Alex can set the withdrawal
limit alone. Freezing takes Alex and Bea together. The council can queue
a change and let someone execute it after 48 hours. The proposed change
keeps both names and lets either person freeze alone.

```sh
dossier ask stop pool:operator --reading readings/today
dossier ask diff readings/today readings/one-key
dossier ask setup readings/today readings/one-key
```

Follow the [requirement](dossiers/requirements/two-keys.json) to its
[test](dossiers/requirements.mjs). It starts from deployed pools, so a
missing holder list cannot make a pool disappear. The [driver](ask.mjs)
replays the [plan](plan.json) on the [local model](controls.mjs) and
checks the resulting readings and transaction receipts. The model takes
callers as given and collects no signatures.

## How does the site look with and without written parts?

```sh
dossier build --defaults
dossier build
```

Open `dossiers/.build/site/index.html` after each. The first site follows
the [outline](dossiers/workspace.json) of the project. The second uses the
[written parts](dossiers/.build/content/outline.json). They are shared here
as an example, so this folder has a `.gitignore` of its own. In another
project Git ignores the whole folder. See
[build](../../docs/reference/build.md).
