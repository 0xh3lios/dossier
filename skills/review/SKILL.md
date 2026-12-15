---
name: review
description: Review whether the evidence supports each material claim in a Dossier. Check coverage and reuse, challenge a Lean theorem’s application or reassess answers after a change to code, observations, calculations, proof inputs or assumptions.
---

# Review an existing basis

Run `bin/dossier --root "$workspace" <command>` from the plugin root two directories above this skill. Use the host's absolute path. Begin read-only with `guidance`.

## Derive the claims before reading the verdicts

For a [coverage review](../../docs/how-to/review.md#review-what-a-reader-could-rely-on), read the interface, source and behavior prose first. List the promises a reader could act on without using the existing checks as the list. Then match each to the actual property, admitted starts, actions, assumptions, witnesses, outcome and applicable evidence. Which sentence could be false while every saved check still passes?

Challenge a converse or an adverse order, caller or one-unit boundary where it matters. Look for missing refusals, rollback or unchanged state. A refusal witness identifies one path. A guarantee about every refusal needs a property over all relevant attempts. Compare the title with the direction and quantifier actually tested. Permission, successful execution, continued availability and guaranteed progress can have different answers.

Report which claims are established within bounds, refuted, inferred, assumed or unresolved. Identify a missing independent check or a narrower sentence when an implication matters. Several native properties can support one proposition with a single run verdict. Keep a single check when it answers the whole scoped question. Record concrete gaps in `coverageGoal.remaining` only during authorized maintenance. For a focused change, apply this comparison to the affected claims.

When a change affects dossier membership or organization, run `navigation --check` and compare the [reading outline](../../docs/how-to/workspace.md#curate-the-dossier-outline) with the intended collection. Try finding the behavior by subject and following its evidence. Report gaps in placement separately from gaps in the evidence.

## Inspect the evidence and scope

Follow [declared links](../../docs/how-to/explore.md#find-a-record-and-follow-its-links) from a changed file with `related file:<path>` or from a record with `related <address>`. Read `catalog <address> --json`, then `impact [address]` and `verify [address]` for the [state of the evidence](../../docs/how-to/review.md). A current index can contain stale results.

Read the [coverage goal](../../docs/how-to/author.md#maintain-a-coverage-goal) on the whole dossier or section. Look for a new operation, state distinction or dependency absent from the inventory. Flag previously settled items whose evidence no longer applies, even if every listed behavior still has a check. During authorized maintenance, reopen those items and retire only gaps resolved by evidence. Keep the goal separate from verification status.

For a **full dossier**, choose an unfamiliar sequence of two or three documented operations. Could a fresh agent [execute them together](../../docs/how-to/compose.md) by changing the start, action selection or property alone? Follow `models [address]` into the native definitions and imports. Trace identities, balances and guards through the sequence. Use a disposable copy for any trial. Identify where a reader would have to rebuild state or reconcile parallel definitions. If one shared operation changed, name the affected callers, checks and conclusions.

Compare the path with an independent implementation exercise. Look for hardcoded samples in reusable operations, assumed permissions, missing refusals, unintended interleavings and incomplete rollback. Check units, rounding and overflow. Exact arithmetic for one payment leaves the other amounts open. Test whether a reduction erases a deciding case or admits an impossible path. A passing run and a linked assessment support only their stated scope.

Check [which starts the property covers](../../docs/reference/spock.md#reachability-across-starting-states). Challenge a setup choice that weakens the claim or consumes a step in the horizon. Try the last allowed step and one more. Inspect enabled successors even where `terminal` holds. Read a concrete trace at the largest supported amount and compare the reported fields with the exact host calculation.

Read the titles together using the [writing guide](../../docs/how-to/write.md). Confirm that an investigation title survives withdrawal of its finding.

Check each [condition](../../docs/reference/records.md#conditions) against the linked behaviors and any named Spock predicates. Look for two states that meet the description but permit different actions. For [comparison groups](../../docs/reference/records.md#comparison-groups), compare the actual constants, permissions, schedules and properties. Use `compare <exact-check> --with <exact-check>` on saved checks and inspect `groupIssues`. Even a matched `sameBindings` group can differ in admitted starts, available moves or stopping conditions.

Follow a changed [mapping](../../docs/reference/records.md#shared-mappings) with `related file:<path>`. Check `start.issues`, expected and actual initializer, defaults, compatibility and material unknowns against the original question. Inspect the initial fields themselves. If a property still holds after the model loses the measured starting state, withhold operational conclusions. A changed `startTrace` alone requires a fresh replay and operational review. Preserve the primary result and implementation judgment where still valid.

Separate executable inputs from [source identity](../../docs/how-to/sources.md) and observation support. Check `sources` for missing or mismatched pins. Follow `related file:@id/path` without a line range. Confirm the repository, commit, path and whole-file digest. Never substitute the latest checkout or a different cache entry for a missing revision.

Trace each material [relationship](../../docs/reference/records.md#directed-relationships) in both directions with `relationships <participant-key>`. Check the caller, effective permission, recipient and evidence for the condition at the stated revision or checkpoint. Challenge a direct call inferred from an accounting effect and a guaranteed execution inferred from a grant. Review related propositions separately.

## Challenge the supporting argument

Follow each `support` link with `evidence <address> --json`. Read the exact statement, premises, limits, changed inputs and consumers. Compare them with the claimed use. In a disposable copy, challenge a premise while leaving the model untouched.

- For a [Lean proof](../../docs/how-to/prove.md), read the declaration’s actual type and axiom basis. Check the defining module, imported definitions and toolchain pin. A successful build alone cannot establish the intended statement. Keep incomplete proofs and unavailable evidence open.
- For a [reduction](../../docs/explanation/lean.md#a-smaller-model-needs-a-reason), check the starting states, permitted transitions and direction of the claim. Reconstruct concrete witnesses. A theorem about translated definitions still depends on the translation. Check the generator and source revision separately.
- For a host calculation or execution, compare the cited inputs, method and saved output. Identify the revision, units, tested boundary and whether the run was synthetic or historical. A failed replay requires review.
- Read the link’s `basis`. A reviewed mapping, agreement on selected cases and an assumed correspondence carry different weight. State any remaining premise when applying the theorem to a Spock action or source implementation.

Read `freshness` and each layer of `applicability`. Changed supporting evidence can reopen `reasoning` while the Spock result, `implementation` and `operation` remain current. A changed bound constant, primary trace or property needs a new run.

Compare the objective, actual code and evidence, initial conditions, assumptions and property with the prior result. Inspect the diff beyond cited ranges for changed guards, imports and omitted behavior. Check `guidance <id>` for direct users, owner and review triggers. A changed [shared entry](../../docs/how-to/guidance.md) can affect an interpretation even if no executable rule changed.

Run `verify investigations/<id>` for the whole decision. A referenced check can exit 0 while the investigation exits 2 for a withdrawn finding. Read individual rows. A violation can still be useful evidence. Identify what remains usable at the original checkpoint and what must be withheld.

When source and model disagree, include both steps in the review recommendation. Specify an independent exercise of the revised behavior and the exact native rule or binding to reconcile before rerunning and renewing the assessment. Keep the conclusion withdrawn until its basis is reviewed.

Inspect [editorial changes](../../docs/how-to/workspace.md#revise-existing-records) as well. An original question is optional provenance. If it changes the intended scope, flag the missing change to the objective or assumptions even if results are current.

When reviewing an executable change, use [`lint <address>`](../../docs/reference/spock.md#model-diagnostics) to find unexercised branches. Distinguish deliberate exclusions from missing cases. A coverage warning can coexist with a valid narrow result. For model-based tests, compare the actual driver, sampled inputs and returned fields with the claim.

Use [`replay <address>`](../../docs/reference/cli.md#reproducing-a-saved-outcome) to reproduce a saved Spock answer without replacing it. A reproduced refutation is still a refutation. Check applicability independently, including dated inputs. Replay does not rerun a Lean proof or a host implementation.

## Renew only the affected work

A review request alone does not renew anything. For authorized maintenance, preserve still-reproducible prior answers before editing. Recover earlier inputs from a frozen copy or history if the workspace has already changed. Reconcile the changed source or collect fresh observations. Rerun only affected checks. Both `check investigations/<id>` and `investigate <id>` replace referenced results too. Renew just the supported review with `assess <exact-check> --layer implementation --basis "…"` or `--layer operation`. For a stale fact, repeat the proof or host exercise through [Author](../author/SKILL.md). For a changed application of a current fact, review the link with `--layer reasoning`. Withhold dependent findings until the premises and links hold again. An unchanged model needs no rerun for a citation change alone. Recheck `impact` and `verify`. Reconsider withdrawn conclusions separately.

Report results, applicability, coverage gaps and affected investigations, including contrary evidence. Name the observed installation, checkpoint and decisive starting values explicitly. State which revision they describe, which transition is hypothetical and what was never observed. Leave unresolved links open.
