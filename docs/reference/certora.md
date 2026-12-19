# Certora projects and outcomes

A Certora result belongs to a named rule or invariant in the Certora Verification Language (CVL), a compiled target and a set of assumptions. A [proposition](propositions.md) can cite the result and explain which part of the sentence it supports. A single run can contribute to several behaviors.

[Verify a Solidity implementation](../how-to/verification.md) · [Read a saved rule](explorer.md) · [Command reference](cli.md)

## Selection

The project lives under the dossier that owns the implementation claim. The implementation stays in the host project or at a [pinned source identity](../how-to/sources.md). A deployment stays in the host’s deployment records. Start a new Dossier specification for each independent verification project. Upstream specifications, harnesses, configurations and reports are references for the author.

| Location relative to the dossier | Contents |
| --- | --- |
| `certora/runs.json` | Version 1 and a nonempty `runs` array. Each entry selects one local verification project. |
| `certora/*.spec` | CVL written for the dossier. Each selection uses one self-contained file. |
| `certora/*.conf` | Strict JSON with the target and build settings |
| `certora/` | Additional inputs owned by the dossier, such as a Solidity interface |
| `results/certora/<run>/inputs.json` | Version 1 inventory of the exact source identities, file digests and captured build |
| `results/certora/<run>/output.json` | Native `Reports/output.json` retained byte for byte |

The [oracle declaration](../../examples/osm/dossiers/osm/certora/runs.json) selects three rules. The following smaller selection uses the same project to review one of them. Put the entry in a new dossier with the same implementation, revision and project files when trying it separately.

```json
{
  "version": 1,
  "runs": [{
    "id": "pause",
    "title": "Quote validity after a stop",
    "provenance": "Written from the public oracle interface and the requirement to preserve both slots.",
    "version": "8.22.0",
    "compiler": "Solidity 0.5.12 with optimization disabled",
    "source": "src/osm.sol",
    "spec": "certora/Pause.spec",
    "config": "certora/pause.conf",
    "dependencies": ["certora/value.sol"],
    "assumptions": ["Both initial reads succeed for a permitted reader. The ward and reader send zero value."],
    "limits": ["The rule ends after the two reads. It excludes a later update and any change of permissions."],
    "rules": [{
      "name": "quotesAfterStop",
      "kind": "rule",
      "lines": "L20-L42",
      "title": "Stopping preserves both quotes"
    }]
  }]
}
```

| Field | Meaning |
| --- | --- |
| `id`, `title` | Run ID unique within the dossier and a descriptive heading |
| `provenance` | Who owns the verification work, how it was derived and which material informed it |
| `version`, `compiler` | Certora version and a reader’s description of the Solidity build. Compare the latter with the captured compiler settings. |
| `source` | Exact implementation file. Use a workspace path such as `src/osm.sol` or a registered `@id/path.sol` without a line fragment. The selected source must live outside the dossier. |
| `spec`, `config` | Dossier-relative project paths under `certora/` |
| `dependencies` | Optional distinct additional files. Use `certora/...` for verification inputs and direct Solidity references for implementation dependencies. |
| `assumptions`, `limits` | Nonempty lists of required premises and exclusions |
| `rules` | Selected declarations. Each has the exact `name`, `kind` of `rule` or `invariant`, `lines` including its declaration and a human `title`. |
| `rules[].methods` | Exact signature set for a method-parametric rule or the preservation step of an invariant. Required for an invariant. Include overloaded signatures separately. |
| `rules[].requires` | Optional prerequisite names in the same run. List each prerequisite earlier in `rules`. |
| `report`, `inputs` | Optional explicit names for the two output JSON files within `results/certora/<run>/`. The table above gives their defaults. |
| `recorded`, `reportHash`, `inputsHash` | Retention date in UTC and SHA-256 values written together by `certora --from`. Omit all three for a new selection. |

The selector `osm/pause` addresses a **project** in the `certora` command. The record address `osm/verification/pause/rules/quotesAfterStop` selects one **rule** in the catalog. A proposition in this dossier cites it with `"rule": "pause/quotesAfterStop"`. Search with `search --kind certora`. Follow `related` to see dependencies and uses.

## Local profile

Dossier reads the local directory produced by [Certora CLI and Prover 8.22.0](https://github.com/Certora/CertoraProver/releases/tag/8.22.0). The CLI and JAR run separately from Dossier. Read-only queries require neither.

| Setting | Supported selection |
| --- | --- |
| `files` | Explicit staged Solidity files with optional `:Contract` suffix. The selected contract must match the source and `verify`. |
| `verify` | `Contract:certora/Name.spec` with one specification and no imported CVL |
| `solc`, `solc_optimize` | Versioned `solc-x.y.z` executable, optional nonnegative integer optimizer runs and the standard compilation pipeline without `viaIR` |
| `packages` | Optional relative package mappings such as `ds-value=certora` |
| `rule_sanity`, `multi_assert_check` | `"basic"` and `true` |
| `prover_args` | Optional list of `-mediumTimeout N` settings with positive integer seconds |

Stage the project with `--out` in a new directory. The paths in `files` and `verify` are relative to this directory. Pinned files retain their path inside the selected repository. Two inputs cannot occupy the same path. A project with a different compiler pipeline, imported CVL or additional options needs separate review. Keep unsupported results as references. Describe the missing evidence in the proposition.

## Retention

`certora <dossier>/<run> --from <run-directory>` reads a completed local directory containing `inputs/` and `Reports/`. A single JSON report lacks the build inputs. `--dry-run` performs the comparisons without writing files.

1. The client and Prover versions must match. The recorded configuration must agree with the selection after accounting for the local JAR, supported JVM resource flags and integer optimizer settings. The JAR runs outside Dossier. Dossier never follows its path.
2. The target, CVL, complete staged file list and original input bytes must match. The reader compares the local client’s pre-instrumentation sources and effective specification with the project. It rejects unexpected files, symlinks, extra method filters and differing inputs.
3. A single build must contain the named Solidity target with the configured compiler and optimizer. Dossier retains the reported versions, optimizer, IR choice and SHA-256 of the runtime bytecode in the Prover build. Instrumentation can change these bytes. Establish deployed bytecode identity independently.
4. Dossier reads the native outcome for each selected name, checks its declaration lines and records the two files and hashes. A missing or unrecognized outcome stays visible. A rejected capture leaves the earlier selection in place. Review the failed attempt separately before relying on that selection.

The [oracle inventory](../../examples/osm/dossiers/osm/results/certora/pause/inputs.json) groups implementation inputs and project inputs separately. A pin records its repository, commit and SHA-256. Other files have SHA-256 values. A digest binds the selection to its premises, exclusions, provenance, compiler description and selected declarations. Renaming a display title or moving the owning folder preserves that identity.

### Comparing a rerun

When the retained inputs and report are current, `--from` includes a `comparison` with the earlier run. Use `--dry-run --json` to inspect it before writing. `settingsMatch` compares the selection, compiler, optimizer, IR choice and Prover version. `runtimeMatches` compares all reported runtime bytes, including metadata. `previousRuntimeHash` preserves the earlier SHA-256 in the response. `reportMatches` compares the native output files byte for byte. A different ordering of identical JSON entries can change the last answer.

These comparisons describe the two supplied runs. They leave the individual rule outcomes and exit status intact. If a run is new or the earlier inputs need review, there is no current comparison.

The comparison detects mismatches within the supplied artifacts. It relies on a trusted local run. It cannot authenticate the producer, establish independent authorship, judge whether a premise is realistic or show that every relevant case was selected. Keep sensitive native working directories out of the repository.

## Outcomes

| Report entry | Native outcome in Dossier |
| --- | --- |
| Ordinary rule with `SUCCESS` | `verified` |
| Exact set of selected methods, all successful | `verified` |
| Invariant established at construction and preserved by every expected non-view method under its general requirements | `verified` |
| Explicit `FAIL` or a failed method in a complete recognized set | `violated` |
| No selected entry | `missing` |
| Timeout, failed sanity check, unrecognized shape, extra or omitted method, repeated method or incomplete induction | `inconclusive` |

A rule’s **status** is `review` if a shared input changed, its declaration no longer matches or a prerequisite is unconfirmed. Its recorded **outcome** remains available when the report itself is intact. Check the [status of the proposition](propositions.md) separately.

## Diagnose an incomplete result

Open the rule under **Code & verification** or use `catalog <rule-address> --text` for the method list. Broader text views show the reasons for an incomplete result. Use `--json` for the structured report. A rule’s optional `detail` gives diagnostic `reasons`, the induction `base` when reported and a `methods` list for method groups. Each row names the method, whether the project selected it and its reported outcomes. The same detail travels with verification and impact rows, MCP reads and retention previews.

Compare the intended selection with every returned group. An unexpected receiver, a missing method and a duplicate call for different reviews. A timeout leaves execution unresolved. A failed sanity check calls for a premise review. A successful row cannot certify the whole selection. An exact match with a filtered list still leaves excluded operations outside the result. For a worked review approach see [method selection](../../tactics/certora/method-coverage.md).

“Verified” describes what the retained report says about this CVL declaration. Read the original constraints, filters, summaries, revert handling, sanity results and any assumptions on external calls. An unsatisfiable premise can make an assertion vacuous. Check that the rule can actually reach the case of interest. For example, [reverse the assertion](../how-to/verification.md#challenge-the-result) while keeping the caller and input assumptions fixed. Inspect the resulting execution.
