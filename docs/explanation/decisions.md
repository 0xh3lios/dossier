# Possibility, control and progress

An operator can have a way to pay a debt today and lose it before the next transaction. Even if the option survives every delay, someone else may still have to agree to fund it.

In the [withdrawal pool](reading.md#one-behavior-four-propositions), an additional unit makes full payment possible. Now give a second spender access to the same funds. The [BLOOM Vault repayment study](../../tests/fixtures/allocator/README.md) examines that choice from a historical balance. The balance was measured. All future calls and the competing use are hypothetical.

## The first fact comes from arithmetic

At Ethereum block 26,037,945, the vault’s funding account, called the Buffer, held zero USDS. Repaying the whole debt in one call at the recorded rate required 1,662,286,988.113497 USDS. The calculation checks the amount in base units and verifies the effect of rounding on the debt that would be canceled.

The caller in the model has permission to repay and sufficient allowance, but still needs the money. The model represents a single full contribution from outside and permits an external party to decline every request. Partial payment, a changing rate and a second contribution are outside this comparison.

## Five claims about the same obligation

The [study](../../tests/fixtures/allocator/study.ts) runs five checks in a temporary investigation. The [native specification](../../tests/fixtures/allocator/repayment.spock) separates changes to the available actions from changes to the property. The [tests](../../tests/allocator.test.ts) check the outcomes and the decisive actions. Read each status with its proposition.

| Model | Proposition | Result | Decisive evidence |
| --- | --- | --- | --- |
| `alone` | Repayment is possible with existing cash. | `violated` | With no contribution, no reachable state has the funds to pay. |
| `possible` | Repayment is possible if a contribution is allowed. | `holds` | A request, a contribution and a wipe reach settlement. |
| `shared` | After every permitted step a route to repayment remains. | `violated` | A competing use can consume the sole contribution. |
| `reserved` | Excluding that use preserves a route to repayment. | `holds` | Every reachable state still admits a path to settlement. |
| `progress` | With that use excluded, repayment is inevitable. | `violated` | A request and a refusal can repeat indefinitely. |

The last two checks explore the same four states. They disagree because they ask different questions.

## The difference between an option and a guarantee

Imagine a request awaiting an answer. There is a path to payment if the funder agrees. If the funder declines, the requester can ask again. After every refusal the option to pay survives. Along the execution where every request is refused, payment never occurs.

Spock expresses the preserved option as `always(possibly(Buffer::settled))`. The progress check uses `inevitably(Buffer::settled)`. The counterexample loops back to an earlier state. Its significance lies in the ability to repeat the refusal forever, even though a favorable step remains available on every pass.

A comparison of `shared` with `reserved` isolates the competing use. A comparison of `reserved` with `progress` changes only the claim. Comparing `shared` directly with `progress` changes both at once. A reader could easily attribute the outcome to the wrong cause. Dossier’s [comparison groups](../reference/records.md#comparison-groups) give the author a place to say what each case shares and what changes.

## The limits of control

A favorable path can contain actions chosen by several parties. Claiming that the operator can force payment requires an argument about the choices available **to that operator** under every relevant response. A witness in which the funder agrees supplies no such argument. The author would need to encode who controls each choice, what each party knows and what the proposed policy does when the environment declines.

There is uncertainty in the other direction too. The study assumes another spender can exercise an allowance. A recorded allowance alone leaves open whether the spender has an executable route to use it. Removing the competing action tests a condition. Demonstrating that an intervention enforces the condition requires separate implementation and deployment evidence.

## A finding a team can use

A useful handoff from this investigation would read as follows.

> Existing funds at the checkpoint were insufficient. One external contribution can enable full repayment under the fixed rate and access assumptions. If another spender can consume the contribution, that route can disappear. Excluding the competing use preserves the option, but the funder may still decline indefinitely. To assess a deadline, establish the funding commitment and the timing and execution conditions that make it effective.

The finding tells the next agent where to spend effort. Repeating the successful witness adds little. Evidence about an enforceable commitment, an alternative funding source or the competing spender’s actual capabilities could change the decision. The [operational evidence guide](../how-to/observe.md) covers how to preserve that evidence separately from the scenario.
