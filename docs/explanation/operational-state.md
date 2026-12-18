# From observations to operational state

At one block a queue held enough money to pay a withdrawal. At the next block the withdrawal became eligible. Another beneficiary could have spent the money in between. Both measurements could be accurate even if there was never a moment when the queue could pay that withdrawal.

An operational conclusion depends on **which facts held together**. To reconstruct a starting state, identify the deployment and time, recover the values that decide the question and establish how the model uses them.

## A measurement and its interpretation

Consider an oracle operator who wants to withdraw a price from use. The operator proposes to stop updates. To determine what a consumer would see immediately afterward, first establish what was stored and what that consumer could read before the intervention.

The [Oracle Security Module](../../examples/osm/README.md) holds a current quote and stages another for a later update. At [Ethereum block 26,038,516](../../examples/osm/observations/checkpoint.json), both quotes were valid and updates were running. The team read the storage slots and called the getters from a particular address. The [decoder](../../examples/osm/observations/decode.mjs) compares these two views of the same block.

| Evidence | Conclusion at that checkpoint | Remaining uncertainty |
| --- | --- | --- |
| Stored quote and validity bit | The current slot held a valid sample. | Which consumers had permission to read it. |
| Successful read with the recorded caller | That address could obtain the sample. | Whether the consumer used it or kept an earlier value. |
| Recorded timing parameters | The next update would become eligible 409 seconds later if the settings held. | Whether a block, caller and valid response would coincide at that time. |

A successful read supplies evidence about one address. The operator’s authority to stop updates comes from a different permission. The storage and call comparisons also use some of the same inputs. If the decoder misidentifies the permitted reader, agreement between the two views may fail to expose that mistake.

## Exact values and smaller models

The contract represents the current price as `71499988600000000` at 18 decimals. The decoder divides by `100000000`, checks for a zero remainder and supplies `714999886` to the model. Each model unit represents 10⁻¹⁰ USD per SKY. Both representations give the same price, 0.0714999886 USD per SKY.

Another observation might have a nonzero remainder. For a question about the exact price, the author would need finer units or another representation. For a question about validity alone, an argument that the omitted digits cannot change the answer might suffice. [Reconciling an operational balance](reconciliation.md) applies the same reasoning to a ledger where dropping a single row can leave the totals unchanged.

## What reaches the model

A **binding** assigns a measured value to a model input. The **initializer** builds a starting state from those inputs. A model can accept the measured price and then [replace it with a sample](reuse.md#what-an-initializer-decides). Inspect both steps before interpreting the result.

The oracle’s [one-line trace](../../examples/osm/observations/peek.jsonl) records the fields available at the start. A [matching replay](../../examples/osm/dossiers/osm/results/quotes/read/observed.json) means at least one modeled state fits them. The report also lists operations that the model defines. Finding `stop` in that list tells us nothing about whether anyone called it.

Starting at the recorded state, [the comparison](../how-to/explore.md#inspect-the-oracle-comparison) gives the same permitted reader a valid current quote after a hypothetical stop and an invalid one after clearing. The historical evidence ends before either action.

## Unknown values define several possible starts

Imagine the same observation without the address’s read permission. The stored quote could still be valid in both of two cases. In one case the caller can read it. In the other the call reverts. The next useful measurement is that address’s permission at the selected block.

An omitted field in a trace can admit several reconstructions. A missing binding can leave a default in place. To cover the possibilities, the author must admit the relevant starting states and check them. If the conclusions differ, keep each conditional until a measurement or a justified bound settles the choice.

## A historical answer can remain current

Dossier can report a current result months after the block it describes. That status tells us the recorded inputs still match. A decision about the installation today needs a new observation or evidence that the relevant conditions have held since then.

[Reconstruct the oracle state](../tutorials/operational-review.md) to see which conclusions survive a corrected measurement. For your own deployment, [establish the starting conditions](../how-to/observe.md) and identify what would require a [new run or review](../reference/results.md#effects-of-input-changes).
