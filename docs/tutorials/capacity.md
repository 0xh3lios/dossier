# One unit changes the funding decision

A pool owes two units. One is available for release and a contributor offers the other. If the pool has overlooked even one unit reserved for someone else, the offer will fall short. Check how the pool calculated its balance before relying on the offer.

The [first withdrawal](read-a-dossier.md) shows why the pool needs another unit. Here you’ll reproduce the calculation, follow an argument that covers any number of installments and change the reservation in a temporary copy. The [bundled pool](../../examples/pool/README.md) uses illustrative balances. You can inspect its saved results offline with an agent and [Node.js](../reference/cli.md#runtime). The expandable commands run in order in one shell from the plugin directory.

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

The two comparisons print nothing when the calculated balances agree with the saved files. The [raw amounts](../../examples/pool/observation.json) are 10²⁷ + 1 locked and 10²⁷ reserved for someone else. Converting each to a JavaScript `Number` would erase the difference. The [calculator](../../examples/pool/calculate.mjs) subtracts them as integers first.

The pool has **one releasable unit, zero free and two due**. It can pay nothing immediately. Once it releases that unit, it can pay half.

## 2. Follow the rule to the theorem

The original search had only three reachable balances. Splitting a large payment into smaller installments could produce millions. A [mathematical argument](../explanation/lean.md) can cover all of them at once.

> Open Dossier Explorer on our copy. Under Withdrawal pool, follow Claim payment to the behavior. Under the proposition about settling the claim without new funds, follow Lean theorem. Show me what Lean checked in “Payment and remaining capacity account for every unit.” Open Proof record and follow Used by back to the funding decision.

<details>
<summary>Read the declaration and its consumers directly</summary>

```sh
bin/dossier --root "$workspace" evidence evidence/pool/capacity --text
bin/dossier --root "$workspace" related evidence/pool/capacity --text
```

</details>

Every successful payment reduces the available money and the debt by the same amount. Releasing money changes how much the pool can spend immediately while leaving the total unchanged. Neither operation closes a shortfall.

Expand **Declaration, toolchain and axioms** and compare [the statement of `Pool.capacity`](../../examples/pool/lean/Pool.lean#L53-L60) with the definitions of the calls. Lean checks an accounting identity for every finite list of those calls. Payments so far plus the remaining payment capacity equal the smaller of the original debt and all resources supplied so far. Open **Proof record** to trace the theorem to the funding decision under **Used by**.

For this pool the most it can ever pay from its own funds is one unit. A contribution brings that limit to two. To show that the pool can actually reach the limit, we still need an order of calls that works.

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

The two [Spock models](../../examples/pool/dossiers/pool/spock/pool.spock) start with the same balances. Each asks whether full payment is possible. Only the second allows a contribution. Verification exits 1 because the first proposition is refuted.

| Check | Result | Decisive evidence |
| --- | --- | --- |
| `pool/claims/payment/short` | `violated` | From the initial state the search found no route to zero due. It counted [three reachable balances](read-a-dossier.md#3-check-whether-a-different-order-could-pay-in-full). Only the start appears in the trace. |
| `investigations/funding/funded` | `holds` | Among eight states, [a witness](../../examples/pool/dossiers/investigations/funding/results/funded.json) reaches zero due through `release(1) → contribute(1) → pay(2)`. |

In the [recorded JavaScript calls](../../examples/pool/exercise.json), a request for two immediately after release returns `false` and preserves every balance. Omitting that attempt from the model preserves the possible balances here. The actual return value is still a question for the code.

The second execution starts afresh and reproduces the successful path. This path is a **witness**. It shows how payment can happen. The contributor could still decline to act.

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

In Explorer, select **Refresh catalog** and open **Changes**. Follow the withdrawn funding finding and the proof that remains current. On the payment behavior, look under **Earlier interpretation** for the bound that depended on the original balance.

The ledger rules still satisfy the theorem’s assumptions. With zero releasable units, the same theorem now rules out full payment even with the offer. The saved Spock results remain current for their original bindings. The calculation and execution records are stale, the finding is withdrawn and verification exits 2.

A fee taken from the pool would raise a different problem. It would reduce assets without paying this debt, a step the theorem does not cover. That change would require a new argument.

Close Explorer and discard the temporary copy. You can now explain why the theorem survived and the funding decision changed. To see how a result can survive a change in the implementation, [edit the eligibility rule in a withdrawal queue](first-check.md). To see how to establish starting values at a deployment, [review an oracle at a recorded block](operational-review.md).
