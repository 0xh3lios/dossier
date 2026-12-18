# A possible update and a guaranteed update

An application expects to read a new price as soon as the oracle’s waiting period ends. At that instant the oracle can accept an update. Whether it actually changes the price depends on the next call and the reply from its source.

The Oracle Security Module holds a current quote and stages the next one. A successful update can promote the staged quote to current. You’ll first see how the two slots fill, then return to [a recorded block](operational-review.md) and test a stronger promise about the next attempt.

Open the Dossier checkout in a chat with [Spock installed](../how-to/workspace.md#prepare-the-cli). Use **Explore** to read saved evidence and **Investigate** for each trial. A trial returns a result without replacing the standing check. Send the prompts in order or run the expandable steps in one shell from the plugin directory.

## Trial investigations

### 1. Start with empty buffers

> Follow the Dossier investigation tutorial in a temporary copy of `examples/osm`. Use Investigate to run the `first_two` trial. Show how both prices and validity flags change. Leave the original example and saved checks untouched.

<details>
<summary>Temporary project and first trial</summary>

```sh
bin/dossier doctor
workspace=$(mktemp -d "${TMPDIR:-/tmp}/dossier-promotion.XXXXXXXX")
cp -R examples/osm/dossiers examples/osm/observations examples/osm/src "$workspace/"
bin/dossier --root "$workspace" trial - --json > "$workspace/first.json" <<'JSON'
{
  "title": "First quote after initialization",
  "objective": "Test whether two valid updates can make the first sample readable from empty buffers.",
  "checks": [{
    "id": "promotion",
    "title": "The first sample can become current",
    "scope": "design",
    "intent": "possibility",
    "spec": "dossiers/osm/spock/osm.spock",
    "model": "first_two"
  }]
}
JSON
node -p 'require(process.argv[1]).checks[0].result.report.witnesses[0].trace.map(
  ({state: s}) => [s.current, s.currentValid, s.next, s.nextValid])' "$workspace/first.json"
```

</details>

In the [first_two model](../../examples/osm/dossiers/osm/spock/osm.spock#L374-L389), both validity flags start false. The first call stages 11. After a wait, the second call stages 12 and makes 11 current. The check reports `holds`. This witness establishes that the sequence **can** work from empty buffers.

| Modeled time in seconds | Action | Current `(price, valid)` | Staged `(price, valid)` |
| ---: | --- | --- | --- |
| 3600 | Initialize | `(0, false)` | `(0, false)` |
| 3600 | Accept sample 11 | `(0, false)` | `(11, true)` |
| 7200 | Wait | `(0, false)` | `(11, true)` |
| 7200 | Accept sample 12 | `(11, true)` | `(12, true)` |

> Pause at the end of the wait. Could a permitted reader already read 11 as the current price? Show me the action that actually moves it.

At the end of the wait the current quote is still invalid. Only the second successful call moves 11 from the staged slot. The [`seed` action](../../examples/osm/dossiers/osm/spock/osm.spock#L258-L268) supplies two valid responses by construction. We still need to find out what happens if a source responds with an invalid sample.

### 2. Change the starting point

> Use Explore to read `osm/updates/poke/advance`. Identify the deployment and checkpoint. Show the prices at every step and distinguish measured values from assumptions about the next update.

<details>
<summary>Saved operational result and witness</summary>

```sh
bin/dossier --root "$workspace" verify osm/updates/poke/advance
node -p 'require(process.argv[1]).result.report.witnesses[0].trace.map(
  ({action, state: s}) => [action, s.now, s.current, s.next])' \
  "$workspace/dossiers/osm/results/updates/poke/advance.json"
```

</details>

At [Ethereum block 26,038,516](../../examples/osm/observations/checkpoint.json), the PIP_SKY oracle was running and **both buffers were already valid**. The [saved witness](../../examples/osm/dossiers/osm/results/updates/poke/advance.json) has three states. Prices are integers in units of 10⁻¹⁰ USD per SKY.

| Time (UTC) | Step | Current | Staged |
| --- | --- | ---: | ---: |
| 06:53:11 | Recorded checkpoint | 714999886 | 720800000 |
| 07:00:00 | Wait 409 seconds | 714999886 | 720800000 |
| 07:00:00 | Accept a valid sample | 720800000 | 714999886 |

Only the first row was measured. The later steps assume a block at the first eligible time, a caller and a valid response. The model uses the old current price as the hypothetical new sample.

> Trace the 409-second delay back to the bound inputs. Is it a configured delay of 409 seconds?

The stored interval boundary `zzz` is 1,790,143,200. The contract [rounds the update time down](../../examples/osm/src/osm.sol#L112-L115) before storing it. The configured interval `hop` is 3,600 seconds. The gate opens at 1,790,146,800. Subtract `now` at the checkpoint, 1,790,146,391, to recover the remaining 409 seconds. The evidence gives a threshold, with no promise of a block or a keeper transaction at that instant.

### 3. Strengthen the property

The previous path supplies an example of promotion. The application relies on a stronger promise. Keep the checkpoint and the choices fixed so that the next result tells us about the promise itself.

> Run the tutorial’s `force` trial. Keep the starting state, bindings and action choices of `advance`. Test whether every admitted attempt promotes the staged price at the first eligible time. Show the decisive path and the evidence status. Keep the trial inputs in the temporary project without adding an investigation to the catalog.

The extension changes the [reachability property](../../examples/osm/dossiers/osm/spock/osm.spock#L298-L313) from `possibly` to `inevitably`. Dossier appends it to a staged copy of the original specification.

Before reading the new result, predict a path that could defeat the guarantee. [The action choices](../../examples/osm/dossiers/osm/spock/osm.spock#L297-L300) admit an early attempt as well as one after waiting. An early revert would be enough to refute success on every path. A failure **at** the gate would address the application developer’s concern more directly.

<details>
<summary>Spock extension for the stronger property</summary>

```sh
cat > "$workspace/question.spock" <<'SPOCK'
impl Oracle {
    fn forced() -> Temporal {
        inevitably(
            fn(s: Oracle) {
                s.now == ZZZ + HOP
                && s.zzz == s.now
                && !s.reverted
                && s.currentValid
                && s.current == NEXT
                && s.nextValid
                && s.next == CURRENT
            }
        )
    }
}
model force {
    ..advance;
    properties = [Oracle::forced];
}
SPOCK
```

</details>

The baseline retrieves the saved witness. The trial explicitly selects the same snapshot and [mapping](../../examples/osm/dossiers/osm/starts/checkpoint.json) as the [standing check](../../examples/osm/dossiers/osm/dossier.json). The group asks Dossier to check the shared bindings. The extension above shows why the two models allow the same attempts.

<details>
<summary>Trial inputs and counterexample</summary>

```sh
cat > "$workspace/promotion.json" <<'JSON'
{
  "title": "Promotion at the next update",
  "objective": "Test guaranteed promotion from the same checkpoint as the saved witness.",
  "baseline": "osm/updates/poke/advance",
  "groups": [{
    "id": "promotion",
    "title": "Strength of the promotion claim",
    "premises": ["Both checks use the same checkpoint and allow the same update attempts."],
    "sameBindings": true,
    "outcomes": ["Promotion of the staged price at the first eligible time"],
    "alternatives": [
      {"check": "osm/updates/poke/advance", "change": "One successful path suffices"},
      {"check": "guarantee", "change": "Every path must succeed"}
    ]
  }],
  "checks": [{
    "id": "guarantee",
    "title": "Every admitted attempt promotes the staged price at the first eligible time",
    "intent": "progress",
    "boundary": "One attempted update before or at the first eligible timestamp.",
    "spec": "dossiers/osm/spock/osm.spock",
    "extension": "question.spock",
    "model": "force",
    "snapshot": "observations/checkpoint.json",
    "evidence": ["observations/reads.json", "observations/decode.mjs", "observations/README.md"],
    "implementationEvidence": ["dossiers/osm/evm/OSM.t.sol", "dossiers/osm/evm/run.sh", "dossiers/osm/evm/value.sol", "dossiers/osm/evm/README.md"],
    "mapping": "dossiers/osm/starts/checkpoint.json",
    "startTrace": "observations/peek.jsonl"
  }]
}
JSON
trial_exit=0
bin/dossier --root "$workspace" trial promotion.json --json > "$workspace/outcome.json" || trial_exit=$?
printf 'Trial exit %s\n' "$trial_exit"
node -p 'require(process.argv[1]).checks[0].result.report.trace.map(
  ({action, args, state: s}) => [action, args, s.current, s.next, s.reverted])' "$workspace/outcome.json"
```

</details>

Expect exit **1**. The saved example of a successful update stands. The stronger guarantee has a counterexample. In `outcome.json` look for `violated` at `checks[0].result.status` and the earlier witness under `references[0]`. The trial is `model-only`. Listing evidence in the request makes it available for a later review.

Inspect the saved result at `references[0].result.report.witnesses[0].trace` and the new result at `checks[0].result.report.trace`. The saved witness names the reachability property `Oracle::at_gate`. The counterexample belongs to the stronger requirement. If the agent reports only that the trial failed, ask it to name the property and read the final action.

### 4. Compare the two paths

> Which two traces share a starting state? Explain the branch that changes the outcome. Show me the contract code and what we can safely tell a downstream reader.

Pair `advance` with `force`. Compare their first trace rows field by field. In both, the same getter readings fit the configured start. Both use `Oracle::before_or_at_gate` and end after one attempt. The first trial, `first_two`, starts empty and supplies valid samples. Pairing it with `force` would change the initial state and admitted responses as well as the proposition.

At 07:00 UTC the counterexample records `poke(0, false)`. In the contract the keeper calls `poke()` with no arguments. The two values describe the upstream feed’s reply. The call returns without reverting and leaves the buffers and timestamp unchanged. Compare the [conditional write in the contract](../../examples/osm/src/osm.sol#L131-L139).

Check the postconditions side by side. Both calls finish at 07:00 UTC and report `reverted = false`.

| At the end of the attempt | Saved witness | Trial counterexample |
| --- | --- | --- |
| Upstream validity | `true` | `false` |
| Current price | 720800000 | 714999886 |
| Staged price | 714999886 | 720800000 |
| Stored interval boundary `zzz` | 07:00 UTC | 06:00 UTC |

The exact property also checks the value of the new staged sample, the timestamp and the flags. A violation of that conjunction alone would leave open which part failed. The unchanged current price in this path directly defeats the expected promotion.

**At the first eligible time a valid response can promote the staged price. An invalid response can leave it staged.** The model ends after the attempt. The contract allows a later retry. The evidence establishes no actual update at 07:00 UTC.

### 5. Hand off the decision

> Brief the application developer in three sentences. State what they may rely on after a successful transaction, the evidence that would establish actual promotion and what the model leaves open. Show that the trial has left our saved results intact.

An eligible `poke()` can return normally and leave the price unchanged. To establish actual promotion, inspect the state across the relevant update, including both price buffers, their validity and `zzz`. The one-attempt model cannot establish eventual delivery after retries.

Ask Explore to read `osm/updates/poke/advance` again. Its saved result should still say `holds`, and the catalog should contain no new investigation named `scratch`. A trial’s `investigations/scratch/guarantee` address identifies its result during that run.

To [keep the comparison](../how-to/investigate.md#retain-the-tutorial-trial), ask the agent to preserve `promotion.json` and `question.spock` until you finish the handoff. The report in `outcome.json` cannot serve as the manifest. Otherwise, ask the agent to remove the temporary project. The [operational review tutorial](operational-review.md) uses the same checkpoint to compare two interventions.
