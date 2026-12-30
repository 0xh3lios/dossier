# When Does the Arithmetic Settle the Claim?

Calculate exact values for a particular input. Use a Lean theorem for a statement about a whole range or every allowed sequence. In either case, show where the numbers enter the code and in what order they change.

## Worked Example · Can Rearranging Payments Cover a Shortfall?

In `examples/pool`, the gross locked balance is `10^27 + 1` raw units. The reservation is `10^27`. Nothing is free and the pool owes two. Subtract the decimal integers in `observation.json` exactly, as `calculate.mjs` does. The difference is **one**. Converting both to ordinary JavaScript numbers first loses it.

The [calculation](../docs/reference/read.md) gives the starting point. To cover every finite order, keep two accounts in the ledger.

| Quantity at any step | Equal to |
| --- | --- |
| Locked after reservation + free + paid so far | Starting available funds + contributions so far |
| Still due + paid so far | Starting debt |

Release moves money from locked to free. Payment reduces free and due equally. Refusal changes neither balance. A contribution adds to free. Check both equalities at the start and after each allowed step.

Without contributions, paid so far is at most one. The second equality leaves at least one due. With one added unit, full payment becomes affordable. To see that it can happen, the test releases one, accepts one and pays two. Nothing in either equality forces the contributor to act.

Read `Pool.capacity` in `lean/Pool.lean`. Match the module, full declaration type, quantified calls and permitted axioms to the [proof receipt](../docs/reference/records.md#receipts). A successful build alone could have checked another theorem. Compare the ledger's definitions to `pool.mjs` and the balances in `exercise.json`. A fee or competing debit would require a new argument for applying the theorem.

## Check the Translation

- Write down the asset, raw scale, sign, width, casts, product and division in execution order. Check bounds **before** each intermediate operation. Subtraction on Lean natural numbers stops at zero. Checked unsigned subtraction can revert instead. Prove the range or represent refusal explicitly.
- Hold the total and elapsed time fixed. Compare one conversion with two smaller ones. Round at each actual division. Test equality and one raw unit on either side. Account for who receives the remainder even when totals agree.
- Try two states with the same description but different margins. One added unit clears a deficit of one and leaves a deficit of two partly unpaid. A model that stores only “short” cannot answer both cases.
- If a bounded search needs a table, key it by the prior state, action, elapsed time and all deciding inputs. Include refusals and intermediate states. Reject missing and duplicate keys. Compare each row independently against code or exact arithmetic. Alter one raw unit to check the comparison.

## Mistakes the Sky Review Caught

- A release of three raw units at a quarter fee became “three SKY”. The test passed the integer 3. Rounding left no whole raw unit for the fee. Three full tokens would pay a fee.
- An example treated a 90% minimum on five as four at every scale. Computing the threshold again at token scale showed the missing half token.
- A reviewer turned 1.96 Dai into 1,959. Two readers corrected the amount. Comparing their corrections with the written finding showed that the wrong number was still there.
