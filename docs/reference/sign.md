# What am I signing?

[Read](read.md) the subject and compare it with the material directly below it. Use `--as author` if you wrote it and `--as reader` if you did not. Git records who saved the judgment.

## Preview the comparison

In a copy of the pool, [run](run.md) the calculation and save its receipt. Then try either comparison.

```sh
dossier sign pool/calculation/balance --as reader --because "The subtraction leaves exactly one unit."
dossier sign pool/claims/payment/claims/balance --as reader
```

A claim compares its words with the cited results. An argument compares its reasoning with the cited claims, assumptions and conclusion. For evidence, open the files and inspect the latest receipt. A shared runner listed under `tools` belongs to the receipt. Changing the list or the runner calls for a new run. It leaves the review of the test intact. A property gets its answer from its arguments. Never sign a property.

Give several addresses together only when the same judgment and reason fit each. To give different reasons, put one object per line in a file under the root and use `dossier sign --as reader --input packet.jsonl`.

```jsonl
{"subject":"pool/calculation/balance","judgment":"accept","because":"The subtraction leaves one unit."}
{"subject":"pool/claims/payment/claims/balance","judgment":"accept"}
```

Use `--object --because "…"` to disagree. The objection survives edits and reruns. The preview shows it until a new acceptance answers it in `because`. Otherwise only an accepted claim can omit the reason. When answering a challenge to a property, name the challenging argument by address in the supporting judgment and explain why it fails.

## Check a reader’s answers

Use the private key from the [packet](packet.md) that the reader received. An author hands in the same lines without `--key`.

```sh
dossier sign --input answers.jsonl --as reader --key private/round.json
```

A missing or accepted planted mistake skips that packet. Give it to a fresh reader. For each `withheld` claim, check that the reader’s reason actually identifies the change. The command checks for an objection with a reason. It cannot judge the reason. The original claim still needs a reading. A changed comparison needs a fresh packet.

Ask another person to check each real objection against the cited lines. A confirmed objection stays open until an acceptance answers it. Fix the words if needed, then explain the correction or the overlooked condition in `because`.

## Confirm what you saw

Read the preview and resolve its blockers. Repeat the request with `--seen <full-code>` to save exactly the rows in the preview. If the comparison changed, inspect it again. The code covers the preview and its blockers. Only the judgment goes into [reviews.json](records.md#reviews).

## Record independent tests

[Test the conditions](../../methods/review.md) before seeing the model. Keep the runs. Use `dossier sign <search> --attacked --input attack.json` with a JSON object giving `prior`, `runs` and `found`. Describe what you had seen, list the full addresses of your contract runs and explain what happened. Inspect the preview, then confirm with `--seen`. The independent tests and your judgment are separate entries.
