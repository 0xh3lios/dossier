# Review what still applies

Suppose an oracle upgrade makes a price read revert while updates are stopped. The earlier investigation distinguished a valid price from one marked invalid. A caller that receives no price at all can follow a third path. Identify which conclusions about the earlier implementation still apply to the upgrade.

[Read the original comparison](explore.md#inspect-the-oracle-comparison) · [Result states](../reference/results.md) · [Review skill](../../skills/review/SKILL.md)

> Review the quote withdrawal decision after a change to the reader guard. Use the saved evidence first. Identify which statements survive, which must be withdrawn and the smallest new test that would resolve each uncertainty.

## Review what a reader could rely on

Before opening the result list, read the behavior and the implementation. Write down what someone making this decision could reasonably rely on. A reader comparing prices may already be assuming that the call succeeds. Compare your list with the propositions and look for a sentence that could become false even if every current check passed.

| Reader’s inference | Review obligation |
| --- | --- |
| The user can perform the action. | Distinguish permission, timing, available funds, external calls and an actual success. |
| Refusal leaves the balance intact. | Admit a refused attempt. Compare all relevant fields, including writes in a caller or callee, before and after rollback. |
| A retry can resolve the request. | Find a feasible sequence from the same claim. Confirm who still has to act. |
| The funds always suffice. | Check every relevant debit, rounding case and competing use covered by the quantifier. |
| A change to the rules explains an observed outcome. | Confirm the deployment and revision, evidence of the event and competing explanations. |

Give each independent conclusion a [stable statement](author.md#give-each-claim-the-evidence-it-needs). A single narrow claim can have sufficient evidence. An invariant, a step property and three witnesses can still leave its converse open. Record the unresolved part as a `gap` or remaining coverage item.

## Inspect the evidence in its own terms

- **Code & verification.** Open the cited source and the independent execution test. For [Certora](verification.md), confirm the dossier owns the CVL and supporting inputs. Check the selected build, method set, revert handling, assumptions, sanity checks and any invariant prerequisites. Match each assertion to the proposition. A borrowed report remains a reference.
- **Models & proofs.** Identify the state and operation, then the environment that invokes it. Read the initializer, actual choices, stopping condition, bounds and property. A static call needs a witness before you can say the order occurred. For [Lean](prove.md), inspect the declaration, assumptions, axiom basis and mapping to the claim.
- **Operations.** Match the installation, block and raw data. Recompute the decisive quantity. Check the values the initializer actually retained, omitted inputs and the scope of any replay. A recorded starting point can still lead to several futures.

A citation’s role matters. A concrete example can illustrate an implementation claim and a model can challenge a stronger one. If a proposition depends on another premise the tool never checked, make it explicit. Distinguish the **recorded outcome** from the **current judgment** that it applies.

## Test the executable account

If the change affects a shared operation, try a sequence the author did not demonstrate. In the oracle, stop updates, try to read, restart and read again. Keep the caller fixed. Can another agent run that sequence using the existing operations? For a worked accounting example, [release part of a balance and pay twice](compose.md).

- A new initial amount, schedule or property can answer a new question. A second ledger or a copied guard raises a maintenance question. Which definition owns the rule and which checks reopen when it changes?
- Follow caller identity, units and amounts through the actual operations. Look for a sample value embedded in a guard, an assumed permission, a missing refusal or a step inserted inside an atomic transaction. Compare intermediate states and returns with a separate implementation run.
- A faithful calculation for one amount settles that case. A search over a few amounts may still miss a rounding boundary. Ask which executions a reduction excludes or adds and whether that changes the conclusion.

Review the [coverage goal](author.md#maintain-a-coverage-goal) against the interface. Keep missing operations, incompatible representations and untested boundaries visible even when all saved checks pass. A focused question can end as soon as the evidence answers it.

## Locate the affected records

These read-only lookups trace a citation to a decision in the bundled oracle **before** the hypothetical upgrade. In your project the agent follows the paths and addresses returned by `related`.

```sh
bin/dossier --root examples/osm related file:src/osm.sol
bin/dossier --root examples/osm related osm/operations/stop
bin/dossier --root examples/osm impact osm/operations/stop
bin/dossier --root examples/osm catalog investigations/withdraw
bin/dossier --root examples/osm verify investigations/withdraw
```

Follow `osm/operations/stop` to the incoming `baseline` link from `investigations/withdraw`. In the supplied example, stopping updates leaves a valid quote. The invalidation property is `violated`, the result is `current` and both assessments are `linked`. The last command exits 1 because the counterexample still applies.

Suppose a new guard now rejects the reader while the oracle is stopped. With the model unchanged, the counterexample can remain `current` while `implementation` changes to `review`. The historical observation can stay `linked`. Look for the investigation ID in `impact --json` under `withdrawnFindings`. Verify the **whole investigation**. A withdrawn finding makes that selection exit 2, even if another check still stands.

Inspect changes outside cited ranges, especially modifiers, imports and inherited code. Use `sources <id>` for [external pins](sources.md). Follow changed guidance to its direct users. A current index only describes lookup data.

## Decide what survives

| Change | Evidence to inspect | Work to repeat |
| --- | --- | --- |
| Source, execution test or revision | Guards, state writes, return values and reverts | Reproduce the changed branch and review implementation correspondence |
| CVL, helper, selected case or build premise | Retained native inputs, effective configuration, filtered signatures and assumptions | Review the changed obligation. Reproduce and [retain the selected verification](verification.md#retain-the-run) from the owned project. |
| Shared operation or its description | Native inputs, component, callers and dependent environments | Refresh [the compiler inventory](../reference/models.md#compiler-inventory) after executable edits. Rerun affected checks. A description-only edit needs an editorial review. |
| Installation, block provenance or raw measurements | Address, block identity, original reads and decoder | Reconcile the operational assessment even if bound values are identical |
| `startTrace` alone | Latest getters, recorded fields, compatibility and any `start.issues` | Reproduce the input, rerun the check for fresh replay evidence and review operation. The primary result and implementation review can still apply. |
| Model, imports, extension, primary trace, run settings or bound values | Executable inputs, search boundary and previous trace | Rerun affected checks and review the new results |
| Behavior, proposition, assumptions or guidance | The meaning of the assertion and each dependent interpretation | Reassess the changed interpretation and any affected decision |
| Investigation objective or comparison | The decision, alternatives, references and actual outcomes | Reconsider the finding against the current comparison |

For a shared mapping, inspect `related file:<path>` for every dependent check. Compare its declared initializer with the one Spock used. Follow the selected values through the initializer, including any changes after construction. Inspect `groupIssues` on dependent investigations. A matched `sameBindings` group can still differ in model rules. [Compare the variants](explore.md#find-a-model-worth-reusing) before carrying over a conclusion.

For the getter change, try each getter independently after the stop. One can revert while another returns the same stored price. Compare each result with the model’s rule for that getter. Testing every call can confirm the discrepancy. Before renewing the assessment, reconcile the rule with the revised guard or explicitly restrict the claim to the earlier implementation.

A read-only review can stop here. Report the surviving conclusion, the call that distinguishes the revisions and the rule that needs attention. The following steps describe how to test and record a correction.

Read `applicability.implementation`, `applicability.operation` and `applicability.reasoning` separately. Follow each [support link](../reference/evidence.md#support-links) to its assumptions and current receipt. A missing layer supplies no support. Report changed inputs, surviving evidence and the smallest independent test needed to resolve each discrepancy. A review can end here.

## Challenge the proposed correction

Suppose the agent proposes this update to the finding.

> The new guard blocks reads while stopped. The historical quote withdrawal problem is resolved.

Ask for a narrower account before saving anything.

> Show which caller and which getter the new guard affects. Compare a returned valid quote, a returned invalid flag and a revert. Identify the observation that distinguishes each case. Explain what the original property would report for a revert.

The [oracle invariant](../../examples/osm/dossiers/osm/spock/osm.spock#L320-L329) requires a completed request to succeed and leave the oracle stopped. The reader’s next `peek()` must return a quote with a false validity flag. The branch with no quote returned fails that requirement. A new guard can prevent a successful read and still leave the original proposition false. Changing the title to “the reader cannot use the quote” would also change the question.

Exercise the revised getter with the existing caller and both stopped and running states. Record the precise return or error. If callers handle a revert differently from an invalid flag, add a separate property for the effect on the consumer. Keep the earlier finding tied to its original revision.

## Renew one assessment

For an authorized update, reconcile the implementation or measurement first. If executable inputs changed, run `check <address>`. Check the full trace and verify that a refused action remains reachable. Running `check` on an investigation or one of its checks also refreshes the referenced checks.

This command records a judgment about a **Spock check**. Review a CVL rule at its native declaration and retain its own report. Record only the layer supported by the review. Set `workspace` to the project root, `address` to one exact check and `basis` to your explanation of the evidence. Include the revision or checkpoint, the independent test, the decisive observation and its limits.

```sh
bin/dossier --root "$workspace" assess "$address" --layer implementation --basis "$basis"
bin/dossier --root "$workspace" verify "$address"
```

For a separately reviewed measurement, supply its own explanation and use `--layer operation`. For a theorem, calculation or execution, [check the record](prove.md) and use `--layer reasoning` to explain why the reviewed relationship still holds. Omitting `--layer` applies one explanation to every required layer. Dossier requires a current, conclusive result. It stores your reasoning and cannot determine whether that reasoning is correct.

## Recover an incomplete refresh

One operation can involve several result files. If the agent reports an interruption, a timeout or an unexpected exit, ask for the selected addresses and the status of **each** file before repeating the operation.

1. Compare the earlier preview with the current `catalog`. Check the saved run times, inputs and outcomes. A batch can include earlier results alongside newly written ones.
2. For an `error`, resolve the reported input or tool problem. For `inconclusive`, identify the unmet requirement or bound. Preserve any useful path as a lead while leaving the property open.
3. Preview the smallest affected selection again. A shared reference may be included even when you select one investigation check. If a new bound or model is necessary, explain how it changes the question before replacing earlier evidence.
4. Verify every affected check and the decision as a whole. A mix of run times alone says little about compatibility. Compare the actual checkpoints and assumptions.

To reproduce a prior decision, use its original inputs and receipts together in a separate checkout or [frozen bundle](investigate.md#freeze-a-comparison). Copying an old result into the revised project leaves its dependencies unresolved.

## Revisit the decision

Run `impact` again and verify every affected investigation as a whole. If `conclusionStale` is true, the catalog withholds the earlier finding. Read the objective and compare the alternatives again, including the assumptions needed for any progress guarantee. A new `comparison` digest can exist while `conclusionStale` is still true. Confirm that `catalog investigations/<id> --json` shows the intended `conclusion` before quoting or exporting it.

[Retain a fresh finding](investigate.md#keep-a-comparison) only when the evidence supports it. Give the reader the current answer, where it applies, the strongest contrary evidence and any open work.
