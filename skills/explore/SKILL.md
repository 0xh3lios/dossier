---
name: explore
description: Explain a saved Dossier behavior, proposition or decision, find reusable operations and evidence, or open Dossier Explorer. Use when the answer can come from existing records.
---

# Read the saved account

Answer the question in the reader’s terms. Give the condition that decides it, the evidence and the most important limit. For a new question that requires execution, use [Investigate](../investigate/SKILL.md). Leave files, indexes, results and reviews untouched.

Run `bin/dossier --root "$workspace" <command>` from the plugin root two levels above this skill with the absolute host path. An existing [Dossier MCP server](../../docs/reference/mcp.md) exposes the same saved records. Reading them requires no downloads, native checker or new index.

## Start where the reader is

Read the host instructions, `navigation` and relevant `guidance`. [Search](../../docs/how-to/explore.md) by subject, participant, action or address. Select `--kind behavior` for mechanisms, `--kind proposition` for authored statements, `--kind check` for native Spock selections, or `--kind certora` for implementation rules. Older behaviors may display check titles as propositions. Use `--limit` and `--offset` for larger sets.

For Explorer, run `explore --port 0` or `explore <id-or-folder> --port 0` with the same root. Share the printed loopback URL and keep it running. Use the full workspace for cross-owner questions and investigations.

For an overview, introduce the subject, the few terms needed to understand it and the state its operations share. Follow one ordinary sequence before varying a condition. For a direct link, restore only the missing context. An isolated proposition should still tell the reader whose action it describes and when it applies.

## Follow the deciding evidence

Use `catalog <address> --json` to read the [proposition](../../docs/reference/propositions.md), `when`, `exception`, `uses` and `gap`. A use that illustrates an example cannot establish a general rule. Inspect the assertion, path or call the author cites. For a relationship use `related <address>` or `related file:<path>` in both directions. Distinguish an actual call, permission, configured route and indirect effect.

Choose the relevant [view](../../docs/reference/explorer.md).

- **Code & verification.** Check [source identity](../../docs/how-to/sources.md) separately from deployment. Inspect test inputs, returns, writes and refusals. For [Certora](../../docs/reference/certora.md), read the Dossier-owned specification, build, preconditions, signatures, prerequisites, `changed`, `issues` and native outcome. Upstream reports provide background.
- **Models & proofs.** Use `models <owner> --structure` or `dossier_models` for reusable operations and environments. Use `models <address>` for check selections. Follow imports and resolved settings. Distinguish listed calls from reachable sequences, a reported state count from returned trace rows, and a shared run verdict from independent answers. A [failed possibility](../../docs/tutorials/read-a-dossier.md#3-check-whether-a-different-order-could-pay-in-full) can return only the starting point. Read `evidence <address>` for calculations, executions or a theorem. Check its type, assumptions, axioms and the argument for applying it.
- **Operations.** Identify the deployment, block or time, quantities, units, derivation and unknowns. Trace `start` into the initializer. A matching partial observation allows at least one reconstruction. Later modeled actions remain hypothetical.

When reusing a result compare the earlier starts, permitted calls, quantifiers, bounds, arithmetic, assumptions and stopping conditions. Name the first decisive difference. An executable operation can remain useful after a result stops applying.

## Return an answer

Use `impact` and `verify` on the selection. Inspect outcome, freshness and applicability separately. Exit 1 can identify useful counterevidence. Read the reasons for exit 2. Before quoting a decision check `catalog investigations/<id>` for the objective, changed premise, `groupIssues` and `conclusionStale`. Withhold withdrawn findings.

Use the [writing guide](../../docs/how-to/write.md). Keep the proposition’s direction intact. Explain the result before the tool terminology and give the address for follow-up. Distinguish an available action from progress or control. For coverage, compare the inventory, executable operations, checked obligations, independent evidence and observed deployments with the stated goal. Resist inferring completeness from counts.
