---
name: workspace
description: Set up or organize a Dossier workspace, its collections, reading order, source references and local index. Save a reusable project tactic or maintain shared Guidance.
---

# Organize a Dossier workspace

Identify the project root and owners. Read host instructions first. A layout review leaves files unchanged. From the plugin root two levels above this skill, run `bin/dossier --root "$workspace" <command>` with the absolute host path. Use `cli search` and `schema <command>` to inspect options and effects.

## Establish the collection

Locate `dossiers/workspace.json`. Read `guidance`, `navigation` and `search --kind dossier`. Resolve manifest errors first. Use `init` for requested setup. The central collection is implicit. Add [collections](../../docs/how-to/workspace.md#keep-records-near-their-owners) near their owners. Check the [adoption boundary](../../docs/how-to/workspace.md#move-a-standalone-workspace) before configuring an existing project. Adding configuration can hide standalone guidance and investigations. Never migrate implicitly.

Maintain [navigation](../../docs/how-to/workspace.md#curate-the-dossier-outline) in `dossiers/navigation.json` with one placement per dossier. Run `navigation --check` after changes. Follow the [writing guide](../../docs/how-to/write.md) for names and reading order.

## Keep evidence with its owner

Reference implementations, deployments and measurements directly. Register [external source pins](../../docs/how-to/sources.md) in `dossiers/sources.json`. Use `sources [id]` to inspect and `sources <id> --from <verified-local-tree>` for authorized cache imports. Keep cached bytes and the disposable index under ignored `dossiers/.scratch/`.

Follow the [folder convention](../../docs/how-to/workspace.md#organize-one-dossier). Keep `dossier.json` as the entry point. Keep independently authored CVL projects under `certora/`, operations under `spock/`, mappings in `starts/`, implementation tests in `evm/` and owned proofs in `lean/`. Keep upstream specifications and reports as references. Preserve IDs on moves. Follow imports, `related file:<path>`, `models <owner> --structure` and `impact`. [Review](../review/SKILL.md) affected uses. Never edit generated hashes.

## Place reusable knowledge

Use `methods --skill workspace` for organizing the project. When asked to save a testing technique, search `methods --topic <topic>` across roles first. Read the closest match with `methods <address>`. Improve the existing [project tactic](../../docs/how-to/methods.md) or add one under `dossiers/tactics/<group>/`. Check discovery from the intended reader’s role. Leave the installed skills and saved evidence unchanged.

A tactic grants no permission and cannot support a claim. A recurring interpretation that evidence depends on belongs in [Guidance](../../docs/how-to/guidance.md). Measurements and executable rules stay with their owners.

Inspect `guidance <id> --json` before editing. Prefer improving an existing entry. Use `new guidance <id> --title "…"` with optional `--in` for a subject folder. State limits and a review trigger. Run `guidance <id> --review` only after review. Link the narrowest user. A linked draft blocks dependent work. Reviewing a convention cannot renew an assessment.

Use `index --status` to diagnose lookup and `index` only on request. Use `verify` and `impact` for evidence. Keep [MCP](../../docs/reference/mcp.md) setup and native execution opt-in. Existing records remain readable offline.
