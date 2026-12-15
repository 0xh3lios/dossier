# One unit changes the funding decision

[Documentation](../README.md) · [Prove a rule](../how-to/prove.md) · [Evidence records](../reference/evidence.md)

A pool owes two units. A contributor offers one. By the end of this exercise you’ll know whether that offer can make the claim payable and which part of your answer survives a change in the pool’s reservation.

Use the [bundled pool](../../examples/pool/README.md) with a coding agent and Node.js. The inputs are illustrative. You can read the saved Lean proof and Spock results offline. The expandable steps replay the exercise in one shell from the plugin directory.

## 1. Recover the spendable amount

> Work in a new temporary copy of the pool example. Read the claim payment behavior. Reproduce the calculation and compare its starting balances with the JavaScript pool’s own balances. How much can we pay immediately?

<details>
<summary>Copy the project and compare the two starting points</summary>

```sh
workspace=$(mktemp -d "${TMPDIR:-/tmp}/pool-review.XXXXXXXX")
cp -R examples/pool/. "$workspace/"
bin/dossier --root "$workspace" catalog pool/claims/payment --text
node "$workspace/calculate.mjs" | cmp - "$workspace/balance.json"
node "$workspace/exercise.mjs" --start | cmp - "$workspace/start.jsonl"
cat "$workspace/start.jsonl"
```

</details>

Both comparisons should be silent. The [raw amounts](../../examples/pool/observation.json) are 10²⁷ + 1 locked and 10²⁷ reserved for someone else. Converting each to a JavaScript `Number` would erase the difference. The [calculator](../../examples/pool/calculate.mjs) subtracts them as integers first.

The pool has **one releasable unit, zero free and two due**. It can pay nothing immediately. Releasing the one unit would let it pay half.

## 2. Follow the rule to the theorem

> Open Dossier Explorer on our copy. Under Withdrawal pool, follow Claim payment to the behavior. In Supporting evidence, open “Payment and remaining capacity account for every unit.” Show me what Lean checked and follow Used by back to the funding decision.

<details>
<summary>Read the declaration and its consumers directly</summary>

```sh
bin/dossier --root "$workspace" evidence evidence/pool/capacity --text
bin/dossier --root "$workspace" related evidence/pool/capacity --text
```

</details>

Under **Lean declaration**, compare the type of [`Pool.capacity`](../../examples/pool/lean/Pool.lean#L53-L60) with the actions in that file. The theorem covers every finite list of those calls. At any point, what’s already paid plus what can still be paid equals the smaller of the original debt and all resources supplied so far.

Try splitting the payment into installments. Without the contribution, the total available stays at one. No ordering of releases and payments can clear two units. With the contribution, the arithmetic shortfall disappears. We still need a sequence that works.

## 3. Reproduce a paying sequence

> Compare both checks in `investigations/funding`. Find a path to full payment and replay it against the JavaScript implementation. Show me what happens on a refused call.

<details>
<summary>Verify the comparison and rerun the implementation exercise</summary>

```sh
bin/dossier --root "$workspace" verify investigations/funding --text || test "$?" -eq 1
node -p 'require(process.argv[1]).result.report.distinct' \
  "$workspace/dossiers/pool/results/claims/payment/short.json"
node -p 'require(process.argv[1]).result.report.witnesses[0].trace' \
  "$workspace/dossiers/investigations/funding/results/funded.json"
node "$workspace/exercise.mjs" | cmp - "$workspace/exercise.json"
cat "$workspace/exercise.json"
```

</details>

Both [Spock models](../../examples/pool/dossiers/pool/pool.spock) ask whether some sequence can pay the claim in full. The combined verification exits 1 because the first proposition is refuted.

| Check | Result | Decisive evidence |
| --- | --- | --- |
| `pool/claims/payment/short` | `violated` | None of the three reachable states has zero due. |
| `investigations/funding/funded` | `holds` | Among eight states, [a witness](../../examples/pool/dossiers/investigations/funding/results/funded.json) reaches zero due through `release(1) → contribute(1) → pay(2)`. |

In the [JavaScript exercise](../../examples/pool/exercise.json), paying two immediately after release returns `false` and preserves every balance. Spock can omit refused calls for this question because they leave those balances unchanged. A question about the return value would need that distinction. The JavaScript pool reproduces the funded witness. A caller can still do nothing.

## 4. Increase the reservation by one

> In our temporary copy only, add one raw unit to `reserved` in `observation.json`. Keep the saved inputs to Spock and all receipts unchanged. Recalculate the balances and try the old witness on a fresh pool. Inspect the impact on the decision.

<details>
<summary>Change one input and exercise the old sequence</summary>

```sh
(
  cd "$workspace" || exit 1
  node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from "node:fs"
import { Pool } from "./pool.mjs"

const raw = JSON.parse(readFileSync("observation.json", "utf8"))
raw.reserved = String(BigInt(raw.reserved) + 1n)
writeFileSync("observation.json", JSON.stringify(raw, null, 2) + "\n")
const units = Object.entries(raw).map(([key, n]) => [key, BigInt(n)])
const pool = new Pool(Object.fromEntries(units))
console.log(pool.release(1n), pool.contribute(1n), pool.pay(2n), pool.balances())
JS
  node calculate.mjs
)
bin/dossier --root "$workspace" impact investigations/funding --text
bin/dossier --root "$workspace" verify investigations/funding --text || test "$?" -eq 2
```

</details>

Expect `false, true, false`. Release fails, the contribution succeeds and the payment fails. One free unit remains against two due.

The ledger rules still satisfy the theorem’s assumptions. With zero releasable units, the same theorem now rules out full payment even with the offer. The saved Spock results remain current for their original bindings. The calculation and execution records are stale, the finding is withdrawn and verification exits 2.

A fee taken from the pool would raise a different problem. It would reduce assets without paying this debt, a step the theorem does not cover. That change would require a new argument.

Close Explorer and discard the temporary copy.
