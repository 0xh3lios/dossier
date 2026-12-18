# Reconciling an operational balance

A ledger can balance even when a row is missing. If the omitted position contributes zero, every total stays the same. A reviewer needs two grounds for confidence in a balance reconstructed from many entries. The arithmetic must retain the relevant precision, and the inventory must account for the entries that should have been read.

## A one-unit difference

The [withdrawal pool](../tutorials/capacity.md) has 10²⁷ + 1 locked units and a reservation of 10²⁷. The spendable difference after release is one unit. Converting the two inputs to JavaScript `Number` before subtracting would lose that difference.

An agent can supply a smaller model with a Boolean recording whether the pool can pay in full. That may settle a [single payment guard](evidence.md#reduction-can-erase-the-deciding-case). After a one-unit debit, a fully funded account with no margin and one with a unit to spare have different options. The next operation determines how much precision the model must retain.

## The missing row

The [historical Vat ledger](../../tests/fixtures/vat/README.md) illustrates the inventory problem at Ethereum block 26,039,660. Vat records a total debt, an unbacked portion called `vice`, and balances for individual collateral types. Subtracting the unbacked portion leaves the amount the collateral rows must explain.

Each row supplies normalized debt (`Art`) and a stored multiplier (`rate`). The product is already in the ledger’s unit of account. The [calculation](../../tests/fixtures/vat/reconcile.ts) sums those products and subtracts them from the backed amount.

```text
debt − vice − Σ(Art × rate) = 0 rad
```

The normalized amount uses 18 decimal places (wad) and the rate uses 27 (ray). Their product uses 45 (rad). Truncating every product to whole wad before summing would lose 5,383,905,803,066,127,424,778,692,459 rad at this checkpoint.

Now remove a row whose product is zero. The residual remains zero. The [accounting test](../../tests/accounting.test.ts) still catches the omission because the calculation compares the rows against a separate list of expected keys. That list includes 78 initialized keys and four additional keys touched by a different write path.

The comparison can detect a missing read for a known key. An unindexed write could leave a key absent from both lists. The result depends on the completeness of the retained history and the accuracy of the historical responses.

## What the balance can answer

The calculation reconciles totals over those keys at one block. It leaves individual account ownership, authority to spend and future settlement open. The [settlement model](systems.md#credit-release-and-cancellation) studies the sequence of calls on a smaller illustrative ledger. It begins with its own balances.

For a deployment decision, [record the position inventory and exact inputs](../how-to/observe.md#reconcile-incomplete-readings), then [check what the initializer preserves](operational-state.md#what-reaches-the-model).
