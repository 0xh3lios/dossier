# From observations to operational state

[Documentation](../README.md) · [Establish a starting state](../how-to/observe.md) · [Review a recorded block](../tutorials/operational-review.md)

A historical read of a queue shows enough cash for a pending claim. A later read shows the claim is eligible. It is tempting to give those two facts to a checker and ask whether the claim can be paid. Suppose another claimant consumed the cash between the two reads. The checker would be reasoning from a starting state the queue may never have occupied.

Operational work begins with a claim about coexistence. Which values were true together, which values follow from them, and which possibilities remain open?

## A measurement and its interpretation

The [oracle example](../../examples/osm/observations/README.md) preserves two views of Ethereum block 26,038,516. Reads of storage slots supply the contents of the quote buffers. Calls from a particular reader show what the contract returned through its public interface. The [decoder](../../examples/osm/observations/decode.mjs) checks agreement between the views.

| Evidence | Conclusion at that checkpoint | Remaining uncertainty |
| --- | --- | --- |
| Stored quote and validity bit | The current slot holds a valid sample. | Whether a given consumer has permission to read it. |
| Successful read with the recorded caller | That address could obtain the sample. | Whether the address actually used it or retained a previous value. |
| Recorded timing parameters | With those settings the time gate would open 409 seconds later. | Whether a block arrives at that instant, anyone submits an update or the source supplies a valid response. |
| [Matching trace](../../examples/osm/dossiers/osm/results/quotes/read/observed.json) | The selected model admits the supplied fields at the initial state. | Which earlier calls filled the buffers or which action follows. |

The trace contains [one line](../../examples/osm/observations/peek.jsonl). The report includes an initial state, an empty list of observed actions and a list of actions defined by the model. The presence of `stop` in that last list supplies no evidence of a stop transaction.

The storage and call views also share inputs. Both use the same permission reads. A decoder error in those fields could affect both views identically. A reviewer assessing their agreement needs to know where the two derivations are independent.

## Exact values and smaller models

A protocol can use numbers much larger than a model needs. The right reduction depends on which distinctions change the answer.

For the oracle, the raw current quote is `71499988600000000` in the source’s 18-decimal representation. The decoder divides by `100000000` and requires a zero remainder. Spock receives `714999886` in units of 10⁻¹⁰ USD per SKY. The transformation is reversible for this value. A future quote that fails the divisibility check forces a choice of new units or a new argument about rounding.

For a single full payment, a threshold can be enough. Three distinct facts still matter.

- The exact amount and balance determine whether the threshold was met.
- The payer’s authorization and the required allowances determine whether a transfer can be attempted through the modeled route.
- The rules for competing uses determine whether the threshold can still be met after another step.

An agent that binds only `funded = true` loses the margin above the threshold. Two funded accounts can behave differently after a one-unit fee. The [repayment study](decisions.md) avoids that particular ambiguity by allowing one whole contribution and one whole competing use. A question about partial fills would need a different model.

## The missing row

Even perfect arithmetic can conceal a missing input. The [Vat example](../../tests/fixtures/vat/README.md) reconciles a historical ledger by checking the following residual in the contract’s accounting units.

```text
debt − vice − Σ(Art × rate) = 0 rad
```

The [calculation](../../tests/fixtures/vat/reconcile.ts) uses integer products before any conversion. At the recorded block, truncating each product to wad first would discard 5,383,905,803,066,127,424,778,692,459 rad in aggregate.

The more subtle error leaves the residual at zero. Remove an entry whose contribution was zero and the equation still balances. The [test](../../tests/accounting.test.ts) removes such a row. A separate inventory of expected keys catches the omission. Agreement with the equation and coverage of the key set are different claims, each with its own evidence. The key inventory itself depends on the completeness of the retained indexing process.

## Unknown values define several possible starts

Suppose the available evidence records the amount owed and the timestamp, but omits whether an administrator paused payments. There are at least two cases to consider. A result obtained by setting `paused = false` answers a conditional question. If an author admits both settings in the model and a guarantee holds across both, the missing read may be immaterial to that guarantee. If the cases disagree, the next useful observation is the pause flag at the same checkpoint.

Dossier binds the selected input values. The author decides how to represent uncertainty in Spock. An omitted binding can leave a default constant in force. A missing field in a partial trace can leave several reconstructions compatible with the observations. Neither operation automatically explores every plausible real-world starting state.

## A historical answer can remain current

When the model, bound values and cited evidence are unchanged, Dossier can still report a current result and linked reviews months later. Those labels refer to the saved basis. A new decision about present conditions needs a new observation or an argument that the particular facts still hold.

The [operational review tutorial](../tutorials/operational-review.md) follows a measurement through a change. The [results reference](../reference/results.md#effects-of-input-changes) distinguishes changes that require a new run from those that require renewed judgment.
