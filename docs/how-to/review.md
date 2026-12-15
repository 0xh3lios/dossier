# Review a change

[Documentation](../README.md) · [Evidence semantics](../explanation/evidence.md) · [Result fields](../reference/results.md)

For a complete module, [identify the claims](#review-what-a-reader-could-rely-on) before testing the handoff. For a change, give [Review](../../skills/review/SKILL.md) the diff and the last answer someone relied on.

> Review the new reader guard against our saved quote withdrawal decision. Which parts still hold, which findings need to be reconsidered and what is the smallest test that would settle the discrepancy? Leave results and assessments untouched.

Look for separate judgments about the model, code, checkpoint and decision. If a decision needs to remain reproducible, [freeze it](investigate.md#freeze-a-comparison) before editing. If the inputs have already changed, recover the old revision in a separate checkout.

If membership changed, check the [reading outline](workspace.md#curate-the-dossier-outline) with `navigation --check`. Try finding the new mechanism without using its file path. Report a misplaced dossier separately from a claim that lacks support.

## Review what a reader could rely on

Read the implementation, interface and behavior description first. Include refusals, unchanged fields and implied commitments. Derive the decision a reader might take from each sentence. Then open the checks. A useful challenge is to find a sentence that could be false even if all the listed results hold.

1. Compare each material sentence with the actual native property. Check its direction, quantifier, starting states, action choices, clock and horizon. Does the modeled refusal reach the call? Could an authorized caller still fail? Would reversing the order change the result?
2. Follow any supporting proof, calculation, concrete run or observation to its premises. Try the adjacent boundary or an adverse schedule. A single refused call demonstrates possibility. To establish what happens on every refusal, inspect the property over the full set of admitted attempts.
3. Identify what the evidence establishes or refutes within bounds. Distinguish inferences, assumptions and open questions. Keep each supported answer, including a narrow rule settled by a single check. For unsupported wording, propose the smaller claim, a separate check or a concrete gap in the owner’s goal.

For example, a transfer can be possible while an operator can also leave it unpaid. A passing transfer witness and a current implementation review can support the former. A promise of payment needs its own evidence about schedules and progress. [Compare the pool results](compose.md#give-the-two-answers-separate-addresses) for a case where two answers differ under identical starting conditions.

## Test the executable account

Pick a sequence the author did not demonstrate. For example, [release part of a balance and pay twice](compose.md). Give the next agent the workspace and ask for the amount left after each call. Check what they had to write.

- A new initial amount, schedule or property can answer a new question. A second ledger or a copied guard raises a maintenance question. Which definition owns the rule and which checks reopen when it changes?
- Follow caller identity, units and amounts through the actual operations. Look for a sample value embedded in a guard, an assumed permission, a missing refusal or a step inserted inside an atomic transaction. Compare intermediate states and returns with a separate implementation run.
- A faithful calculation for one amount settles that case. A search over a few amounts may still miss a rounding boundary. Ask which executions a reduction excludes or adds and whether that changes the conclusion.

Review the [coverage goal](author.md#maintain-a-coverage-goal) against the interface. Keep missing operations, incompatible representations and untested boundaries visible even when all saved checks pass. A focused question can end as soon as the evidence answers it.

## Locate the affected records

These read-only lookups trace a citation to a decision in the bundled example. In your project the agent follows the paths and addresses returned by `related`.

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
| Source, local exercise or revision | Guards, state writes, return values and reverts | Reproduce the changed branch and review implementation correspondence |
| Installation, block provenance or raw measurements | Address, block identity, original reads and decoder | Reconcile the operational assessment even if bound values are identical |
| `startTrace` alone | Latest getters, recorded fields, compatibility and any `start.issues` | Reproduce the input, rerun the check for fresh replay evidence and review operation. The primary result and implementation review can still apply. |
| Model, imports, extension, primary trace, run settings or bound values | Executable inputs, search boundary and previous trace | Rerun affected checks and review the new results |
| Behavior, proposition, assumptions or guidance | The meaning of the assertion and each dependent interpretation | Reassess the changed interpretation and any affected decision |
| Investigation objective or comparison | The decision, alternatives, references and actual outcomes | Reconsider the finding against the current comparison |

For a shared mapping, inspect `related file:<path>` for every dependent check. Compare its declared initializer with the one Spock used. Follow the selected values through the initializer, including any changes after construction. Inspect `groupIssues` on dependent investigations. A matched `sameBindings` group can still differ in model rules. [Compare the variants](explore.md#find-a-model-worth-reusing) before carrying over a conclusion.

For the getter change, exercise each getter independently after the stop. Distinguish a revert from a successful read with a false validity flag. One getter can revert while another returns the same stored price.

Read `applicability.implementation`, `applicability.operation` and `applicability.reasoning` separately. Follow each [support link](../reference/evidence.md#support-links) to its assumptions and current receipt. A missing layer supplies no support. Report changed inputs, surviving evidence and the smallest independent exercise needed to resolve each discrepancy. A review can end here.

## Challenge the proposed correction

Suppose the agent proposes this update to the finding.

> The new guard blocks reads while stopped. The historical quote withdrawal problem is resolved.

Ask for a narrower account before saving anything.

> Show which caller and which getter the new guard affects. Compare a returned valid quote, a returned invalid flag and a revert. Identify the observation that distinguishes each case. Explain what the original property would report for a revert.

The [oracle invariant](../../examples/osm/dossiers/osm/spec/osm.spock#L320-L329) requires a completed request to succeed and leave the oracle stopped. The reader’s next `peek()` must return a quote with a false validity flag. The branch with no quote returned fails that requirement. A new guard can prevent a successful read and still leave the original proposition false. Changing the title to “the reader cannot use the quote” would also change the question.

Exercise the revised getter with the existing caller and both stopped and running states. Record the precise return or error. If callers handle a revert differently from an invalid flag, add a separate property for the effect on the consumer. Keep the earlier finding tied to its original revision.

## Renew one assessment

For an authorized update, reconcile the implementation or measurement first. If executable inputs changed, run `check <address>`. Check the full trace and verify that a refused action remains reachable. Running `check` on an investigation or one of its checks also refreshes the referenced checks.

Record only the layer supported by the review. Set `workspace` to the project root, `address` to one exact check and `basis` to your explanation of the evidence. Include the revision or checkpoint, the independent exercise, the decisive observation and its limits.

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
