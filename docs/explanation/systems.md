# State that survives a transaction

[Documentation](../README.md) · [The unit of documentation](knowledge.md) · [The scope of a result](evidence.md)

An operator sees a fee arrive in a settlement account and reports that the debt is clear. A governance team sees its proposal execute and reports that the remote parameter has changed. In both cases the first transaction can succeed exactly as designed while the conclusion is still false.

A system dossier earns its place when the answer depends on what remains true **between** actions. It needs a shared account of the state that survives, which actor can change it and how the reader will recognize completion.

## Credit, release and cancellation

The [settlement example](../../tests/fixtures/vat/dossiers/settlement/dossier.json) follows three contracts. Jug accrues fees, Vat records balances, and Vow manages obligations. The example deliberately uses small integers and a single mature batch. Its starting balances are invented. The [historical Vat calculation](operational-state.md#the-missing-row) answers a different question.

The [Spock model](../../tests/fixtures/vat/dossiers/settlement/fees.spock) makes a choice about each transaction boundary. Fee accrual and its internal accounting update happen together. Releasing a batch and canceling a debt require separate calls. One allowed order gives the following states.

| Last action | Vow credit | Vow obligation | Still queued | Amount eligible for cancellation |
| --- | ---: | ---: | ---: | ---: |
| Initial state | 0 | 2 | 2 | 0 |
| Accrue fees, `drip` | 2 | 2 | 2 | 0 |
| Release the batch, `flog` | 2 | 2 | 0 | 2 |
| Cancel one unit, `heal(1)` | 1 | 1 | 0 | 1 |
| Cancel the rest, `heal(1)` | 0 | 0 | 0 | 0 |

The final column is derived. In this model it is the smaller of the credit and the obligation outside the queue. Release can also precede accrual. Neither action on its own cancels debt. A model that combines accrual, release and cancellation into one step loses the very states an operator needs to recognize.

Three checks describe the same design. The joint balance invariant holds over six distinct states. The proposition that accrual itself clears the obligation is violated immediately after `drip`. A path through release and cancellation shows settlement is possible. Each answer can be correct at once.

### Extending this example to the implementation

The example uses a single simplified ledger and a fixed rate increment. It demonstrates the sequence. It leaves open whether three independent implementations agree.

For a maintained model, give Vat ownership of the ledger. When Jug calls `Vat.fold` from `drip`, the ledger sees Jug as caller. When Vow calls `Vat.heal`, that same ledger sees Vow. Check the real permissions, rounding and balance changes. An intervening transaction cannot run halfway through either nested call. If a failure propagates, verify that the enclosing transaction rolls back too. Checking a standalone debit and credit cannot establish that ordering.

### A local identity can miss a broken agreement

The [accounting tests](../../tests/accounting.test.ts) remove the queue restriction in a disposable copy of the model. The modified version allows cancellation while the obligation is still queued. Vat’s equation continues to balance. Vow can now have more queued debt than outstanding debt.

The decisive property compares the two records of the obligation. Independent checks of arithmetic inside each component could miss the discrepancy. Combining the results of two checks in an investigation would still leave the intermediate step untested. A shared model lets Spock evaluate the relation after the same transition.

This test changes the model to demonstrate why the property matters. It supplies no evidence of that change in deployed code.

## Dispatch, delivery and effect

A message crossing a chain boundary poses a different problem. The destination can reach the block chosen for review while an instruction is still in transit. The [governance dossier](../../tests/fixtures/governance/dossiers/governance/dossier.json) makes that observation a step in its own right.

In the [relay model](../../tests/fixtures/governance/dossiers/governance/relay.spock), consuming a plan and sending the instruction share one source transaction. An early attempt or an authorization failure leaves the plan intact. After dispatch the destination can still be waiting, a target call can have reverted, or the call can have returned successfully.

The point at which authority changes matters. The [governance tests](../../tests/governance.test.ts) check the following path through the model.

> The delay elapses. The source executes and sends. An administrator revokes the proxy’s source permission. The destination accepts the already-sent instruction and the call succeeds. The reviewer observes the destination.

Revocation can prevent a later send while leaving an earlier instruction outstanding. This conclusion depends on the assumed route and destination authentication. The model allows at most one destination attempt and supplies no delivery deadline. Even a successful return leaves another question for an operator. Did the intended parameter actually change?

A deployment-specific answer needs the identity of the message, evidence relating the source and destination checkpoints, and a destination read that distinguishes the intended effect from a successful return. Without those, the dossier explains a design possibility. It cannot tell an operator which branch a particular instruction took.

## The right boundary for a dossier

A component owns the local rule, such as who can release a batch. A system owns the relation, such as the amount still eligible for cancellation after accrual and release. An investigation owns a particular choice, such as whether to fund settlement before release.

The point of drawing the boundary is to preserve an observable difference. If a team would act differently before and after a step, the model needs a way to tell those states apart. The [authoring guide](../how-to/author.md) covers ownership and model selection. The [decision example](decisions.md) examines what happens when the next action belongs to somebody else.
