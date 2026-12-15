# The scope of a result

[Documentation](../README.md) · [Execution and results](../reference/results.md)

“Every eligible withdrawal gets paid” combines three propositions. The beneficiary is entitled to payment. A successful payment is reachable. Every allowed execution eventually includes one. A single favorable trace can establish the second and leave the third false.

## Four answers about one payment

A pool owes two units. One is available. An agent considering a contribution can use four kinds of evidence together.

| Question | Evidence | Limit |
| --- | --- | --- |
| How much can this account spend? | A calculation subtracts reservations from exact raw amounts. | It depends on complete inputs at the same checkpoint and compatible units. |
| What did the implementation do? | A local exercise records a refused payment, a smaller retry and their effects. | The run covers these calls on this implementation. |
| Which paths can the model take? | Spock finds a path that pays in full when a contribution is available. | The witness requires someone to contribute and someone to pay. |
| Can reordering alone close a deficit? | A Lean theorem preserves an accounting identity over finite sequences of releases, payments and contributions. | Every real action must have the claimed effect on those quantities for the argument to carry over. |

The last step is a judgment about correspondence. For example, ignoring a refused payment is justified for a balance identity if the refusal preserves every relevant balance. If refusal incurs a fee, that argument fails. If the question concerns how long a retry takes, even a balance-preserving refusal can matter.

The [pool example](../tutorials/capacity.md) makes that judgment inspectable. You can read the theorem without running Lean. A Spock-only dossier needs no proof project.

## The state space is part of the claim

A transition system admits a set of initial states and a set of steps. Spock evaluates the property on the executions those choices generate. The meaning of a completed search depends on what the model allowed to vary.

For a pending withdrawal, let `e` be the current epoch, `u` the unlock epoch, `b` the queue balance and `q` the amount owed. Suppose eligibility requires `e ≥ u` and a successful transfer requires `b ≥ q`.

| Proposition | Decisive evidence | Easy way to overstate it |
| --- | --- | --- |
| Early attempts preserve the claim | A step property checks the rejected transition and the resulting storage | Excluding early calls from the transition relation makes the test vacuous |
| Payment is possible | One reachable execution pays the beneficiary | The witness may assume a willing operator funds the queue |
| Payment remains possible after a delay | From every relevant delayed state, a path to payment still exists | A single successful path from the original state misses a lost option |
| Payment is inevitable | Every admitted execution eventually pays | Requiring the operator to act can assume away the disputed failure |
| A party can ensure payment | A strategy for that party works against every admitted response | A cooperative witness lets the party choose other actors’ moves |

These distinctions describe properties an author might encode. Setting a check’s `intent` to `progress` or `policy` only labels it. The author must model the choices, property, scheduling assumptions and stopping condition in Spock.

Ask your agent to [walk through the model](../reference/spock.md#reading-a-model-with-an-agent) and identify a path it excludes. A failed transfer, a second claim on the same liquidity, or a scheduler that never selects the keeper can each reverse a conclusion. A terminal state after one attempt supports a conclusion about that attempt. It says little about recovery through retries.

## Design, operational and counterfactual scope

A team can study the design of a queue, establish its balances at a recorded block and compare two possible funding actions using the same Spock definitions. Each question makes different demands on the evidence.

| Question | Look for | Example |
| --- | --- | --- |
| What does the design permit? | The initial states, choices and rules the model admits | A rejected withdrawal preserves the claim. |
| Where was the deployment at a checkpoint? | Coexisting measurements and the mapping into the model | At that block the queue could cover the first two claims. |
| What would change under a proposed intervention? | A baseline and the difference between alternatives | Additional funding would cover all claims under either payment order. |

These questions can overlap. Both funding now and waiting one epoch are **counterfactual** choices when modeled from a historical checkpoint. Either could serve as the baseline. Swapping their roles would leave the measurements and executions unchanged.

An operational check can also use illustrative inputs. Only a recorded checkpoint with reviewed evidence supports a claim about an actual deployment. A future action remains a model choice. Check [which conclusions carry over](reuse.md) before applying a previous answer to a different starting point.

For a trace, a matching reconstruction shows that at least one execution agrees with the supplied observations. An omitted field can have more than one consistent value. A reconstructed internal step carries less evidence than a recorded call.

### What a pair of results isolates

Imagine two payment checks. The first starts with an empty queue and requires payment within one epoch. The second starts funded and requires only that payment be possible eventually. A failure in the first and success in the second cannot tell a reader whether funding solved the deadline problem. Both the initial balance and the required outcome changed.

A controlled comparison keeps the deadline, starting claims, scheduling assumptions and allowed actions fixed while varying the funding intervention. A separate pair can then test how much the answer depends on the deadline. The [repayment case](decisions.md) illustrates the same distinction between changing a rule and changing the strength of a claim.

The baseline is another check with its own evidence. It can be a useful baseline precisely because its proposition was refuted. A saved finding records how the comparison supports a decision. Its author is responsible for the inference connecting the two.

## Reduction can erase the deciding case

Suppose the queue owes 1,000,001 base units and holds 1,000,000. Rounding both quantities to whole tokens at six decimals makes them equal. A modeled transfer now succeeds where the contract would refuse it.

For one isolated full-payment guard, a Boolean `funded = b ≥ q` can preserve the answer if computed from exact values. Add a competing debit, and two states that both begin funded may have different successors. A balance exactly equal to the claim cannot absorb a one-unit debit. A balance one unit higher can. The abstraction has to preserve the distinctions needed by the next transition too.

A finished search establishes a property of the reduced model. Establishing that a reduction preserves a protocol property needs its own argument. The [allocator example](../../tests/fixtures/allocator/README.md) illustrates the scope of a threshold reduction. [From observations to operational state](operational-state.md) traces the additional problem of establishing which values coexisted.

## Evidence has independent lifetimes

Suppose the queue changes `e ≥ u` to `e > u`. The previous Spock model still accepts a claim at the boundary. Its saved result can remain `current`. A cited change to the guard reopens the **implementation assessment**. The previous measurement of the epoch can still be accurate.

Conversely, correcting a block identifier can require a new **operational assessment** even if all the bound numbers stay the same. A changed bound epoch affects the model itself. Dossier tracks these dependencies separately and suppresses a saved finding that no longer matches its comparison.

A linked assessment records the reviewer’s reasoning. Hashes can detect changes to declared inputs. They cannot establish that the inputs were authentic, that an omitted import was irrelevant, or that the reader checked every deployment. Time passing also leaves the bytes of a historical checkpoint unchanged.

### A decision can expire while its inputs remain legible

A reviewer may still be able to read a historical counterexample after a deployment change. It remains evidence that a particular model admitted a particular history. A decision about the replacement deployment might depend on a different caller, a different timing rule or a changed implementation.

Dossier can withdraw the saved finding when a declared part of its basis changes. That protects a reader following the current comparison. It cannot detect a new obligation, deployment or deadline that nobody has connected to the records. When a decision is time-sensitive, the reader needs the original checkpoint and the conditions under which to revisit it.

## A useful negative result

A counterexample is often enough to reject a proposed guarantee. Its relevance depends on whether the implementation admits the decisive transition and whether the assumed conditions can occur at the installation. A clean search under an incomplete set of actions provides correspondingly limited assurance. An interrupted search leaves the proposition open.

The [change review guide](../how-to/review.md) describes how to reassess each connection without discarding independent evidence.
