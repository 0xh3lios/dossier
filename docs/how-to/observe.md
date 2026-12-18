# Establish an operational starting state

The balance a queue reports can include funds already promised to someone else. To establish what one claimant could receive, reconstruct the relevant balances, commitments and authority at the same checkpoint. Tell [Observe](../../skills/observe/SKILL.md) whether to reproduce a saved observation or collect a new one.

[Documentation](../README.md) · [Snapshot fields](../reference/records.md#snapshots) · [Source references](sources.md)

> Reconstruct the queue’s available balance and the amount due on this claim at the last recorded block. Use the retained calls and decoder. Show the shortfall in base units and trace the result to the Spock input. Leave saved checks unchanged.

Ask for three things side by side. What did the call return, what did the project compute from it, and which value did the model actually use? If the calls come from different blocks, ask which missing read would establish a common starting state. Dossier validates declared identities and stages inputs for Spock. The project owns data collection.

## Fix the observation boundary

For an onchain check, record the network, finalized block number and hash, timestamp, deployment address and implementation revision. Include the caller when permissions affect a read. Preserve raw call inputs, outputs, failures and the decoder under the project’s existing evidence directory.

Declare the installation once under `deployments` or point `deploymentFiles` to a [shared deployment record](../reference/records.md#deployments). Set `snapshot.deployment` to that ID. For other contracts read at the same block, list their deployment IDs and addresses in `block.peers`. Reconcile the raw responses against that block before treating them as one observation.

For separate chains, retain each checkpoint and describe the messages outstanding between them. A destination read taken later can include a delivery absent from the source observation. Keep any required ordering assumption explicit.

## Reconcile incomplete readings

Suppose a queue reports a token balance of 120 units and a claim of 100. A reservation for another beneficiary has priority. The reservation getter failed. A successful balance read alone leaves two materially different possibilities.

| Assumed reservation | Available for this claim | Consequence |
| --- | --- | --- |
| 20 units | 100 units | This claim fits exactly. |
| 21 units | 99 units | Full payment would be one unit short. |

These are illustrative cases. Keep the failed call with the other observations. Ask the agent to identify the threshold before requesting more data.

> Establish whether the priority reservation exceeded 20 units at the same block. Check the accounting rule for any other deduction first. If the evidence cannot settle this, show me how the outcome changes on either side of the threshold. Keep those trials separate from the observation.

An independently justified bound can suffice. Under the stated rule, evidence that the reservation was at most 20 settles the funding condition for this claim even if the exact amount is unknown. The same bound may tell you too little about a second claim. Record the bound, its derivation and the property it supports. [Several starting states](../explanation/operational-state.md#unknown-values-define-several-possible-starts) may fit the same readings. Two example values alone establish no general bound.

If a call came from a later block, repeat it at the selected checkpoint or leave that value unresolved. If it failed because the caller lacked permission, preserve the failed result for that caller. A successful read through another address may establish storage while leaving the original caller unable to use it.

## Preserve the decision boundary

Take the second row. With 21 reserved, the queue has 99 base units available for a claim of 100. Compute that difference before converting anything for display. Test the decoder with reservations of 19, 20 and 21. Only the last should leave this claim underfunded.

For this one payment, the model can use a single flag, `funded`. Keep the amounts beside the answer so someone can check the calculation. This snapshot uses the assumed reservation of 21.

```json
{
  "kind": "illustrative",
  "asOf": "Immediately before the modeled claim",
  "source": "Constructed one-unit shortfall",
  "values": {
    "availableRaw": "99",
    "claimRaw": "100",
    "funded": false
  }
}
```

Bind only booleans or safe integers. For larger quantities keep decimal strings in the raw record. Prove or test the reduction required by the property. If the model admits competing debits, `funded` alone may lose the [distinction that determines the next step](../explanation/evidence.md#reduction-can-erase-the-deciding-case).

## Bind the check

A measured answer needs a successful reading or a justified bound. For that case use `kind: "recorded"`, the actual observation time, provenance, deployment and block. Retain the evidence behind the calculation. Leave the illustrative alternatives separate.

For the queue, add the following fields to a check whose model declares `FUNDED`. The files here are paths to replace with your own recorded inputs. Each key in `bind` names a model constant. Its value names a field under the snapshot’s `values`.

```json
{
  "scope": "operational",
  "snapshot": "observations/queue/block-123/snapshot.json",
  "bind": { "FUNDED": "funded" },
  "evidence": [
    "observations/queue/block-123/reads.json",
    "observations/queue/decode.mjs"
  ],
  "implementationEvidence": ["test/WithdrawalQueue.t.sol"]
}
```

Dossier adds a derived model to the staged specification. Keep the name `dossier_snapshot` free. A constant that never affects a transition or property adds no constraint. In a disposable copy, move the reservation from 21 to 20 and recompute the input. Check that the initializer uses the new value and that the model admits the newly affordable payment under the same remaining conditions.

### Reuse one mapping

When several checks use the same initializer and constants, put their shared `bind` map and expected `init` in a [mapping file](../reference/records.md#shared-mappings). Select that file on each check. Keep each observation and its replay with the checkpoint they describe.

For example, the [oracle checks](../../examples/osm/dossiers/osm/dossier.json) bind both prices, validity flags, permissions, update status and clock values through [one mapping](../../examples/osm/dossiers/osm/starts/checkpoint.json). The following fields are enough to select those inputs and replay the getters for a search from the recorded block.

```json
{
  "snapshot": "observations/checkpoint.json",
  "mapping": "dossiers/osm/starts/checkpoint.json",
  "startTrace": "observations/peek.jsonl"
}
```

Trace one value through to the actual start. In this example, the `CURRENT` binding reads `values.current`. The [initializer](../../examples/osm/dossiers/osm/spock/osm.spock#L38-L52) uses that constant as the current price. A [different initializer](../../examples/osm/dossiers/osm/spock/osm.spock#L56-L77) calls the same constructor but then replaces the price. Constant values alone would miss the difference.

Ask for the [starting evidence](../reference/results.md#starting-evidence) on the check. Compare `start.expectedInit` with `result.native.init`. Read `start.defaults` for unbound constants. Distinguish deliberate model parameters from missing measurements. For each relevant unknown, show the alternatives the model admits or explain the resulting limit on the answer.

### Test the starting readings

The [bundled oracle](../../examples/osm/observations/README.md) shows how to check the link from a recorded value to a state the model can actually start in. Trace its [raw calls](../../examples/osm/observations/reads.json) through the [decoder](../../examples/osm/observations/decode.mjs) to the [snapshot](../../examples/osm/observations/checkpoint.json).

Use `startTrace` for a single state with no action, preferably derived from an independent reading. The [getter observations](../../examples/osm/observations/peek.jsonl) supply seven fields. A match leaves the clock outside the trace. Read `start.compatibility` alongside the primary verdict. On a mismatch, inspect `start.issues` and the available replay before using the result. Do not discard a conflicting measurement merely to obtain a match.

When comparing a sequence of observations, select `mode: "trace"` and point `trace` to a Spock JSON Lines file. Omit unmeasured fields. Omit `startTrace` in this mode. Without either inline or shared bindings, the snapshot supplies provenance only. A match can leave multiple possible reconstructions.

### Check a reconstructed sequence

For a trace match, ask Observe for a short table of the fields measured on each line and the fields supplied by the model. In the [oracle example](../../examples/osm/observations/README.md), the [trace](../../examples/osm/observations/peek.jsonl) contains one partial observation. The current and staged values come from getters. The action that staged the next sample is absent. Match each conclusion to a recorded field or a modeled inference.

A match can support the recorded reads while leaving the sequence of prior updates unknown. If the trace diverges, start at the first unmatched line. Compare the caller, units, ordering and any omitted calls against the raw input before changing the model. Preserve the conflicting reading. Dropping it would change the evidence you set out to reconcile.

## Verify the measurement separately

Reproducing a measurement can end with a report. When saving a new operational check, run `check` at its address. Inspect the observation and deployment owners with `catalog <address> --json`. Compare the projection with an independent measurement where possible, such as a getter and storage at the same block. Repeating a calculation on one data source tests reproducibility alone.

Keep raw values in exact units. If the host derives an amount, compare the saved output with the inputs before [recording the calculation](prove.md#reproduce-the-calculation-and-calls). A one-unit change can disappear in a floating-point conversion. When the next step can change a calculation’s inputs, keep the dependency in the model or limit the conclusion to the tested sequence.

[Record the operational assessment](review.md#renew-one-assessment) only after the identity, derivation and model inputs agree. State which actions remain hypothetical. If a later checkpoint must coexist with this one, give it a separate snapshot path and check ID. Reusing the ID replaces the saved result on the next run.

## Refresh a checkpoint without changing the question

Ask the agent for a comparison of the old and new checkpoint identities, selected values and outstanding obligations. Check for changes to the implementation, caller roles and timing rules before carrying over the old interpretation. If only the observation changes, reuse the same property and [review the new evidence](review.md). If the rule also changes, isolate that difference in a separate comparison.

A previous result can stay current for its original block indefinitely. When reporting present conditions, name the most recent checkpoint actually reviewed and the intervening events still to be checked.
