---
name: investigate
description: Test a new Dossier question by changing a premise, order, intervention or property. Try it on shared operations and retain a comparison when requested.
---

# Investigate a new question

Identify the decision, the best answer already available and what could change it. Try the smallest remaining question without changing the standing record. A request to explain existing evidence belongs to [Explore](../explore/SKILL.md).

## Establish the baseline

From the plugin root two levels above this skill, run `bin/dossier --root "$workspace" <command>` with the host’s absolute path. Read `guidance` and search `--kind proposition` for claims or `--kind check` for native Spock selections. Follow `related <address>`, `catalog`, `impact` and `verify` to earlier decisions. If working from a [coverage goal](../../docs/reference/records.md#coverage-goals), name the gap the trial could resolve. A hypothetical action cannot fill a missing observation.

Use `models <owner> --structure` for [components and environments](../../docs/reference/models.md), `models <address>` for selections and `compare <exact-check> --with <exact-check>` for saved alternatives. Inspect definitions and imports. Distinguish [reusing operations from reusing an answer](../../docs/explanation/reuse.md). Look for a change to the initializer, schedule, action selection or property before writing new operations.

Check the premises that matter to this decision.

- For a [Solidity rule](../../docs/how-to/verification.md), compare the actual declaration, method set, build, caller, assumptions and prerequisites. Use `sources` for [source availability](../../docs/how-to/sources.md). Upstream reports are context. A new obligation belongs to [Author](../author/SKILL.md). A rule name or proposition ID cannot serve as a native Spock `baseline`.
- Follow `support` and `evidence <address> --json`. Test a [theorem’s premises](../../docs/explanation/lean.md) on each branch. A fee or competing debit can break a payment identity. Recompute exact values when timing or prior steps change them. Check the entire key in a finite table and leave missing combinations open. Try a one-unit difference where material.
- Trace `relationships <participant-key>` in both directions. Distinguish an observed grant from an assumed route. Keep hypothetical actors and schedules in the investigation.

## Change one premise

Follow the same state and identities through the alternatives. Preserve the caller at each boundary, ordering, intermediate writes and rollback. Reuse the ledger each operation actually touches. For an isolated inquiry, independent cross-check or justified reduction, a [standalone model](../../docs/tutorials/first-check.md) in a temporary workspace may suffice. Limit the conclusion to the effects it preserves.

Use native inheritance for variants. Separate changing an action from strengthening a property. Compare actual initial states, defaults, assumptions, `next`, terminal and deadlock settings, horizon and the exact property. Either branch can be hypothetical. For [comparison groups](../../docs/reference/records.md#comparison-groups), state the common premise and the change on each branch. To require the same measured inputs, select the shared snapshot and [mapping](../../docs/reference/records.md#shared-mappings) on each check and set `sameBindings: true` on the group. A baseline reference supplies no bindings.

Run `doctor` before a [trial](../../docs/how-to/investigate.md#run-an-unsaved-trial). Pass `trial - --json` an investigation with `title`, `objective` and at least one new check on stdin. Copy authored inputs from the manifest. Catalog rows have extra fields. Declare [shared assumptions](../../docs/how-to/guidance.md) when material. Put a temporary `extension` in a disposable copy and point `--root` there.

New trial results are model-only. References retain their own status. Read every row even on a nonzero exit. Inspect `groupIssues` and each check’s `start.issues`. A failed `startTrace` or a different initializer can invalidate an operational inference. A partial match establishes compatibility only. Compare decisive paths with independent implementation tests where available.

## Explain the difference

Use the [finding guide](../../docs/how-to/write.md#investigations-and-findings). Lead with the conditional answer. Give the reader the common start once, identify the first consequential difference and follow its effect to the decision. State any other differences. Keep the proposition beside its actual outcome. Distinguish a possible execution, a surviving option, inevitable progress and what an actor can force against others’ choices. Say what would reverse the conclusion.

## Preserve a decision when requested

Use [a saved comparison](../../docs/how-to/investigate.md#keep-a-comparison) with a durable `title` and a declarative `objective`. Preserve the request only as optional `question` provenance. Use `new investigation <id> --title "…" --objective "…"` and `--in <parent>` for a configured collection. Preserve earlier answers and preview `investigate <id> --dry-run`. Running the investigation replaces referenced results too.

Attach decision-wide `support` to the investigation and local premises to the affected check. Tie the finding to its exact current `comparison`. Review again after an objective change. For [independent replay](../../docs/how-to/investigate.md#freeze-a-comparison), use `freeze <id> --out <new-directory>` with an absolute destination outside the plugin and host. Inspect contents and notices before sharing. A freeze includes whole cited files, even for pinned ranges. Verify with `verify investigations/<id> --root <bundle>` and rerun on a copy.
