# Lean proofs and the limits of a search

The [withdrawal pool](reading.md#one-behavior-four-propositions) owes two units and has one. Spock explores the orders of release and payment allowed by the [model](../../examples/pool/dossiers/pool/spock/pool.spock). None of the three reachable balances clears the debt.

Now scale the claim to a trillion units and keep the shortfall at one. The original search covered a different balance. Exploring every installment size would distinguish billions of payments that have the same effect on the shortfall.

## One argument covers every installment size

Lean lets you write an executable definition of a transition and prove a statement about every input it admits. In the [pool ledger](../../examples/pool/lean/Pool.lean), a release moves units from locked to free. A successful payment reduces free funds and debt equally. A contribution adds free funds. A refusal or an idle step preserves the balances.

The proof checks how each call affects the accounts. Induction carries that reasoning through any finite list of calls. The resulting theorem, `Pool.capacity`, says

```text
paid so far + min(locked + free, still due)
    = min(initial locked + initial free + contributions so far, initial claim)
```

If total resources supplied fall short of the initial claim, some debt remains. **No partition or ordering of payments can close that gap.** The capacity on the left includes funds that still need releasing. It gives no deadline for payment.

The proof takes the starting balance as given. To apply it we need to establish that balance separately. The [example calculator](../../examples/pool/calculate.mjs) subtracts a reservation of 10²⁷ from a gross balance of 10²⁷ + 1 using exact integers. That leaves one releasable unit. Evaluating the Lean definition on the resulting balances gives an exact answer for one sequence. The proof covers every sequence under the same rules.

[Change the reservation by one](../tutorials/capacity.md) to see when the same theorem gives a different funding answer. To work on your own rule, see [Prove a rule and review where it applies](../how-to/prove.md).

## A smaller model needs a reason

To rule out clearance without contributions, a Spock model could keep a single shortfall flag. To justify that [abstraction](reuse.md#a-reduction-that-earns-its-scope), establish the flag from the exact starting balances, show that every relevant transition preserves it and show that a short account still owes something. For a question about *which calls will succeed*, keep the distinction between locked and free funds.

Consider the pool again. Release one unit, receive another and pay two. The [funded search](../tutorials/capacity.md) exhibits this path. Now charge a one-unit fee immediately after receipt. The pool has one free and still owes two. The fee consumes assets without reducing the claim. That step has no counterpart in the proved ledger.

## Exact values for a finite search

A host project can run a Lean function to compute inputs for a Spock model. Suppose the amount of a fee depends on the previous rate, the previous update time and the time of the next call. Generating one value at the starting state loses the effect of a second call. Compute an entry for every reachable combination, including refused attempts. Check that every successor is covered. An absent entry leaves that path unresolved.

The host owns the generator and the Spock representation. Dossier records the inputs and output as a [calculation](../reference/evidence.md#calculations-and-executions). A theorem establishing that the table covers every admitted input would be a separate record. Dossier has no automatic translation between these languages.

## The connection to the implementation

The project supplies the Lean definitions and any translation from source code. Dossier [checks the named Lean theorem](../reference/evidence.md#lean-theorems) and records its type and axiom dependencies. Applying it to Spock or a contract takes a separate argument. Compare the units, guards, rounding, writes and rollback on refusal. The [pool exercise](../../examples/pool/exercise.json) supplies concrete examples. A proof covering every transition would need to establish that correspondence across the stated domain.

The theorem still holds for its original operations. To use it again, establish the balances after the debit and exclude further fees, or extend the ledger and prove a rule that accounts for them.
