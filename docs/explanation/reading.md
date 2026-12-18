# Behaviors and propositions

A pool refuses a withdrawal and still owes the full amount. A smaller request succeeds. Both calls follow the same payment rule, yet the successful retry tells us very little about whether the pool can clear the remaining debt.

A **behavior** describes how a mechanism works. Its **propositions** are the statements a reader can accept, dispute or revisit independently. Each one identifies the conditions that matter and explains what evidence bears on it. A proposition can remain open.

## One behavior, four propositions

The [withdrawal pool](../../examples/pool/dossiers/pool/dossier.json) tracks locked funds, free funds and the amount due. A release moves money from locked to free. A successful payment reduces both free funds and debt, while a refused payment leaves them intact. Only a contribution can bring in new money.

Consider the [first withdrawal](../tutorials/read-a-dossier.md) again. One behavior contains all four propositions because the same balances determine what happens across the calls.

| Proposition | Decisive evidence |
| --- | --- |
| Release makes one unit available against a claim of two. | After the reservation, one locked unit remains available for release. A recorded release credits the free balance. |
| The pool refuses a request for two when only one unit is free. | The call returns false. The balances before and after agree. |
| A sequence of releases and payments can settle the two-unit claim in full. | With no incoming funds, the complete model search refutes the claim. The accounting bound explains why. |
| A contribution of one unit after release permits full payment. | A second execution reaches zero due. The contributor’s participation remains a premise. |

The third proposition is **refuted**. It stays in the dossier with the wording the author tested. With a contribution, the fourth proposition holds for the recorded sequence. Both results can stand because the funding condition changed.

## The unit of evidence

One execution can bear on several claims. The release and the refusal above come from the same run, at different calls. A reviewer can question the balance calculation without disputing the return value of the refusal.

One proposition can also require several pieces of evidence. To justify a payment from a historical checkpoint, a reader might need the deployment identity, a balance after reservations, a rule about permission and a sequence in which the available funds survive until payment. A rule about who may call the function answers only one part.

A **check** tells Spock which model and properties to evaluate. The pool has four propositions and one standing check. The first two propositions use recorded calls. The third uses both the search and a mathematical argument. The fourth has a concrete execution, and an [investigation](../../examples/pool/dossiers/investigations/funding/investigation.json) explores the additional action.

The [scope of each result](evidence.md) determines how far a reader can take it. A verified rule can cover many calls to a particular implementation. A theorem can cover arbitrary amounts in its mathematical definitions. The author still has to show how those results apply to the proposition.

## The reading order depends on the job

For a failed call, start with the proposition and [follow its evidence](../how-to/explore.md). To try a different order, look for the [operations that share state](reuse.md). To decide whether a particular deployment can pay, establish [which balances and permissions held together](operational-state.md).

To stay with the pool, consider a payment of a trillion units with the same one-unit shortfall. [The limit of the original search](lean.md) explains why a proof becomes useful. To write your own account, see [Document a behavior](../how-to/author.md) and the [proposition reference](../reference/propositions.md).
