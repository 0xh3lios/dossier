---
name: observe
description: Establish or refresh an operational checkpoint from host evidence. Reconcile exact quantities and their units, map measurements into existing Spock rules and test the effective starting state.
---

# Establish a defensible starting state

Run `bin/dossier --root "$workspace" <command>` from the plugin root two directories above this skill. Use the absolute host path. Read `guidance` and `catalog` for identities, units, authority and clock conventions. Trace an existing snapshot to its consumers with `related file:<workspace-relative-path>`. When reproducing a check, inspect `catalog <address> --json` and open the cited [snapshot and evidence](../../docs/how-to/observe.md). With bindings the catalog shows only the selected values.

Read the owning dossier or section’s [coverage goal](../../docs/reference/records.md#coverage-goals) when present. Identify the decision and which measurements could change it. Report which open item the checkpoint resolves and which assumptions still need evidence. Reproduce a checkpoint from retained raw data. A fresh observation needs the host's collection workflow. A missing value stays unknown. Label hypothetical snapshots `illustrative`.

Use the [evidence vocabulary](../../docs/how-to/write.md#voice-and-evidence). Name a report for the measurement and checkpoint. Write observed facts in the past tense. Label each derivation, approximation and hypothetical next step. Keep the original integer and unit available even when displaying a rounded value. Avoid inferring current control or willingness to act from historical authority.

Follow the [host's existing records](../../docs/how-to/sources.md). Use `deploymentFiles` to name shared JSON deployment records by stable ID. Use inline `deployments` for identities owned only by the dossier. Keep the original observation and its decoder with the host and reference them from `evidence`. Keep code and local implementation exercises separate in `sources` and `implementationEvidence`. Preserve one authoritative copy.

For a chain, record network, installation, block number and hash, time, caller, call inputs and outputs. Map additional deployments observed on the same network at that block to their addresses in `block.peers`. Across chains, justify each separate observation boundary and list pending work.

Use `relationships <participant-key>` to find which conditions depend on configuration. Match each endpoint to its actual identity at the checkpoint before interpreting a permission or a balance change. A static dependency alone cannot establish who acted.

Keep large raw integers as decimal strings. Reconcile the complete key inventory and units in the host’s exact arithmetic before binding only booleans or safe integers. Check signs, intermediate ranges, rounding and casts. Try one raw unit on either side of the decisive threshold. Distinguish a missing account from a measured zero and two calculations on the same data from independent measurements.

Compare trace fields to the raw amounts. For [wide trace integers](../../docs/reference/results.md#outcomes), follow `integerPaths` and use exact decimal arithmetic. A saved trace value can exceed the direct binding range. Rounding the measurement can reverse the answer.

Read `evidence <address>` for the applicable calculation or Lean theorem. A theorem can justify a projection. Only the measurement establishes the actual input. Treat a Lean evaluation of one input as a calculation. Verify its inputs and assumptions against this checkpoint. A local or fork execution of a later action remains hypothetical. When saving, preserve earlier checkpoints, retain the raw inputs and derivation, and follow [Author](../author/SKILL.md) for a reusable calculation. If the projection changes, check its consumers’ reasoning separately.

Use `models [address]` to find the existing representation. Treat a checkpoint as evidence about inputs to these rules. Trace each decisive value through its units, projection, bound constant and effective initial field. Distinguish measured, derived, assumed, defaulted, unknown and deliberately free values. Check for overwrites. In a disposable trial, perturb a material value and confirm that the relevant state or branch changes. If several starts fit, compare them or state the observation needed to distinguish them.

If the observation exposes a missing rule, identify the gap for [Author](../author/SKILL.md). If a different representation is necessary, document the mapping between states, the distinctions lost and the [limits on reuse](../../docs/explanation/reuse.md).

Reuse a [mapping](../../docs/reference/records.md#shared-mappings) when several checks share a projection. For a bound search with an independent starting observation, use `startTrace`. Inspect `start.issues`, `start.compatibility`, the recorded fields and the initialized values. A partial match admits at least one consistent start. It establishes neither uniqueness nor inclusion in an earlier search. Keep operational use open on mismatch, even if the main property holds.

Inspect the resulting `catalog` and `impact`. Report changed fields, exclusions and the next unresolved observation. A trace without bindings uses its snapshot only for provenance. If this work reveals a reusable interpretation or exception, update the [shared convention](../../docs/how-to/guidance.md) when in scope. Reproducing evidence alone leaves saved checks and assessments untouched. A revised measurement can require an operational review while the same model and implementation review stand. A changed bound value or primary trace needs a new run. Changing only `startTrace` requires fresh compatibility evidence while the primary verdict can stand. For authorized renewal use `assess <exact-check> --layer operation --basis "…"` after checking the starting state, deployment identity, reproducibility and limits.
