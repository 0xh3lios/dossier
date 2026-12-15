# Reusing a model and its results

[Documentation](../README.md) · [The scope of a result](evidence.md) · [Operational state](operational-state.md)

A team has checked its withdrawal queue for every starting balance from zero through ten. The deployed queue holds a million units. Can an agent use the existing work?

The team can reuse the rules for admitting, refusing and paying claims if the implementation and assumptions still agree. To reuse the **result**, it also needs to explain how the small search covers the decision at a million units. If the decision turns on a one-unit deficit, the explanation must preserve that distinction through every relevant debit.

A model can be useful long after a particular answer stops applying.

## What an initializer decides

In the bundled oracle example, two models share the same [reader rule](../../examples/osm/dossiers/osm/spec/osm.spock#L92-L101) and administrative actions. They differ in where exploration begins.

| Model | Initializer | Prices at the start |
| --- | --- | --- |
| `observed` | [`Oracle::checkpoint`](../../examples/osm/dossiers/osm/spec/osm.spock#L38-L52) | Takes the prices directly from the configured constants. |
| `access` | [`Oracle::cases`](../../examples/osm/dossiers/osm/spec/osm.spock#L56-L77) | Starts with the checkpoint constructor, then chooses representative values. The current slot can hold 0 or 11, the staged slot 0 or 12. |

The [recorded prices](../../examples/osm/observations/checkpoint.json) were 714999886 and 720800000 in model units. Imagine binding all ten constants to the same recorded values on both models. The reader rule can hold in both searches. Yet only the first initializer admits the recorded price pair. The second overwrites those fields before returning the initial state.

This matters even if the price itself seems irrelevant. A representative positive value might suffice for a rule about a permission flag. The same choice would be inadequate for a claim about which exact quote the reader receives.

> Use Explore to compare `osm/quotes/read/access` with `osm/quotes/read/observed`. Trace the source of the current price through each initializer. What would happen if we gave both the recorded constants?

The saved checks also differ in execution mode. The first searches representative cases. The second matches a trace. To isolate the effect of the initializer, ask Investigate to try both models in search mode with the shared [mapping](../../examples/osm/dossiers/osm/spec/checkpoint.json) and [one-state trace](../../examples/osm/observations/peek.jsonl). Keep the trial unsaved. The `access` model should report a different initializer and fail to reproduce those prices. The property can still hold. In the trial response compare `result.status` with `start.compatibility` and `start.issues`.

## When an earlier answer carries over

Suppose a queue model admits starts with 0, 1 or 2 units, and a single claim requires 2. No new funds can arrive. The claim is eligible. The operator can pay in full when the balance suffices or wait at any balance. A checkpoint narrows the balance to 1. Keep the actions and all other conditions fixed.

| Earlier conclusion | What survives the narrower start |
| --- | --- |
| Every admitted payment leaves a nonnegative balance. | This invariant still holds. Every execution from the narrower start was covered by the original search. |
| Some execution pays the claim. | The only paying paths began with 2 units. None remain. |
| The operator can wait with the claim unpaid. | A witness starting at 1 still works. Check its actual starting balance. |

The first inference needs a complete check of that invariant within the original scope and an argument for inclusion. The other two require an execution consistent with the new conditions. Introducing a competing debit, a retry or an obligation to act changes the set of executions again. A new bound can change the question even when all the rules stay identical.

## A reduction that earns its scope

Suppose a model keeps only whether credit falls short of debt. Paying the same amount out of both preserves the signed difference. Releasing a reservation leaves both quantities unchanged. If these are the only steps, a positive difference rules out clearance after any finite number of payments. A proof can cover amounts a finite search never enumerates.

Now permit one additional unit of credit. An account short by one and an account short by two started in the same class. Only the first can now pay in full. Keep the exact margin or prove a new threshold for the admitted contribution. To establish possibility, exhibit a concrete sequence with the right guards and quantities. To claim progress, account for who acts and when. The [pool tutorial](../tutorials/capacity.md) works through those distinctions.

## The smallest useful next check

Start by finding a model that already expresses the mechanism. Compare the actual initializers, available actions, guards, assumptions, stopping rules and properties. Choose the next step according to the unresolved difference.

- If only the measurements changed, [check the new starting conditions](../how-to/observe.md) against the same rule.
- If two possible starting states give different answers, identify the missing observation that distinguishes them. Preserve both cases until that evidence arrives.
- If the decision turns on a new action, [compare alternatives](../how-to/investigate.md) while keeping the inputs and property fixed.
- If the question changes from possible to inevitable, keep the actions and starts fixed and [strengthen the property](../tutorials/investigation.md#3-strengthen-the-property).

Several models can earn a place in the same dossier. For example, an exact aggregate debt balance can bound settlement while a separate model of individual timestamps explains which debts can be released. A result about release timing needs the timestamps. A result about a one-unit shortfall needs exact arithmetic. Keep each answer with the distinctions it depends on.
