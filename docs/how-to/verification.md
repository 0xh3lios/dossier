# Verify a Solidity implementation

The oracle has separate calls to stop updates and to clear its prices. To decide which call withdraws a valid quote, inspect what a permitted reader can read afterward. A Certora rule can check that consequence across many initial prices in a particular build.

[Read the evidence](#read-the-retained-rule) · [Author a specification](#author-a-dossier-specification) · [Retain a run](#retain-the-run) · [Project format](../reference/certora.md)

## Read the retained rule

> In the oracle dossier, establish what a permitted reader sees immediately after a ward stops the feed. Compare clearing it instead. Inspect the saved Certora rules. Keep conclusions about this code separate from the historical checkpoint.

Open **Behaviors → Stopping updates preserves both quotes** in the [bundled oracle](../../examples/osm/README.md). An authorized administrator (a *ward*) can call `stop()`. A permitted reader can inspect both the current quote with `peek()` and the next one with `peep()`. Those accounts can differ.

Under the proposition about what the reader sees, follow **Certora rule**. **Code & verification** opens the rule written in the Certora Verification Language (CVL). Trace one assertion back to the words of the proposition. A comparison of returned values only helps if both reads can still succeed.

| Claim | CVL selection | Detail to inspect |
| --- | --- | --- |
| A ward sending no value can stop the oracle. | [stopAuthority](../../examples/osm/dossiers/osm/certora/Pause.spec#L9-L18) | The rule varies both the caller and the value sent. The rule compares the revert flag with the precise permission condition. |
| Stopping preserves both quotes. | [quotesAfterStop](../../examples/osm/dossiers/osm/certora/Pause.spec#L20-L42) | The ward and reader can differ. Both later reads must succeed. Values and validity flags match the initial reads. |
| Clearing invalidates both quotes. | [quotesAfterVoid](../../examples/osm/dossiers/osm/certora/Pause.spec#L45-L63) | A method filter selects `void()`. Check the selector and the exact signature in the outcome. |

The same selection works in a terminal from the plugin directory. These commands read the saved evidence offline.

```sh
bin/dossier verify osm/operations/stop/propositions/quotes --root examples/osm --text
bin/dossier catalog osm/verification/pause/rules/quotesAfterStop --root examples/osm --text
bin/dossier related osm/verification/pause/rules/quotesAfterStop --root examples/osm
```

The price survives a successful stop **if it was valid before the call**. The rule leaves that initial flag free. To place the claim at a deployment, inspect the [recorded starting state](../tutorials/operational-review.md) and confirm the deployed build. A run against this source cannot tell you who was a ward at a later block.

## Author a Dossier specification

> Use Author. Start from the selected source and the proposition. Write a fresh rule in the owning dossier, make the relevant refusal observable and show me a case that would falsify the rule. Keep existing project specifications as references. Do not upload the project.

1. Identify the exact source, compiler, optimizer settings, entry point and identities. Read the implementation directly. Record the proposition with its preconditions and the part that remains unresolved.
2. Review any existing specifications for intended obligations, simplifying assumptions and omitted cases. Reconstruct the obligation in your own terms from the implementation. Write the CVL, configuration, interfaces, harnesses and supporting files in the dossier’s `certora/`. Record their derivation in `provenance`. Even when the resulting assertion is identical, the dossier owns the project and obtains fresh evidence.
3. Choose a [rule](https://docs.certora.com/en/latest/docs/cvl/rules.html) for a call or sequence. Choose an [invariant](https://docs.certora.com/en/latest/docs/cvl/invariants.html) for a state relation established initially and preserved across the selected methods. If a rule assumes an invariant, select the invariant first and name it in `requires`. Inspect the assumptions on both sides.
4. Write the [selection](../reference/certora.md#selection) in `certora/runs.json`. Use direct references for implementation files. Include every additional input in `dependencies`. Leave the retention fields absent. The rule now has an address and its result is missing.
5. Cite the rule from the relevant proposition. Explain exactly which assertion bears on it. The [oracle behavior](../../examples/osm/dossiers/osm/dossier.json) keeps the model’s counterexample to a stronger claim separate.

For a refusal, call with `@withrevert`, save `lastReverted` immediately and guard every use of returned data by success. Compare the state on both paths. A rule that discards all failed calls can tell you about successful execution while leaving the permission boundary open. Check aliases too. For this oracle, the ward and reader could be the same account. The rule must still cover distinct accounts.

## Stage and run locally

The example below reproduces the oracle project. Work in a disposable copy. Use a trusted [8.22.0 installation](https://github.com/Certora/CertoraProver/releases/tag/8.22.0) with the local Prover JAR, JDK 21, `solc-0.5.12`, the matching optimizer and solvers. The [example notes](../../examples/osm/README.md#local-verification) give the tested versions. Set `CERTORA_JAR` to the absolute path of the trusted JAR.

```sh
work=$(mktemp -d)
cp -R examples/osm "$work/oracle"
bin/dossier certora osm/pause --root "$work/oracle" --text
bin/dossier certora osm/pause --root "$work/oracle" --out "$work/build"
```

Read the [configuration](../../examples/osm/dossiers/osm/certora/pause.conf) and [specification](../../examples/osm/dossiers/osm/certora/Pause.spec) in the staged directory. Only the host implementation and declared verification files should appear. Check that the oracle imports the supplied interface. No selected rule depends on an actual feed response.

The next command explicitly runs the local Prover. Keep `--jar` and a valid path. If local prerequisites are missing, record the blocker. A remote submission requires separate authorization.

```sh
(
  cd "$work/build" || exit 1
  unset CERTORAKEY CERTORA_SERVER
  certoraRun certora/pause.conf --jar "${CERTORA_JAR:?Set the local JAR path}" \
    --java_args '-Djava.awt.headless=true -Xmx4g -XX:ActiveProcessorCount=4'
)
```

Inspect `Reports/Results.txt`, the named outcomes in `Reports/output.json`, the assertions and the sanity checks. Compare the selected signatures with the compiled interface. A successful process exit alone tells you too little. For a refutation, inspect the execution and try to reproduce the deciding call against the implementation.

### Challenge the result

Run each change in a separate disposable build. Change only the assertion, keeping its premises fixed. The bundled project produced these negative controls.

| Change | Expected result | What it tests |
| --- | --- | --- |
| In `quotesAfterStop`, replace `stillValid == valid` with `!stillValid`. | `FAIL` | An initially valid quote can survive a stop. |
| In `quotesAfterVoid`, replace `current == to_bytes32(0) && !valid` with `current == to_bytes32(0) && valid`. | `FAIL` for `void()` | The selected method can reach the read with the validity flag cleared. |

These controls challenge the assertions. They leave open the accuracy of other model assumptions and the relationship to a particular deployment. Keep altered builds out of the retained project.

## Retain the run

Point Dossier at the directory containing both `inputs/` and `Reports/` from the unmodified run. In the new directory above there should be exactly one `emv-*` result.

```sh
bin/dossier certora osm/pause --root "$work/oracle" --from "$work"/build/emv-* --dry-run --text
```

Compare the build settings, runtime bytes and report separately. In a second local build of this oracle the three answers and complete report matched. The runtime differed in the 32 bytes of a metadata hash at the end of the bytecode. The two builds have distinct identities. Inspect the difference before replacing evidence and establish any deployment match separately.

After reviewing the [comparison](../reference/certora.md#comparing-a-rerun), save the result in the disposable workspace.

```sh
bin/dossier certora osm/pause --root "$work/oracle" --from "$work"/build/emv-* --text
bin/dossier verify osm/verification/pause/rules/quotesAfterStop --root "$work/oracle"
```

Expect three verified rules for this example. The preview checks the actual inputs and shows each outcome. Retention saves the native report and inventory, then updates the hashes and date. A partial report can leave an obligation missing or inconclusive. Use [the outcome table](../reference/certora.md#outcomes) to diagnose it.

If the preview reports different source bytes, extra files or other settings, identify the mismatch and rerun the intended project. Never edit a hash to restore a status. After a change, run `impact` on each affected proposition and read the sentence again. A rule can still hold after a source edit while the explanation of its consequences needs revision.

Keep an old upstream report under `references/` if a reviewer needs its history. Cite its origin and role in a note. Only the new project supplies implementation results to the dossier.
