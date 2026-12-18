# Follow a claim through the evidence

Stopping a price feed can leave its last price valid. In the bundled oracle, an administrator (a *ward*) can either stop updates or clear the quotes. Follow the price a permitted reader would see after each call.

[Explorer controls](../reference/explorer.md) · [First reading](../tutorials/read-a-dossier.md) · [Command reference](../reference/cli.md)

> Use Explore on the bundled oracle. Tell me what happens to a valid price when a ward stops updates. Which part of the answer follows from the code, which part was observed and which call is hypothetical?

Open the saved workspace from the plugin directory with `bin/dossier explore --root examples/osm`. Follow the local address it prints. For your own repository, select the workspace root that contains `dossiers/`. The [outline](../reference/records.md#dossier-outline) can include dossiers located beside individual implementations. You can also open a specific owner by following a search hit.

## Locate the record

Choose **Oracle Security Module** in **Dossiers**. Under **Suspension, clearing and restart**, open **Stopping updates preserves both quotes**. The oracle keeps a current quote and a second quote for a future update. Each has a value and a validity flag. The ward’s permission to stop updates and the reader’s permission to inspect a quote are independent.

The propositions separate those permissions from what happens to the quotes. The tabs above the behavior cover the whole mechanism. For evidence about a single statement, follow a label beneath it.

| Starting point | What to inspect next |
| --- | --- |
| A claim a colleague quoted | Select its sentence. Read the conditions, exceptions, use of evidence and any unresolved gap. |
| A contract change | Open **Code & verification**. Compare the cited source and the execution tests with the precise Certora rule or invariant that matters. |
| A different sequence | Open **Models & proofs**. Inspect shared state, callable operations, environment and model restrictions before using a result. |
| A deployed instance | Open **Operations**. Match the identity, block, measured inputs, missing values and effective starting state. |

In a focused view, the numbered link returns to the sentence. **All propositions** widens the same view to the behavior. Return to the dossier to look for an uncited rule, a different model environment or another consumer of the same assumption.

## Inspect the oracle comparison

1. Under the proposition that a permitted reader sees the same quotes after a stop, follow **Certora rule**. In **Code & verification**, find `quotesAfterStop`. Compare the values and validity flags before and after the call. Check that later reads must succeed. The rule assumes an authorized caller and reader. [Inspect the complete verification](verification.md).
2. Return to **Behavior**. Under the challenged proposition about invalidation, follow **Spock model**. In **Models & proofs**, open **Counterexample and run details** for `Oracle::no_valid_quote`. Compare the initial state with `Oracle::stop`. The stopped flag changes. The current price stays valid.
3. Switch to **Operations** for that proposition. Read the starting state and modeled outcome. Expand **Exact values, mapping and effective start**. Match the permission, price and validity flag to the [recorded reads](../../examples/osm/observations/README.md). Read the replay’s matched fields. The checkpoint establishes the starting values. The model supplies the proposed intervention.
4. Under **Investigations**, open **Quote validity after stop() or void()**. Read the shared premise and branch differences. In **Compare**, inspect the starts, actions, stopping rules and properties. A pairwise comparison covers the two selected checks. The finding can rely on other checks as well.

| Alternative from the same checkpoint | Next `peek()` for the permitted reader | Property checked | Result |
| --- | --- | --- | --- |
| `stop()` | 0.0714999886 USD per SKY, valid | Stopping invalidates the current quote | [Violated](../../examples/osm/dossiers/osm/results/operations/stop/validity.json) |
| `void()` | Zero, invalid | Clearing invalidates the current quote | [Holds](../../examples/osm/dossiers/investigations/withdraw/results/clear.json) |

For the recorded starting price, `stop()` alone would leave a valid quote. Calling `void()` would withdraw it. The [local contract tests](../../examples/osm/dossiers/osm/evm/README.md) exercise both calls independently. The checkpoint establishes the starting point only. Neither action nor downstream price use was observed in this comparison.

A downstream market may reject the quote for its own reasons. To answer for that market, follow the actual consumer to its call site. Establish which getter it calls, which account calls it and how it handles a revert, a false validity flag and a valid but old price.

## Find a record and follow its links

Use `/` for search in Explorer. A proposition, rule, operation and native check each have a logical address. Save the address in the handoff. The local port can change between sessions.

```sh
bin/dossier --root examples/osm search "permitted reader" --kind proposition
bin/dossier --root examples/osm catalog osm/operations/stop/propositions/quotes --text
bin/dossier --root examples/osm related osm/verification/pause/rules/quotesAfterStop
bin/dossier --root examples/osm catalog --participant Reader
bin/dossier --root examples/osm related file:src/osm.sol --limit 5
```

**Connections** follows direct citations. `related` also finds links under a selected owner. A behavior without authored propositions can expose its existing check titles. Look for those under **Spock checks**. A behavior with an open assertion can still have other established claims.

## Follow an effect to the caller

In the oracle, the ward initiates the call and the oracle writes the flag. To trace an effect that requires **no call to the affected party**, switch to the [withdrawal pool](../../examples/pool/README.md). A holder has a claim on the pool. Start at the claim, follow the incoming accounting link and identify who updates the amount due.

```sh
bin/dossier --root examples/pool relationships pool/claim --direction in
bin/dossier --root examples/pool relationships pool/vault
bin/dossier --root examples/pool catalog pool/claims/payment/relationships/debit
```

The caller asks the vault to pay. The vault can refuse. On success it reduces the amount due and the free balance. The vault records the debt itself. There is no separate claim contract to call.

In Explorer, open **Claim payment**, select the behavior and follow either endpoint under **Relationships** to compare incoming and outgoing links. Search by the participant key with the **Relationships** filter for a direct route. Select the proposition to see its scope and recorded result.

## Find a model worth reusing

> In the withdrawal pool, locate the operation that pays the claim. Show which quantities it changes and whether it admits an attempted payment larger than the free balance. Can we use the same operation to answer what happens after a contribution?

Open the [pool](../../examples/pool/README.md) and choose **Models & proofs**. Expand the payment operation in **Executable model**. Read the condition, effect and refusal. Compare them with `Pool::pay`. Follow the environment back to the actual check. The model excludes an unaffordable payment. The execution test demonstrates the response to an attempted payment. You can reuse the operation after a contribution if you need the new balance. To study what a caller does after receiving `false`, model the refused attempt and the caller’s response.

```sh
bin/dossier --root examples/pool search "pay" --kind operation
bin/dossier --root examples/pool models pool/models/spock/components/pool/pay --structure --text
bin/dossier --root examples/pool related pool/models/spock/components/pool/pay
bin/dossier --root examples/pool models pool --text
```

A call in the [compiler inventory](../reference/models.md#compiler-inventory) identifies a definition the program can refer to. To recover a particular order, inspect the steps in a witness or counterexample. A search can rule out a possibility while returning [only the starting state](../tutorials/read-a-dossier.md#3-check-whether-a-different-order-could-pay-in-full). For a conclusion across all admitted executions, inspect the property, bounds and outcome. An operation may suit the new question even when the original verdict has a different scope.

## Follow a proof to a decision

> Open the bundled withdrawal pool. Find the reason we need a contribution even if we can split payments arbitrarily. Show me the statement that covers every installment size and which parts depend on the implementation.

In Explorer for `examples/pool`, search for `Pool.capacity` or open **Withdrawal pool → Evidence**. Compare the assumptions with the **Lean declaration**. Open `lean/Pool.lean` to see exactly what a call does. The **Used by** links lead back to the behavior, a check and the funding decision.

The [theorem](../explanation/lean.md) says what follows from the ledger’s rules. The check’s **Reasoning** review explains the mapping. **Implementation** and **Operation** describe the code and starting inputs. Inspect the qualifying assumptions before using a green result. A stale receipt describes an earlier proof. The [pool tutorial](../tutorials/capacity.md) shows what happens when only the reservation changes.

## Review changes

Return to the oracle workspace. Use **Changes** for stale inputs and withdrawn findings. A current refutation can be the evidence you need. Switch to the recent feed for saved work and changes detected during this reading session.

```sh
bin/dossier --root examples/osm impact osm/operations/stop/propositions/validity
bin/dossier --root examples/osm verify investigations/withdraw --text
```

The second command exits 1 because Spock refuted the stopping claim. Check freshness and applicability separately. If a change has withdrawn the finding, follow [Review](review.md) before using it. End with a sentence that names the action, who can perform it, its effect, the evidence and the condition most likely to change the answer.
