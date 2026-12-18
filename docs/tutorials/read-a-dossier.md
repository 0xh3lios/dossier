# A refused withdrawal

A pool owes a holder two units. When the holder asks for both, the pool refuses. Before trying a smaller withdrawal, the holder needs to know whether the pool still owes the full amount and how much it can pay.

In the [withdrawal pool](../../examples/pool/README.md) one unit is locked away for this debt. **Releasing** the unit makes it available to spend. Only **payment** reduces the debt. The balances are illustrative, and the saved evidence is enough to follow the example. Leave the project unchanged.

## 1. Find the behavior

Ask an agent with Dossier installed in Codex or Claude Code to open the example.

> Use Dossier Explore to open the entire bundled pool workspace. Find the refused request for two units. Show me what was available and what the pool owed immediately before and after the request. Use saved evidence only.

Alternatively, run the following command from the plugin directory with [Node.js](../reference/cli.md#runtime) and open the printed URL.

```sh
bin/dossier --root examples/pool explore --port 0
```

Under **Withdrawal pool**, open **Claim payment** and select **Payment spends only free units and reduces the outstanding claim**. This is a **behavior**. It describes the rules for moving money through the pool.

Below it are four **propositions**, statements you can examine separately. Begin with the refusal. You can establish what happened to the debt before deciding whether the pool can ever settle it.

## 2. Follow the refusal to the code

Find *The pool refuses a request for two when only one unit is free.* Follow **Execution test** beneath it. In **Code & verification**, expand **Method and recorded output** and select **Recorded output**. The [recorded calls](../../examples/pool/exercise.json) include both the return value and the balances after each call. The table shows the start and the first three calls on the `short` path.

| Point in the execution | Return | Locked | Free | Due |
| --- | --- | ---: | ---: | ---: |
| Start | — | 1 | 0 | 2 |
| Release one | true | 0 | 1 | 2 |
| Pay two | false | 0 | 1 | 2 |
| Pay one | true | 0 | 0 | 1 |

The failed request leaves one unit free and two due. The next payment uses that unit and leaves one due. The holder can therefore retry for one in this execution.

Find the guard in [the payment function](../../examples/pool/pool.mjs). It returns `false` before writing either balance when the request exceeds available funds. The recorded call shows one refusal. A statement about every refusal would also need to account for the other ways the function can return.

## 3. Check whether a different order could pay in full

The recorded calls leave a debt. Could the pool have cleared it by arranging the calls differently?

Return to **Behavior** and select *A sequence of releases and payments can settle the two-unit claim in full.* No new funds arrive. Follow **Spock model** to **Models & proofs**. Find **Payments from existing funds**.

The [model](../../examples/pool/dossiers/pool/spock/pool.spock) lets the pool release, pay or wait. A payment is available only when the pool has enough free units. In the recorded execution, a request for two returns `false`. The model omits that attempt because it leaves all the balances unchanged. Waiting has the same effect on these balances.

Predict the balances the model can reach. With one unit to release and no new funds, only three combinations are possible.

| Reachable balance | Locked | Free | Due | What can change the balances next |
| --- | ---: | ---: | ---: | --- |
| Before release | 1 | 0 | 2 | Release one |
| After release | 0 | 1 | 2 | Pay one |
| After payment | 0 | 0 | 1 | Nothing |

This table reconstructs the possibilities from the rules. Waiting at any row keeps the pool there. **No row has zero due.**

Under **Full payment is reachable with existing funds**, open **Search result and run details** for the `short` check. Spock reports **violated** because the proposition said full payment was possible. The [saved report](../../examples/pool/dossiers/pool/results/claims/payment/short.json) counts three distinct states. Its trace contains just the starting state, the point from which the search found no way to settle. The conclusion depends on exploring every permitted choice. A single unpaid sequence could never rule out a better one.

If a failed attempt consumed a fee or used the last chance to retry, leaving it out could change the answer. For a question about the return value, use the recorded call in step 2.

## 4. Change the funding assumption

In **Operations**, trace the starting balance to the [illustrative input](../../examples/pool/observation.json). Other commitments leave just one locked unit for this withdrawal. Releasing it changes where the pool holds the unit. A contribution increases the total.

Open **Investigations** and select **Full payment with one additional unit**. In **Compare**, read the same claim above both columns. The first permits only existing assets. The second allows one contribution of one unit.

The [second execution](../../examples/pool/exercise.json) starts over, releases one, accepts one more and pays two. The additional action makes full payment possible. Whether a contributor will supply that unit remains open.

## 5. Report the answer

> The refusal left two units due and one free. A request for one succeeded. With these starting amounts, no order of releases and payments can clear the debt. If someone contributes one more unit, the pool can pay in full.

The execution establishes the retry, the search rules out a better order with existing funds, and the comparison identifies what must change. None of these records establishes a live balance.

[Read the four propositions together](../explanation/reading.md) to see why the successful payment leaves the earlier refutation intact. To examine a larger reservation, continue with [one unit changes the funding decision](capacity.md).
