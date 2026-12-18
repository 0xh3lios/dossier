# A quote withdrawal decision at a recorded block

An operator wants to withdraw a price by stopping updates. A contract that reads the price may still receive the old value with a valid flag. Before advising the operator, establish what that contract could read at a particular block.

The Oracle Security Module (OSM) holds a **current** quote and a **staged** quote for the next update. A permitted address can read them. An authorized operator, called a *ward*, can stop updates or clear the quotes. In this example the operator and the reader are different addresses.

You’ll reconstruct the two quotes from [saved readings](../../examples/osm/observations/README.md), compare the operator’s choices from that same state and test what survives an error in one reading. The operator’s choices are hypothetical throughout.

Use a coding session with the Dossier plugin and [Node.js](../reference/cli.md#runtime). The [bundled OSM](../../examples/osm/README.md) contains everything needed for offline review. Send the prompts in order or run the expandable blocks in one shell from the plugin directory.

## 1. Recover the starting state

> Use Dossier’s operational review tutorial. Work in a new temporary copy of the bundled OSM example. Tell me its path. Use Observe to regenerate the checkpoint and trace from the saved reads and compare them with the supplied files. Leave all originals untouched. Identify the deployment, time, reader and operator.

<details>
<summary>Copy the example and compare the decoder outputs</summary>

```sh
workspace=$(mktemp -d "${TMPDIR:-/tmp}/dossier-observation.XXXXXXXX")
cp -R examples/osm/dossiers examples/osm/observations examples/osm/src "$workspace/"
obs="$workspace/observations"
node "$obs/decode.mjs" > "$workspace/decoded.json"
node "$obs/decode.mjs" --trace > "$workspace/decoded.jsonl"
diff "$obs/checkpoint.json" "$workspace/decoded.json"
diff "$obs/peek.jsonl" "$workspace/decoded.jsonl"
```

</details>

Both comparisons should produce no differences. If either fails, stop here and resolve the discrepancy before quoting the historical state.

Open the [checkpoint](../../examples/osm/observations/checkpoint.json). At Ethereum block 26,038,516 on 23 September 2026 at 06:53:11 UTC, PIP_SKY was running. The [saved calls](../../examples/osm/observations/reads.json) establish read permission through `bud` and the operator’s authority through `wards` for the selected addresses at that block.

> Trace the current price from the raw response and storage to the model. Show the calculation in integers. How would I know if the model had rounded away a difference?

| Price | Raw integer at 18 decimals | Model integer | USD per SKY |
| --- | ---: | ---: | ---: |
| Current | 71499988600000000 | 714999886 | 0.0714999886 |
| Staged | 72080000000000000 | 720800000 | 0.0720800000 |

The [decoder](../../examples/osm/observations/decode.mjs) reads the current value from the low 128 bits of storage slot 3 and the validity flag from the upper half. It compares the result with the permitted reader’s `peek()`. For each price it checks that division by 100,000,000 has zero remainder. One model unit represents 10⁻¹⁰ USD per SKY. A different checkpoint could fail that exactness check.

## 2. Separate the observation from the intervention

> Use Explore to inspect `osm/quotes/read/observed`. Which fields appear in the recorded trace? Did Spock match any operator action? Show me where the model gets its clock.

<details>
<summary>Read the saved trace and its field coverage</summary>

```sh
bin/dossier --root "$workspace" verify osm/quotes/read/observed --text
cat "$obs/peek.jsonl"
node -p 'require(process.argv[1]).result.report.coverage' \
  "$workspace/dossiers/osm/results/quotes/read/observed.json"
```

</details>

The [report](../../examples/osm/dossiers/osm/results/quotes/read/observed.json) says **`matches`**. It found a modeled state compatible with both prices, both validity flags, `reader`, `ward` and `stopped`. The list of observed actions is empty.

The model also knows the time, even though `now` and `zzz` are missing from the trace. Follow `mapping` in the [check definition](../../examples/osm/dossiers/osm/dossier.json) to the [binding map](../../examples/osm/dossiers/osm/starts/checkpoint.json). It supplies `NOW` and `ZZZ` to the [initializer](../../examples/osm/dossiers/osm/spock/osm.spock#L38-L52), which builds the starting state from those values.

The recorded fields and the model inputs do different jobs. If the agent describes a historical stop transaction, ask for the transaction record. The supplied evidence establishes only the [starting conditions](../explanation/operational-state.md#what-reaches-the-model).

## 3. Compare two actions from that state

> Read `investigations/withdraw`. Keep the reader, ward and checkpoint fixed. Compare `stop()` with `void()`. For each action show the status of updates and what the reader gets from `peek()`. Identify what comes from a trace and what you inferred from the implementation.

<details>
<summary>Inspect both checks and retrieve the retained finding</summary>

```sh
study=investigations/withdraw
bin/dossier --root "$workspace" compare osm/operations/stop/validity \
  --with investigations/withdraw/clear --text
bin/dossier --root "$workspace" verify "$study" --text || test "$?" -eq 1
bin/dossier --root "$workspace" catalog "$study" --json > "$workspace/before.json"
node -p 'require(process.argv[1]).investigations[0].conclusion' "$workspace/before.json"
```

</details>

Look for `Oracle::checkpoint` on both sides. Both actions use the same [mapping](../../examples/osm/dossiers/osm/starts/checkpoint.json). Each also replays `peek.jsonl` separately against its own initial conditions. A match establishes compatibility with the seven supplied fields. The group’s `sameBindings` requirement checks that the alternatives select the same inputs. Read the [two requests](../../examples/osm/dossiers/osm/spock/osm.spock#L158-L166) to see which step changes.

The checks ask whether the action succeeds, stops updates and leaves an invalid current quote. Both use [the same invariant](../../examples/osm/dossiers/osm/spock/osm.spock#L320-L329).

| Hypothetical action | Updates stopped | Reader’s `peek()` in model units | Result |
| --- | --- | --- | --- |
| `stop()` | Yes | `(714999886, true)` | `violated` |
| `void()` | Yes | `(0, false)` | `holds` |

The [stop trace](../../examples/osm/dossiers/osm/results/operations/stop/validity.json) shows `stopped` changing to true while `currentValid` stays true. The [clear result](../../examples/osm/dossiers/investigations/withdraw/results/clear.json) contains no counterexample. To justify the **zero** in the second row, inspect [the write in `void()`](../../examples/osm/src/osm.sol#L122-L125) and [the implementation exercise](../../examples/osm/dossiers/osm/evm/OSM.t.sol#L77-L86). The invariant requires an invalid flag and leaves the number unspecified.

The combined verification exits 1. The counterexample explains why stopping updates alone fails the operator’s requirement. You can still read the saved finding.

## 4. Introduce one contradictory reading

Predict which of these would change if a raw response were copied incorrectly. Consider the model verdict, the review of the implementation, the review of the observation and the retained decision.

> Only in our temporary copy, simulate a transcription error by changing the final digit of `calls.stopped.result` in `observations/reads.json` from 0 to 1. Keep the storage, checkpoint, trace and all Dossier records untouched. Run the decoder again. Use Review to inspect the impact on the whole investigation. Do not rerun or reassess the checks.

<details>
<summary>Change the copied reply and inspect the discrepancy</summary>

```sh
node -e '
  const fs = require("node:fs")
  const path = process.argv[1]
  const data = JSON.parse(fs.readFileSync(path, "utf8"))
  const reply = data.calls.stopped
  if (!/^0x0{64}$/.test(reply.result)) throw Error("Unexpected stopped() reply")
  reply.result = reply.result.slice(0, -1) + "1"
  fs.writeFileSync(path, JSON.stringify(data, null, 2) + "\n")
' "$obs/reads.json"
node "$obs/decode.mjs" || test "$?" -eq 1
bin/dossier --root "$workspace" impact "$study" --text
bin/dossier --root "$workspace" verify "$study" --text || test "$?" -eq 2
bin/dossier --root "$workspace" catalog "$study" --json > "$workspace/changed.json"
node -p 'require(process.argv[1]).investigations[0].conclusionStale' "$workspace/changed.json"
```

</details>

Expect the decoder to report **The getter observations disagree with storage**. The copied getter now says the oracle was stopped. Storage slot 1 still says it was running.

| Evidence | After the edit | Why |
| --- | --- | --- |
| Spock results | `current`, still `violated` and `holds` | The model and bound snapshot values stayed fixed. |
| Implementation reviews | `linked` | The source, model and implementation exercises stayed fixed. |
| Operational reviews | `review` | Each check cites `observations/reads.json` as evidence. |
| Finding | Withheld, `conclusionStale` is true | The comparison lost support for its starting state. |

Verification now exits **2**. Dossier detected a changed dependency. Running the project’s decoder revealed the actual contradiction. Rerunning Spock against the old checkpoint could never resolve which reading to trust.

## 5. Restore the evidence and brief the operator

> Restore the copied raw reads from the untouched example. Regenerate the checkpoint and trace, verify the investigation and compare its finding and comparison digest with the ones we began with. Explain what an operator can rely on and what would need another observation.

<details>
<summary>Verify the recovered comparison</summary>

```sh
cp examples/osm/observations/reads.json "$obs/reads.json"
node "$obs/decode.mjs" | diff - "$obs/checkpoint.json"
node "$obs/decode.mjs" --trace | diff - "$obs/peek.jsonl"
bin/dossier --root "$workspace" verify "$study" --text || test "$?" -eq 1
bin/dossier --root "$workspace" catalog "$study" --json > "$workspace/restored.json"
node -e '
  const assert = require("node:assert/strict")
  const [before, after] = process.argv.slice(1).map(p => require(p).investigations[0])
  assert(before.comparison && before.conclusion)
  assert.equal(after.comparison, before.comparison)
  assert.equal(after.conclusion, before.conclusion)
  console.log(after.conclusion)
' "$workspace/before.json" "$workspace/restored.json"
```

</details>

The original finding returns. Verification once again exits 1 because the counterexample still applies. Restoring the exact bytes worked because you introduced the error yourself and had the untouched original. In a real dispute, reconcile the reads at the named block before renewing any review.

> From the running state at Ethereum block 26,038,516, `stop()` would leave the permitted reader’s current quote valid. A successful `void()` from the same state would clear it. We would need fresh evidence of today’s permissions and a separate review of any price the consumer cached.

To check the basis for that advice in the Solidity build, [inspect the three implementation rules](../how-to/verification.md#read-the-retained-rule). To keep the checkpoint and change the question, [try the next update](investigation.md).

Ask the agent to remove the temporary copy. For your own project, follow [the observation guide](../how-to/observe.md) and [the review guide](../how-to/review.md). To challenge a new guarantee with Spock, try [the update investigation](investigation.md).
