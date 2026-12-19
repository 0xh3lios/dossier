---
name: explore
description: Explain a saved Dossier behavior, proposition or decision, find reusable operations and evidence, or open Dossier Explorer. Use when the answer can come from existing records.
---

# Read the saved account

Answer in the reader’s terms. Give the deciding condition, its evidence and the main limit. Leave files, indexes, results and reviews untouched. A new question requiring execution belongs to [Investigate](../investigate/SKILL.md).

From the plugin root two levels above this skill, run `bin/dossier --root "$workspace" <command>` with the absolute host path. A configured [MCP server](../../docs/reference/mcp.md) also reads saved records offline.

## Find the deciding statement

Start with the requested address or [search](../../docs/how-to/explore.md) by participant, action or subject. Use `navigation` for orientation, `--kind behavior` for mechanisms, `--kind proposition` for claims, `--kind check` for Spock and `--kind certora` for rules. Follow host instructions and relevant `guidance`. Open `catalog <address> --json`. Inspect `when`, `exception`, `uses`, `gap` and the decisive assertion or path. Follow `related <address>` in either direction as needed.

For a direct lookup stop when the evidence answers the request. When the reader wants to reuse a conclusion, consult [evidence assessment](../../methods/evidence-assessment.md). For an unfamiliar interpretation, `methods --skill explore --topic <topic>` lists relevant reading. Open one with `methods <address>`. A [tactic](../../docs/how-to/methods.md) suggests where to look. It carries no authority or evidentiary weight.

## Follow the relevant evidence

- **Code & verification.** Distinguish [source identity](../../docs/how-to/sources.md) from deployment. Inspect the execution or [Certora selection](../../docs/reference/certora.md), build, premises, method set, native outcome, `changed` and `issues`.
- **Models & proofs.** Use `models <owner> --structure` for operations, `models <address>` for selections and `evidence <address>` for a calculation, execution or theorem. Check assumptions before transferring an answer.
- **Operations.** Identify the deployment, checkpoint, exact values, units, unknowns and effective start. Keep later choices hypothetical.

For [Explorer](../../docs/reference/explorer.md), run `explore --port 0` or `explore <id-or-folder> --port 0`. Share the printed loopback URL and leave the requested preview running. Use the workspace for cross-owner questions.

Use scoped `impact` and `verify` when currency matters. Inspect nonzero results. Open `catalog investigations/<id>` before citing a finding. Check `groupIssues` and `conclusionStale`. Withhold withdrawn findings. Follow the [writing guide](../../docs/how-to/write.md) and include the address for follow-up.
