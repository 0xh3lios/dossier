# Document a behavior

Document an operation by following the state a caller cares about through success and failure. For an early withdrawal, a beneficiary needs to know whether the queue moved any money, whether the debt survived and who can try again. Those answers belong under one behavior and may need different evidence.

[Commission a full dossier](commission.md) · [Write for a protocol reader](write.md) · [Build the first check](../tutorials/first-check.md)

> Use Author to document an early withdrawal. Trace the refusal to its guard. Show whether the claim survives, what could prevent a retry and which parts of the answer we can check today.

## Find the owner

Use the [workspace](workspace.md) to locate the existing mechanism, participants and executable definitions. Search across collections before adding a new dossier.

```sh
bin/dossier --root "$workspace" guidance
bin/dossier --root "$workspace" search "claim" --kind behavior
bin/dossier --root "$workspace" search "pay" --kind operation
bin/dossier --root "$workspace" models
```

Keep the queue’s rules with the queue. A vault burn followed by a queue payment may need a system dossier. A proposed priority rule belongs in an [investigation](investigate.md). Start a new owner with `new codebase queue` or `new system redemption` only when the existing collection has no suitable owner. Place it in the [workspace outline](../reference/records.md#dossier-outline).

## Inventory the interface

First describe a successful withdrawal. A beneficiary presents an outstanding request. When the request is eligible and fully funded, a successful transfer satisfies it. Now move that same request one epoch earlier. The question becomes what the caller can rely on after the refusal.

Trace the public operation to its final effects at the chosen revision. Include inherited guards, time, authority, rounding, storage, callbacks and the fate of work started by the caller. For a [full commission](commission.md), repeat the comparison across the interface. Give related mechanisms one module in `modules`. Keep a small section inline. Move a larger one to `behaviors/<section>.json` and list its ID in the manifest. [Records and addresses](../reference/records.md#dossiers) shows both forms.

In a broad account, [introduce shared concepts once](write.md#build-understanding-across-a-dossier). Give each proposition enough local context for a reader who lands there first. Cite the precise [source ranges](sources.md).

The example below records two statements about the same hypothetical request. The first concerns preservation on refusal. The second requires a later opportunity to collect. Both start open.

```json
{
  "id": "claim",
  "title": "An early claim leaves the withdrawal outstanding",
  "description": "The queue refuses an attempt before the unlock epoch. At that epoch the beneficiary may try again. The queue can still refuse payment if it has insufficient funds.",
  "participants": ["Beneficiary"],
  "sources": ["src/WithdrawalQueue.sol"],
  "refusal": "The early call reverts before the token transfer.",
  "unchanged": ["The amount owed survives the early attempt."],
  "propositions": [
    {
      "id": "preservation",
      "statement": "A refused early attempt preserves the amount owed.",
      "gap": "Source review locates the guard. Compare the claim record across a reverting call in this build.",
      "uses": []
    },
    {
      "id": "retry",
      "statement": "The beneficiary can collect the same claim once it unlocks.",
      "when": "The claim stays funded, permission persists and the transfer succeeds.",
      "gap": "Exercise refusal and retry against the same request ID.",
      "uses": []
    }
  ],
  "checks": []
}
```

Declare `Beneficiary` in `actors` and replace the hypothetical source with the real citation. For a first draft, the two gaps tell the next contributor exactly what to check. When evidence arrives, update each proposition in place.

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

At this point you can save an honest description with open propositions. For a fuller account, name recurring [conditions](#name-a-condition-when-it-changes-a-decision) and [interactions](#connect-participants). If these already exist, [attach evidence to each statement](#give-each-claim-the-evidence-it-needs).

## Name a condition when it changes a decision

An unlocked withdrawal can still exceed the queue’s available funds. If readers need that distinction for both funding and claims, add a [condition](../reference/records.md#conditions) to the dossier. Name the condition **Withdrawal unlocked**, explain what the elapsed epoch permits and link the relevant behaviors. Keep a one-off detail in the behavior itself.

Define the check for eligibility once in Spock as a named predicate, such as `Queue::unlocked`. Reuse it in guards and properties where the same rule applies. Cite its name in `predicates`. The dossier explains the consequence and limits. The model owns the calculation.

## Connect participants

Trace one consequential operation from caller to effect. Use existing participant keys with `relationships` or `search --kind relationship`. Add [directed relationships](../reference/records.md#directed-relationships) where a reader needs to follow the operation in either direction. Distinguish permission, attempted call and resulting write. Record any material condition. Preserve the distinction between a rule at a source revision and a configuration measured on one installation.

A native call or import can suggest a relationship. Verify its domain meaning against the owning source and evidence. Where the operation credits an account through a ledger, name the ledger as the writer and the account as the affected participant. A separate direct call needs its own evidence. Keep a consequential proposition independently testable. An ordinary navigation link needs no new model.

## Give each claim the evidence it needs

A [proposition](../reference/propositions.md) has a stable ID, a declarative statement, its material conditions and a list of evidence uses. Choose `supports`, `challenges`, `illustrates` or `assumes` for each use. State the basis. A citation can illustrate a decision without supporting it generally.

| Claim | First useful evidence | Remaining question |
| --- | --- | --- |
| The selected build preserves an outstanding claim on an early revert. | A [Certora rule](verification.md) that admits the refusal and compares storage across the call | Does the rule admit the relevant caller and call path? |
| One transfer failed at the token boundary. | An [execution test](../reference/evidence.md#calculations-and-executions) against that implementation | Which other responses can the token return? |
| A retry can succeed before the deadline. | A Spock path using the same claim through refusal and retry | Is that path feasible from this deployment? |
| No schedule can clear a shortfall with the available funds. | A [Lean theorem](prove.md) covering every admitted ledger step | Does any other action bring in funds? |
| The queue could pay this claim at the selected block. | A [recorded start](observe.md) plus evidence for the operation under those conditions | Which other claims or commitments compete for those funds? |

Use `rule` for a dossier-owned CVL selection, `fact` for the local ID of a calculation, execution or theorem and `check` for a Spock selection under this behavior. A proposition may need several. The [worked pool](../explanation/reading.md) has four statements and one standing Spock check. A behavior whose evidence consists entirely of implementation rules can leave `checks` empty.

## Choose the unit of a check

For a proposition that needs no model run, record the relevant execution, calculation or rule and [review the use](review.md#inspect-the-evidence-in-its-own-terms). The following steps apply when a question needs Spock.

Start with the decision a reader will make. Ask which statements could differ in truth, need different assumptions, require different kinds of evidence or change independently. A behavior explains one mechanism. A statement that could independently change a decision needs its own proposition. When it needs a separate Spock outcome, give that outcome a separate check address. Keep the same state and operations. [Vary the native property](compose.md#give-the-two-answers-separate-addresses) or the admitted executions only when needed.

| What the reader needs | How to record it |
| --- | --- |
| A refused early claim preserves the amount owed and both balances. | One check can combine the step comparison, a balance invariant and a witness of an early refusal. The witness shows that the comparison has a case to test. |
| A successful retry is possible. Every pending claim is paid by the deadline. | Give possibility and the deadline separate IDs and native properties. A successful retry and a missed deadline can both occur in the same model. |
| An operator would pay on time under a proposed schedule. | Change the schedule in an investigation. Keep the original answers available for comparison. |
| A callback might consume the restored balance before retry. | If callbacks are missing from the model, state the limitation. Add that order to `coverageGoal.remaining` when it belongs in scope. |

Spock gives the selected run one outcome. When a bundle fails, inspect which property failed before drawing conclusions about the others. Split the run if a reader still needs a separate verdict. Renaming the same run cannot supply one. Keep one check when it settles the whole scoped rule. Separate behaviors when the mechanisms themselves differ.

## Preserve reusable operations

Keep the claim record and its transition in one [component](../reference/models.md). Put native files under `spock/`. Let the operation take a claimant, request and amount where the source does. An environment chooses sample accounts, sizes and orders. Model an explicit refusal when a caller can attempt the action. A precondition that disables the action removes the attempted call entirely.

If an alternative needs the same queue after another caller spends its funds, extend the existing operations at their owner. Preserve object identity, unchanged fields, caller changes and rollback across [composed operations](compose.md). Describe the reusable operations and relevant environments in `spock/models.json`. Capture their native definitions with `models <dossier> --capture`. Static dependencies help an agent find the code. Only a separate execution can demonstrate an order.

## Select a property that could change the answer

1. State the counterexample you want the checker to find. For an early claim, look for a rejected attempt that changes the amount owed.
2. Make the adverse case reachable. Model the caller attempting the operation and the effect of rejection. A precondition that excludes every early attempt would remove the case under review.
3. Encode the actions and property in a native `.spock` file. Use `node_modules/.bin/spock skill` for the pinned language guide. Resolve imports from the workspace root.
4. Add a [check](../reference/records.md#checks) with a stable ID, an accurate title, `spec` path and `model` name. Use `scope: "design"` for the specification’s initial states. For a selected checkpoint, [bind an operational check](observe.md). It can model a future action from that state. Use an [investigation](investigate.md) to compare alternative actions, conditions or policies.
5. Record the admitted quantities, orderings, participants, timing and omissions in `boundary`. Cite independent execution tests under `implementationEvidence`. Encode any assumption that must constrain execution in Spock.

For a system property, model the handoff explicitly. After a vault burns shares, let the queue accept, delay or refuse payment according to the implementation. Model atomic rollback within a transaction and outstanding obligations across transactions. The [delivery example](../../tests/fixtures/governance/README.md) illustrates an asynchronous boundary.

### Challenge the property before relying on it

Ask Author to show a witness for the condition under which the rule matters. A property that says every early refusal preserves the debt can hold in a model that allows no early calls. Look for the attempted call and its result in the same execution.

Then try a deliberate change in a disposable copy. For example, make the modeled refusal erase the outstanding amount and leave the balances alone. The original preservation property should fail on that step. If it still holds, check the selected model, the action guard and the fields compared by the property. Discard the changed copy. This experiment tests the sensitivity of the property. The independent contract test still has to establish what the actual queue does.

Read the [starting states and setup choices](../reference/spock.md#reachability-across-starting-states) with the witnesses. A choice made by a caller after setup and a fact fixed at the checkpoint can have different effects on reachability.

## Reuse a mathematical result

Before embedding a simplified payment rule in a check, ask which conclusion it must preserve. A single shortfall flag can rule out clearance if all admitted actions preserve the deficit. To decide whether a new contribution is sufficient, keep the size of the deficit. Follow the [pool example](../tutorials/capacity.md) to see the difference.

Use [support links](../reference/evidence.md#support-links) for the exact calculation, execution or theorem the argument depends on. Link a result at the behavior only when every check needs it. State where the mapping depends on a review or assumption. A search over a few amounts cannot establish that the reduction works for every amount.

## Run and assess one check

The [withdrawal tutorial](../tutorials/first-check.md) runs this sequence in a temporary workspace. Preview writes before replacing shared results.

```sh
address=queue/withdrawals/claim/unlock
bin/dossier --root "$workspace" check "$address" --dry-run
bin/dossier --root "$workspace" check "$address"
bin/dossier --root "$workspace" catalog "$address" --json
```

Inspect the [outcome](../reference/results.md#outcomes) and its decisive path. An unassessed check can exit 2 after a complete search. Reproduce the boundary against the implementation. When the evidence supports the comparison, [record the assessment](review.md#renew-one-assessment). Verify the proposition as well as the check. Read each sentence again after a refutation.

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

Finish by reading the behavior as someone who only has the saved dossier. [Review](review.md) should be able to distinguish the supported answer, a contrary result and an unresolved assertion without opening a native specification.
