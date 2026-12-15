# Coverage and the next useful check

[Documentation](../README.md) · [Develop a codebase dossier](../how-to/commission.md) · [Coverage goal fields](../reference/records.md#coverage-goals)

An agent finishes a search and reports that every selected check passed. How much of the protocol can the next agent take as settled?

The useful unit of progress is a conclusion another reader can reuse with its limits intact. A counterexample can settle a question completely. A thousand successful checks can leave a question untouched if they all exclude the relevant action.

For a full module, progress also includes what the next agent can **execute**. A queue can document funding and payment, and even have separate checks for both, while each check constructs its own balance. A later question about a payment immediately after funding would still require new accounting code. [Sharing the balance and both operations](../how-to/compose.md) lets the next agent concentrate on the order, amount and property.

## Three different gaps in one dossier

The [oracle dossier](../../examples/osm/dossiers/osm/dossier.json) contains a behavior about reading prices, a separate behavior about changes to reader permission and a broader goal about administrative interventions. Their scopes overlap.

| Selection | What a reader finds | What is still open |
| --- | --- | --- |
| `osm/quotes/read` | A design result about permission and validity, and an operational match for the recorded reader. Verification exits 0. | Permissions stay fixed during each modeled execution. |
| `osm/quotes` | The same checks and a documented permission rule with no checks of its own. Verification exits 2. | A transition that grants or revokes permission. |
| `osm` | A goal that explicitly mentions a ward revoking permission between updates. | The reader’s next call after that intervention, plus other work outside quote access. |

The narrower answer remains useful. Anyone asking whether *this* caller could read at *that* block can inspect the evidence. Someone asking whether the caller can continue to read after a role change needs a different execution.

The hardest gap to see is an omission from the inventory itself. If nobody had documented changes to permission or mentioned them in a goal, the check inventory could look complete. Comparing the source, operational procedures and commitments with the inventory is how a reviewer discovers omitted behavior.

## An unchecked claim inside a checked behavior

An inventory can also miss a gap *within* a behavior. A witness that the queue can pay one claim leaves open whether it pays every eligible claim by the deadline. Even a current, reviewed result for the first statement leaves the second question unanswered.

A behavior can have multiple checks. A check can select several native properties, including witnesses that make an invariant meaningful. The run returns one verdict. Counts of behaviors, check addresses or native properties measure different things. To decide what is settled, [match each material assertion to its evidence](../how-to/review.md#review-what-a-reader-could-rely-on). The first check clears the empty-list diagnostic. It cannot settle an assertion absent from its properties.

## States and transitions carry different information

The design model admits a reader with permission and a reader without it. Seeing both states somewhere in a search is weaker than seeing a transition that connects them during the interval of interest.

Consider two histories that end with the same denied call.

1. The reader never had access.
2. The reader obtained a valid price, lost permission and attempted another read.

The second history matters if a consumer retains the last price it saw. A model that records only today’s permission answers the access question while hiding that difference. A system dossier about downstream use would need a representation of what the consumer retained, and evidence about its behavior after refusal.

Explorer’s **Conditions** view helps identify distinctions that recur across behaviors. A recorded path can show how one execution reached a condition. A predicate name, a path and the model’s count of distinct states together still leave open which other transitions connect the conditions. A complete graph would require evidence that the chosen grouping preserves the distinctions relevant to its reader and accounts for the reachable transitions.

## A credible stopping point

A [module-wide goal](../how-to/commission.md) names the implementation revision, the operations that should work together and the boundary of that commitment. Keep the goal open if the agent can answer today’s question but still needs to rebuild those operations for tomorrow’s.

A narrower goal names a decision and its boundary. For example, “Determine whether an authorized operator can withdraw the current quote from permitted OSM readers in one call” has a clear endpoint. “Cover the oracle” leaves the reviewer guessing whether consumer caches, source outages and later administrator actions are included.

For the narrower goal the [saved comparison](../reference/spock.md#one-property-two-actions) supports a specific distinction. Stopping preserves the quote. Clearing invalidates it under the modeled conditions. That can settle a choice between the two calls at the named checkpoint. It leaves the fate of quotes already cached elsewhere unresolved.

The goal’s `remaining` list gives later contributors a place to name that work if it belongs in scope. Emptying the list makes an editorial statement about what the author knows. It has no effect on Spock, the verification exit or a retained finding.

## Reuse depends on the new question

Consider three requests to an agent returning to this dossier.

- **Explain a historical read.** The recorded trace and its reviews may already answer it. The agent can cite the check, caller, block and limits.
- **Assess the same intervention at a later block.** The design rule may carry over. A new starting state needs evidence for the deployment, caller and values at the later block.
- **Establish that no consumer uses an old price after intervention.** The scope expands to consumer behavior. Repeating the oracle checks cannot settle the new claim.

Dossier detects changes to declared dependencies. It cannot detect every change in what a person meant by “withdraw the price.” The agent’s most valuable contribution may be identifying precisely where a new request leaves the scope of the old result.
