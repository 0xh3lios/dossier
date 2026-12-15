# Document a behavior

[Documentation](../README.md) · [Dossier fields](../reference/records.md#dossiers) · [First check tutorial](../tutorials/first-check.md)

For a [full module](commission.md), start with the operations that read and write the same state. Check a short sequence, then extend those definitions as you cover the interface. This guide follows one behavior within that larger account.

Give [Author](../../skills/author/SKILL.md) the implementation revision, its tests and the behavior you want to document in an [initialized workspace](workspace.md).

> Document early withdrawal attempts in the queue dossier. Check whether a rejected claim can alter the amount owed. Show me that the model admits an early attempt, cite the guard and compare the outcome with an independent test. Leave competing claims as an explicit gap.

Look for a behavior you can read without the chat, a named Spock proposition with its result, and a separate account of what the implementation exercise established. If the exercise is missing, leave the implementation assessment open.

## Find the owner

Author checks project conventions and searches for the existing behavior before choosing where to write. These are the corresponding lookups.

```sh
bin/dossier --root "$workspace" guidance
bin/dossier --root "$workspace" search --kind dossier --json
bin/dossier --root "$workspace" search "claim" --kind behavior
bin/dossier --root "$workspace" models
```

Extend the existing `manifest` if it owns the rule. For a new record, choose the command that matches the owner.

```sh
bin/dossier --root "$workspace" new codebase queue --title "Withdrawal queue"
bin/dossier --root "$workspace" new system redemption --title "Vault redemption and payout"
```

Use `--in` to choose a [configured collection](workspace.md#keep-records-near-their-owners). Fill in the generated summary and revision. For a system, identify the participating revisions and the state that persists between transactions.

File each new ID in the [reading outline](workspace.md#curate-the-dossier-outline) and run `bin/dossier --root "$workspace" navigation --check`. For example, a reader might start with `redemption` under **Systems** and follow `queue` under **Withdrawals**. Keep the implementation in its existing directory.

## Select rules to reuse

Inspect `models <address>` on the subject. Follow the listed specifications and imports. Unselected helpers can implement the operation you need. Compare the actual state type, the identities it distinguishes and the units each operation expects. Find an initializer and actions that preserve the distinctions needed for the new property. Use native inheritance to vary just the property, actions or starting conditions under review. For a checkpoint, follow the [observation guide](observe.md#reuse-one-mapping).

When a rule is missing, add it beside the state it changes. For example, [release funds and pay a claim](compose.md) from one balance. Give the operation an amount and let each search choose which amounts to try. In a transfer, check the case where sender and recipient refer to the same account. Two independently updated balances can get that case wrong.

If previous work omitted a deciding fact, name it. A queue model that aggregates claims can test a balance identity while losing the order in which claims become eligible. Reuse the balance rule and add the ordering information for questions about the first payable claim. Explain the [limits of transferring a result](../explanation/reuse.md).

## Maintain a coverage goal

When building a dossier over several passes, state what the reader should be able to determine. Use the smallest relevant section for local work. Use the dossier for work that spans sections. For example, a withdrawal section could include this field.

```json
{
  "coverageGoal": {
    "target": "Determine when an eligible withdrawal can be paid from available reserves.",
    "remaining": [
      "Check a second withdrawal that consumes the reserves before the first payment.",
      "Reconcile the queued amounts and available reserves at the same checkpoint."
    ]
  }
}
```

Start with `catalog <dossier>` and `impact <dossier>`. Compare the target with the actual interface, conditions, checks and observations. Look for missing behavior even if every listed behavior has a check. Choose the gap most likely to change the decision.

After the work, remove an item only when you can point to the behavior, result or observation that resolves it. A counterexample can settle the question. If the model covers competition for reserves but the observed balances are missing, keep the second item. Reopen it if the evidence stops applying. Permanent exclusions belong in `limitations`. Use [coverage goals](../reference/records.md#coverage-goals) for intended work.

## Inventory the interface

Trace each entry point from caller to final effect, including inherited guards, callbacks, time locks, rounding and failure paths. Compare the resulting list with events, getters, operational procedures and tests. Include the obligations one action creates for later callers.

Group related behaviors under functional sections in `modules`. Declare each named participant in `actors`. Record shared variables in `state`, interactions in `relationships` and exclusions in `limitations`. A useful [behavior title](write.md) names one rule.

For example, the following object belongs in a section’s `behaviors` array. It assumes the dossier declares `Beneficiary` and the cited contract exists.

```json
{
  "id": "claim",
  "title": "An early claim leaves the withdrawal outstanding",
  "description": "The beneficiary can claim once the current epoch reaches the request’s unlock epoch and the queue can pay in full.",
  "participants": ["Beneficiary"],
  "sources": ["src/WithdrawalQueue.sol"],
  "refusal": "A request before the unlock epoch reverts.",
  "unchanged": ["An early attempt preserves the amount owed and both token balances."],
  "implications": ["The beneficiary can retry the same request after the epoch advances."],
  "limitations": ["The inventory covers a single claim. Concurrent claims on the same liquidity remain unchecked."],
  "checks": []
}
```

Verify each sentence against the local implementation. Replace the sample path with the [actual citation](sources.md). Leave `checks: []` until a property is available. The catalog will expose the gap.

## Separate refusal, success and deferred work

Before filling the `checks` list, ask the agent to show the cases a single successful call would miss.

> Trace one claim through the public entry point and internal transfer. Compare the epoch before unlock with the unlock epoch. At each point consider an exact balance and a shortfall of one base unit. Identify the first rejecting guard, any external call and the state left for a retry.

For a queue that requires full payment, the following distinctions determine what to exercise. Verify the actual order of the guards before attributing a refusal to either one.

| Case | Evidence worth keeping |
| --- | --- |
| Early and fully funded | The time guard alone explains the refusal. Compare the outstanding amount and both balances before and after it. |
| Eligible and one unit short | Trace how the queue handles the shortfall. A revert, a partial transfer and a deferred claim carry different obligations. |
| Eligible and exactly funded | Check the recipient’s balance as well as the claim record. Try to collect the same claim again. |
| Eligible and funded, transfer fails | Inspect the token response and the caller’s error handling. Establish whether the enclosing transaction rolls back or records work for a later attempt. |

Keep distinct effects findable. If the caller catches an error and enqueues a retry, name the retry behavior and the actor who can complete it. If the entire transaction reverts, the model can record the attempted call as a trace label while preserving every affected contract field. Explain which fields in the model describe the execution itself.

## Name a condition when it changes a decision

An unlocked withdrawal can still exceed the queue’s available funds. If readers need that distinction for both funding and claims, add a [condition](../reference/records.md#conditions) to the dossier. Name the condition **Withdrawal unlocked**, explain what the elapsed epoch permits and link the relevant behaviors. Keep a one-off detail in the behavior itself.

Define the check for eligibility once in Spock as a named predicate, such as `Queue::unlocked`. Reuse it in guards and properties where the same rule applies. Cite its name in `predicates`. The dossier explains the consequence and limits. The model owns the calculation.

## Connect participants

Trace one consequential operation from caller to effect. Use existing participant keys with `relationships` or `search --kind relationship`. Add [directed relationships](../reference/records.md#directed-relationships) where a reader needs to follow the operation in either direction. Distinguish permission, attempted call and resulting write. Record any material condition. Preserve the distinction between a rule at a source revision and a configuration measured on one installation.

A native call or import can suggest a relationship. Verify its domain meaning against the owning source and evidence. Where the operation credits an account through a ledger, name the ledger as the writer and the account as the affected participant. A separate direct call needs its own evidence. Keep a consequential proposition independently testable. An ordinary navigation link needs no new model.

## Choose the unit of a check

Start with the decision a reader will make. Ask which statements could differ in truth, need different assumptions, require different kinds of evidence or change independently. A behavior explains one mechanism. Each independently reusable Spock answer needs its own address. Keep the same state and operations. [Vary the native property](compose.md#give-the-two-answers-separate-addresses) or the admitted executions only when needed.

| What the reader needs | How to record it |
| --- | --- |
| A refused early claim preserves the amount owed and both balances. | One check can combine the step comparison, a balance invariant and a witness of an early refusal. The witness shows that the comparison has a case to test. |
| A successful retry is possible. Every pending claim is paid by the deadline. | Give possibility and the deadline separate IDs and native properties. A successful retry and a missed deadline can both occur in the same model. |
| An operator would pay on time under a proposed schedule. | Change the schedule in an investigation. Keep the original answers available for comparison. |
| A callback might consume the restored balance before retry. | If callbacks are missing from the model, state the limitation. Add that order to `coverageGoal.remaining` when it belongs in scope. |

Spock gives the selected run one outcome. When a bundle fails, inspect which property failed before drawing conclusions about the others. Split the run if a reader still needs a separate verdict. Renaming the same run cannot supply one. Keep one check when it settles the whole scoped rule. Separate behaviors when the mechanisms themselves differ.

## Select a property that could change the answer

1. State the counterexample you want the checker to find. For an early claim, look for a rejected attempt that changes the amount owed.
2. Make the adverse case reachable. Model the caller attempting the operation and the effect of rejection. A precondition that excludes every early attempt would remove the case under review.
3. Encode the actions and property in a native `.spock` file. Use `node_modules/.bin/spock skill` for the pinned language guide. Resolve imports from the workspace root.
4. Add a [check](../reference/records.md#checks) with a stable ID, precise proposition, `spec` path and `model` name. Use `scope: "design"` for the specification’s initial states. For a selected checkpoint, [bind an operational check](observe.md). It can model a future action from that state. Use an [investigation](investigate.md) to compare alternative actions, conditions or policies.
5. Record the admitted quantities, orderings, participants, timing and omissions in `boundary`. Cite independent exercises under `implementationEvidence`. Encode any assumption that must constrain execution in Spock.

For a system property, model the handoff explicitly. After a vault burns shares, let the queue accept, delay or refuse payment according to the implementation. Model atomic rollback within a transaction and outstanding obligations across transactions. The [delivery example](../../tests/fixtures/governance/README.md) illustrates an asynchronous boundary.

### Challenge the property before relying on it

Ask Author to show a witness for the condition under which the rule matters. A property that says every early refusal preserves the debt can hold in a model that allows no early calls. Look for the attempted call and its result in the same execution.

Then try a deliberate change in a disposable copy. For example, make the modeled refusal erase the outstanding amount and leave the balances alone. The original preservation property should fail on that step. If it still holds, check the selected model, the action guard and the fields compared by the property. Discard the changed copy. This experiment tests the sensitivity of the property. The independent contract exercise still has to establish what the actual queue does.

Read the [starting states and setup choices](../reference/spock.md#reachability-across-starting-states) with the witnesses. A choice made by a caller after setup and a fact fixed at the checkpoint can have different effects on reachability.

## Reuse a mathematical result

Before embedding a simplified payment rule in a check, ask which conclusion it must preserve. A single shortfall flag can rule out clearance if all admitted actions preserve the deficit. To decide whether a new contribution is sufficient, keep the size of the deficit. Follow the [pool example](../tutorials/capacity.md) to see the difference.

Use [support links](../reference/evidence.md#support-links) for the exact calculation, concrete exercise or theorem the argument depends on. Link a result at the behavior only when every check needs it. State where the mapping depends on a review or assumption. A search over a few amounts cannot establish that the reduction works for every amount.

## Run and assess one check

Ask Author to preview the selected outputs with `check <address> --dry-run` before replacing a result used in a decision. Preserve earlier results needed for replay. This example runs one check.

```sh
address=queue/withdrawals/claim/early
bin/dossier doctor
bin/dossier --root "$workspace" check "$address"
bin/dossier --root "$workspace" catalog "$address" --json
```

Inspect the [actual outcome](../reference/results.md#outcomes) even on a nonzero exit. An unassessed check can exit 2 after a complete search. Confirm that the expected cases were reachable. Reproduce the boundary independently against the implementation, including the refused transition. Dossier leaves that exercise to the project.

After the evidence supports the comparison, [record the assessment](review.md#renew-one-assessment). Finish with `verify` at the check address and `impact` at the dossier address. Report uncovered behaviors alongside the result.
