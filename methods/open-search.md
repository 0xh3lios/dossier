# Which Order or Arrangement Can Change the Outcome?

Use Spock when the next actor, time, order or arrangement can vary. If you already know the one sequence that matters, [test it on the contracts](one-step.md). A search earns its place by exploring choices you leave open.

## Decide What Would Count

Write down the person affected, the outcome and the alternatives. “A loan succeeds after the stop” describes harm. “A type is absent from the list” describes one possible cause. A search for the cause alone cannot tell you whether anyone can borrow.

Each target names a predicate and a truth value. A failed invariant or step property uses `value: false`. A goal uses `possibly(P)` with `value: true`. One path to a state where `P` holds establishes that goal.

The property `always(possibly(P))` asks whether a path to `P` remains from every reachable state. In this example, `P` means the fund has its money back. A pause still allows payment if someone can lift it and the lender can pay. A target with `value: false` looks for a dead end. The saved path ends at the first state from which payment is impossible. Other actions may still be possible. If no action at all is left in a state, the model also needs `deadlock = false`. Without it Spock stops there, and Dossier says that the search did not finish.

The absence of a dead end does not mean that the payment arrives. Somebody who pauses again after each remedy can delay it without an end, and a path still remains. Say so beside the result. If the order of moves decides the question, put it into the model.

Both formulas use one state predicate and no step bound. The `predicate` field names the property or its state predicate. The author expects the event to be absent (`never`) or attainable (`possible`). The result `reached` says whether the event occurred. A target that Spock leaves unchecked stays incomplete.

## Worked Example · Can a Loan Follow the Last Emergency Vote?

Imagine one collateral type and debt from zero to three units. Leave the type's membership in the stop lists open. Include the voter, the person who executes each decision, the borrower and everyone able to change a ceiling. State which price and collateral conditions you take for granted.

1. Begin with a neutral state. A setup step chooses the arrangement. Give each vote and each execution a separate step. Someone else may act between them. Include waiting, a change of office and any plan that can still run.
2. Check list membership when the stop reads the list. Give completion its own observable event. Defining it as “no loan is possible” would decide the question in advance. Keep a record of a successful later loan even if it is repaid.
3. Ask three questions. Use separate search ids for different selections of conditions.

| Selection | Event | What would count |
| --- | --- | --- |
| All proposed conditions | `World::safe == false`, expected `never` | Exhaustion without a later loan, within the stated bounds. |
| Leave out one list condition | `World::harm == true`, expected `possible` | A path where the omission matters and a borrower draws. |
| All proposed conditions | `World::done == true`, expected `possible` | A path that actually completes the stop. |

4. Repeat the middle comparison for each condition. Keep everything else fixed. If harm stays out of reach, look for a missing action before declaring the condition unnecessary. A path shows necessity only relative to the other conditions and bounds.
5. Try the known paths on the pinned contracts. Have someone test the conditions independently before seeing the model. Revisit the search if a real call can do more. Make each condition that lives on the chain a [setup requirement](authority.md).

Sky's emergency search reported no later loan in 943,025 states for its chosen conditions. That number counts states. It tells you neither the number of steps in a path nor what happens with another collateral type.

## Make Every Choice Accountable

Start from the rights, setters, acts and callers in the code. Offer the alternatives of a step with `any` and give each action a verb of its own. Spock keeps some words for itself, such as `choose`. Compare the finished action list back to that inventory. Include actions that create a new caller. For each reachable call step name the contract functions in order, independently supported claims and omissions. Mark setup and time separately. Keep shared balances and identities in one place. Reuse [component operations](../docs/reference/records.md#shared-operations-and-guidance) with their actual guards and rollback. Keep schedule choices outside those operations.

Check the effective start, endpoints, clocks, stopping conditions and action selection. Change a measured input away from its default and inspect the initial state. Find a witness for each decisive branch. If two concrete states look identical in the model, try the same next action in both. Retain the distinguishing field if the outcome changes. To exclude harm on real code, account for every relevant start and step and show that real harm would appear in the model.

## Report What Happened

- **Reached.** Give the event and shortest path length. A retained path shows possibility in the model even if the run later stopped. [Replay](review.md) each reported path on the contracts. A witness from one start leaves the other starts open.
- **Unreached and complete.** Give the distinct state count and bounds. List excluded calls, actors and values. Check for unreachable branches and dead ends.
- **Unreached and incomplete.** Say “The search did not finish.” State where it stopped. The state cap is a resource limit.
- **Progress.** One path shows payment is possible in the model. Let the caller wait, admit an intervening debit and try expiry. Distinguish an option that survives, eventual payment and one party's ability to force it. State any assumption that someone eventually acts.

## Mistakes the Sky Review Caught

- A completed search supported five conditions for a stop. A reviewer working from the contracts alone found a case between votes. The model had no election step.
- A freeze ended every new order while payments already arranged still went through. Comparing the time of the order with the time money moved exposed two different outcomes.
- A small reported depth looked like a short execution. Distance was measured from the nearest of many starts. The transitions and returned path showed what actually ran.
