---
name: observe
description: Reconstruct or refresh conditions at a deployment and check how measurements constrain a model’s starting state. Use for checkpoint, provenance or binding questions.
---

# Establish a starting state

Identify the proposition and the facts that must hold together for it to apply. Reproducing a checkpoint, collecting a new one, assessing a model and carrying out an intervention are separate tasks. Use the host’s collection workflow for new measurements.

## Fix the observation boundary

Run `bin/dossier --root "$workspace" <command>` from the plugin root two levels above this skill with the absolute host path. Read host instructions, `guidance` and `catalog <address> --json` for identities, units and clock conventions. Follow `related file:<workspace-relative-path>` to consumers. Open the [snapshot and retained evidence](../../docs/how-to/observe.md). A catalog view may show only the selected bindings.

Use the owning [proposition](../../docs/reference/propositions.md) and relevant [coverage goal](../../docs/reference/records.md#coverage-goals) to choose measurements. Confirm which implementation was active, especially behind a proxy. A [verified rule](../../docs/reference/certora.md) can describe a build while leaving the actual grant, balance or caller unknown. Use `relationships <participant-key>` to trace configuration. Resolve the identities before inferring authority.

Reference [host records](../../docs/how-to/sources.md) directly. Reuse `deploymentFiles` for shared identities or inline `deployments` for identities owned by the dossier. Keep raw observations and decoders with the host and cite them in `evidence`. Keep code and execution tests distinct in `sources` and `implementationEvidence`. Preserve previous checkpoints. Mark constructed examples `illustrative`.

For a chain, retain network, installation, block number and hash, time, caller, call inputs and outputs. Include other observed deployments at that block in `block.peers`. Across chains, give each observation its own checkpoint and identify pending work.

## Follow one quantity into the model

Trace a value that could reverse the decision from raw response through unit conversion, derivation, binding and initial state. Then inspect other relevant quantities the same way. Distinguish measured, derived, assumed, defaulted, unknown and deliberately free inputs.

- **Arithmetic.** Preserve large integers as decimal strings. [Reconcile keys and totals](../../docs/explanation/reconciliation.md) with exact host arithmetic. Check signs, intermediate ranges, casts and rounding. Try one raw unit on either side of the threshold. A missing row can leave the sum unchanged. Two calculations from one source can share its error.
- **Projection.** Bind only booleans and safe integers. Read [wide trace integers](../../docs/reference/results.md#outcomes) with `integerPaths` and exact decimal arithmetic. Inspect `evidence <address>` for a calculation or Lean theorem. Check its premises against this checkpoint. Evaluating one input establishes a calculation. A proof can justify a reduction but cannot supply a measurement.
- **Initializer.** Use `models <owner> --structure` for the component and environment and `models <address>` for the native model. Check for overwritten fields. When useful, perturb one decisive input in a disposable trial and confirm the expected state or branch changes. Explain how a different representation affects [reuse](../../docs/explanation/reuse.md). Return missing semantics to [Author](../author/SKILL.md).

Share a [mapping](../../docs/reference/records.md#shared-mappings) in `starts/` when several checks use one projection. For independent starting fields use `startTrace`. Inspect `start.issues`, `start.compatibility` and initialized values. A match with partial readings allows at least one start. Others may fit and an earlier search may have missed it. A trace with no bindings uses its snapshot only for provenance. Withhold an operational conclusion on mismatch even if the property holds.

## Report what the evidence changes

Use the [evidence vocabulary](../../docs/how-to/write.md#voice-and-evidence). Name the checkpoint and decisive observed fact first. Give the consequence, its derivation and what remains unknown. Mark a later action as hypothetical even if executed on a fork. If several starts fit, show how the answer changes and identify the next measurement. A measured grant alone says nothing about willingness to act.

Inspect `catalog` and `impact`. Reproduction alone leaves saved checks and assessments untouched. A revised measurement can reopen only the operational review. Changing a bound value or primary trace requires a new run. Changing only `startTrace` requires fresh compatibility evidence while the primary verdict can stand. Review projection changes at their consumers. For authorized renewal use `assess <exact-check> --layer operation --basis "…"` after checking identity, reproducibility, effective start and limits.
