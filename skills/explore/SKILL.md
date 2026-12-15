---
name: explore
description: Read existing Dossier knowledge, locate reusable operations, Lean theorems, calculations and executions, explain saved answers and gaps or open Dossier Explorer.
---

# Read an existing answer

Run `bin/dossier --root "$workspace" <command>` from the plugin root two directories above this skill. Use the host's absolute path. For interactive browsing, run `explore --port 0`, share the printed loopback URL and leave the server running.

When a [read-only Dossier MCP server](../../docs/reference/mcp.md) is already connected to this project, use `dossier_navigation`, `dossier_search`, `dossier_read`, `dossier_related`, `dossier_source` and `dossier_impact` for the same lookups. For a theorem, read the current evidence status before quoting the saved proof. A missing Lean installation does not prevent this review.

Use `cli search "<task>"` to [find a command](../../docs/reference/cli.md#command-discovery) and `schema <command>` for its arguments. For a compact progress report, start with `impact`. Use `catalog <address> --text` for the focused narrative and `--json` for full evidence.

To orient a reader, use `navigation --text` for the [dossier outline](../../docs/how-to/workspace.md#curate-the-dossier-outline). Open a dossier ID directly with `catalog`. Behavior sections precede **Evidence** in Explorer. Include **Unfiled** in a survey. Membership in a group says nothing about applicability.

Read `guidance` for project context. Check **Foundations** and relevant subject folders. Use `guidance <id>` and `related guidance/<id>` without folder names. [Search](../../docs/how-to/explore.md#find-a-record-and-follow-its-links) with `search "words" --kind behavior` for a rule or condition, `--kind check` for a Spock symbol, or `--kind investigation` for a comparison. Page with `--limit` and `--offset`. Reading works without building an index.

For a progress report, read `catalog <dossier>` and `impact <dossier>` for the whole owner. Compare the [coverage goals](../../docs/reference/records.md#coverage-goals) with the behaviors, checks and their limits. Separate missing behavior, unchecked behavior and missing operational evidence. Call out the most consequential gap. If no target is declared, describe the inventory and leave completeness open.

Open `catalog <behavior-address> --json`. Read the rule, refusals, unchanged state, checks and [linked conditions](../../docs/reference/records.md#conditions). Check the scope before treating a condition as satisfied at a checkpoint. Use `catalog --participant <name>` to cross ownership boundaries. Follow `related <address>` or `related file:<path>`. The CLI includes descendants. Inspect the exact owner of a citation and its current review status.

For interactions, follow [both directions](../../docs/how-to/explore.md#follow-an-effect-to-the-caller) with `relationships <participant-key>` or `dossier_relationships`. Read the owning behavior and material conditions. Distinguish an accounting effect from a call. Only a linked proposition has a native verdict. A missing link leaves the interaction unknown.

For an ordinary reading, follow just the evidence needed for the answer. Match each conclusion to the exact check or other support. One run can test several native properties. A passing example of success leaves any promise of progress open unless separate evidence addresses it. If a premise changes, say which answers survive and why. Open each relevant `support` record with `evidence <address> --json`. Use `search "words" --kind theorem`, `--kind calculation` or `--kind execution` to find independent work. Follow `usedBy` back to its consumers.

Compare the statement, assumptions and limits with the new question. For a theorem, inspect the native declaration, type and axiom list in `receipt.proof`. For a host run, inspect the method, inputs and output. Explain how the author relates the record to this use. A theorem about a definition leaves correspondence to an implementation open unless established separately.

When preparing new work, distinguish a documented operation, an operation executable with its peers and a proposition checked under particular conditions. Use `models [address]` to locate check uses. Read the specification and follow imports for the actual state type, operations, guards, caller controls, arithmetic and assumptions. Look for definitions without checks and gaps in the shared state. The inventory alone cannot establish composition.

For [result reuse](../../docs/explanation/reuse.md), inspect saved checks with `compare <exact-check> --with <exact-check>`. Compare starts, action choices, schedules, stopping rules, horizon, assumptions, property, quantifiers and supporting evidence with the new question. Name a decisive mismatch if one exists. A witness must remain possible from the requested start. A universal invariant needs coverage of every relevant execution. The operations may remain reusable either way.

Read [`start`](../../docs/reference/results.md#starting-evidence) for the input origin, use of the snapshot, defaults, unknowns and any issues. Confirm the effective initial conditions in the native model. A replay can establish compatibility with measured fields while leaving others unknown. A shared snapshot, passing property or common model name alone cannot settle applicability.

Use [`result.native`](../../docs/reference/results.md#native-model-details) when present to locate selected actions, guards, fields, constants and properties. A stale summary describes the earlier model. The summary can be absent or partial. Check the property in `spec`, `model` and any `extension` against the actual outcome and witness in `result.report`. Predicate names and calls in the selected action tree cannot establish reachability. Read the cited evidence. Resolve [external pins](../../docs/how-to/sources.md) with `sources <id>` and read a reported file only when `available`.

Open the full `catalog investigations/<id> --json` for the objective and finding. For each relevant [comparison group](../../docs/reference/records.md#comparison-groups), verify the shared premises against the checkpoints, bindings and model variants. Distinguish a changed intervention from a changed proposition. Identify any `groupIssues`. Report differences that prevent attributing an outcome to one change. The optional original question is provenance.

Read `freshness` and each applicable review separately under `applicability`. Inspect `implementation`, `operation` and `reasoning`. A current run can outlive the justification for using it. A missing source can leave a valid model result and a supported historical measurement. State exactly which connection remains open. Withhold any dependent implementation or deployment conclusion, including a withdrawn investigation finding.

Check `impact <address>` and `verify <address>` before relying on saved work. Exit 1 can be a decisive counterexample. Exit 2 takes precedence for incomplete work, outstanding review or errors. Read the individual rows and check whether the finding still applies.

Follow the [writing guide](../../docs/how-to/write.md#propositions-and-outcomes). Lead with the scoped answer in the user's terms. Pair each proposition with its actual status. A refuted title describes the tested premise. Explain the counterexample. Treat operational implications as authored reasoning and inspect their basis. Distinguish measurements, exact calculations, concrete executions, checked paths, proved statements and judgments about correspondence. Give the checkpoint, decision-changing assumptions and one source or decisive step. Treat a draft or changed [guidance entry](../../docs/how-to/guidance.md) as a lead. Prose is never an executable rule.

If the precise question remains open, name the missing observation or proposition. A request to inspect existing work leaves the workspace untouched. A request to test a new hypothesis can move to a [scratch trial](../../docs/how-to/investigate.md#run-an-unsaved-trial).
