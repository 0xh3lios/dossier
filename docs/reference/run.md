# `dossier run` · How Do I Repeat an Attempt?

Use `dossier run <address>… [--jobs <n>] [--save]` for a test run, calculation, proof, search or prover project. Inspect the input files, command, tools and output destination with [read](read.md) first. A preview can execute project code even though it keeps no receipt. Only run code you trust. The program receives the literal arguments from the repository root and the program search path. A script must locate its own compiler. A command that starts with `dossier` always gets the version that runs it, for example to save the answers of [ask](ask.md). List the reading it uses. Even a preview can change files if the program writes them. An attempt ends after half an hour and then counts as failed.

From `examples/pool`, try the calculation without saving. The second command repeats it and keeps the new attempt.

```sh
dossier run pool/calculation/balance
dossier run pool/calculation/balance --save
```

Name several addresses or a dossier for all its evidence. Use `--stale` alone for all missing or outdated attempts, or add dossier names to limit the work. Answer an objection even if the receipt still fits. The default is one job. A positive `--jobs` limit lets independent jobs run together. Results keep selection order.

```sh
dossier run pool/search/short pool/search/funded --save
dossier run pool --stale --jobs 2
```

Read the output and check the actual subtraction. A test program can succeed without running any test, so check that the output names yours. [One example](../how-to/test.md) shows how. A program can finish successfully and still produce a result that challenges the claim.

| Subject | Inspect before relying on it |
| --- | --- |
| `pool/run/exercise` | The return value and balances after each call, including refusal. |
| `pool/calculation/balance` | Exact input units, the reservation and the difference. |
| `pool/proof/capacity` | The full theorem type, permitted axioms and connection to the code. |
| `pool/search/funded` | The event, reached paths, completeness and bounds. Check replays and independent tests separately. |
| `<dossier>/project/<id>` | Every rule, method, prerequisite and sanity result in one build. Select the project even when only one rule interests you. |

For a Certora project, use `--from <directory>` to select the local native build under the repository root. Supply the complete build and report. A single rule's result cannot stand in for the project.

For setup requirements use [ask setup](ask.md) with a reading. A [receipt](records.md#receipts) records the attempt, including an unfinished, failed or unavailable one. Inspect the latest attempt for that subject and reading. Each save replaces the fixed file, even on failure. Git keeps earlier attempts. A run or calculation pins its declared output. A search keeps counts, the answer per target and only the shortest path for each reached target. Never pick results across attempts to assemble a passing build.

Use [read](read.md) to follow the effects of a new result. [Review](sign.md) the conclusion separately.

The paths of searches and the builds of prover projects are saved below `receipts/data`. Nobody reads them line by line. In a Git repository add `receipts/data/** -diff linguist-generated` with the folders of your dossiers in front to `.gitattributes`, so that a review shows the records and not the data.
