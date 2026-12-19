---
name: observe
description: Reconstruct or refresh conditions at a deployment and check how measurements constrain a model’s starting state. Use for checkpoint, provenance or binding questions.
---

# Establish a starting state

Identify the proposition and the facts that must hold together. Distinguish reading an archived checkpoint from collecting a new one or making a change to a deployment. Use the host’s collection workflow only when requested.

From the plugin root two levels above this skill, run `bin/dossier --root "$workspace" <command>` with the absolute host path. Read host instructions, relevant `guidance`, `catalog <address> --json` and the [original observation](../../docs/how-to/observe.md). Use `related file:<path>` to find consumers.

## Reconstruct conditions

Follow [operational reconstruction](../../methods/operational-reconstruction.md). For a specific uncertainty use `methods --skill observe --topic <topic>` and `methods <address>`. A [tactic](../../docs/how-to/methods.md) suggests a comparison. It cannot supply a measured value or authorize collection.

Match the installation, active implementation, [source revision](../../docs/how-to/sources.md), grant and effective caller. Keep raw observations, provenance and decoders with the host. Reuse `deploymentFiles` for shared identities or inline `deployments` at the owner. Cite measurements in `evidence`, implementation in `sources` and tests in `implementationEvidence`. Preserve previous checkpoints. Mark constructed examples `illustrative`.

For a chain retain network, block number and hash, time, caller, inputs and outputs. Include co-observed installations in `block.peers`. Keep each network’s checkpoint separate.

## Verify the effective start

Distinguish measured, derived, assumed, defaulted, unknown and deliberately free values. Preserve large integers as decimal strings. [Reconcile keys and totals](../../docs/explanation/reconciliation.md) exactly. Bind only booleans and safe integers. Read [wide trace integers](../../docs/reference/results.md#outcomes) with `integerPaths`.

Use `models <owner> --structure` and `models <address>` to inspect the initializer. Reuse [mappings](../../docs/reference/records.md#shared-mappings) in `starts/`. Check independent starting fields with `startTrace`. Inspect `start.issues`, `start.compatibility` and actual values. A partial match admits at least one reconstruction. A trace with no bindings uses the snapshot for provenance only. Withhold operational conclusions on mismatch. Return missing semantics to [Author](../author/SKILL.md).

## Report the consequence

Follow the [evidence vocabulary](../../docs/how-to/write.md#voice-and-evidence). Give the checkpoint, derivation, unknowns and conditional consequence. Inspect `impact`. Changing a bound value or primary trace requires a new run. A changed `startTrace` requires new compatibility evidence even if the primary verdict survives. For authorized renewal use `assess <exact-check> --layer operation --basis "…"` only after checking identity, reproduction and correspondence.
