---
name: workspace
description: Set up or organize a Dossier workspace, its collections, reading order, source references, shared Guidance and optional local index.
---

# Organize a Dossier workspace

Locate the project root, existing owners and first subject a reader will look for. Read the host instructions. A request to inspect the layout stays read-only. Run `bin/dossier --root "$workspace" <command>` from the plugin root two levels above this skill with the absolute host path. Use `cli search` and `schema <command>` for options and write effects.

## Start or adopt a workspace

Look for `dossiers/workspace.json` and any earlier layout. Read `guidance` and `search --kind dossier`. Resolve a manifest error before adding files. For requested setup in a new project, use `init`. It includes `dossiers/` automatically. Add [collections](../../docs/how-to/workspace.md#keep-records-near-their-owners) where owners keep records and keep Guidance central.

If `dossiers/dossier.json` occupies the collection root, check the [adoption boundary](../../docs/how-to/workspace.md#move-a-standalone-workspace). Existing standalone workspaces may stay in place. Adding configuration hides root-level guidance and investigations. Migrate only when requested. Do not mix records or convert old checker results implicitly.

## Establish the reading order

For maintained work, use `navigation` and the discovered dossiers to curate [`dossiers/navigation.json`](../../docs/how-to/workspace.md#curate-the-dossier-outline). Give each ID one home. Group by the subjects people seek and put prerequisites before consequences. A flat list can suffice. Start when there is a dossier to place.

Walk from the first subject to a dependent mechanism. Try a second entry through a search result. Check that titles make sense without a folder path. Run `navigation --check` when owners or collections change. Check discovery first for missing entries. Host applications can arrange the same records differently.

## Keep knowledge with its owner

Reference the implementation, deployment identities and measured evidence directly. Preserve host checkouts and collectors. Use existing tests, reports, notes and specifications as leads. Derive the account anew. Retain historical material as references. Keep one authoritative definition of each mechanism wherever feasible.

For [external code](../../docs/how-to/sources.md), register repository, full commit, path and SHA-256 in `dossiers/sources.json`. Use `sources [id]` to inspect. For requested cache setup use `sources <id> --from <verified-local-tree>` or `sources [id] --from-workspace <prepared-root>`. Check digests and investigate mismatches. Keep cached bytes and the SQLite index in ignored `dossiers/.scratch/`. A citation needs no duplicate tracked source tree.

Follow the [folder convention](../../docs/how-to/workspace.md#organize-one-dossier) and [writing guide](../../docs/how-to/write.md). Keep `dossier.json` as the entry point. Use inline modules or the bare ID of `behaviors/<section>.json`. Each proposition stays with its behavior. Create only folders that have content.

- Put independent CVL, configuration, interfaces and harnesses under `certora/` with targets in `certora/runs.json`. Never reuse an upstream project or report as a Dossier verification run. Keep [local verification](../../docs/how-to/verification.md) staging disposable.
- Put native operations and [their descriptions](../../docs/reference/models.md) in `spock/`, shared mappings in `starts/`, owned Solidity tests in `evm/` and owned proofs in `lean/`. Locate existing host calculations and proofs before creating more. Separate authored inputs, saved results, assessments and builds.
- For moves, preserve IDs and follow `related file:<path>`, `models <owner> --structure`, imports, application links and `impact`. A stable address can survive changed evidence paths. [Review](../review/SKILL.md) affected uses. Never edit generated hashes.

## Curate one reusable distinction

Find existing [participant keys](../../docs/reference/records.md#directed-relationships) with `search --kind relationship`. Record recurring meanings in [Guidance](../../docs/how-to/guidance.md), such as the difference between operator authority and read access. A short convention can identify where operations live, which units apply and where a transaction ends. Leave deployment facts and measured grants with their owners. [Author](../author/SKILL.md) can start without a project convention.

Inspect `guidance <id> --json`, its sources and users before editing. Preserve dependent answers. Prefer improving an entry. For a new distinction, use `new guidance <id> --title "…"` in Foundations or `--in` for a [subject folder](../../docs/how-to/guidance.md#organize-guidance-by-subject). Keep the leaf ID, address and review together when moving it.

Test a case where the convention could mislead. State its limit and a specific review trigger. Run `guidance <id> --review` only after that review. Leave disputed entries open. When authorized, link `guidance` at the narrowest consumer. A linked draft blocks dependent runs. Report affected conclusions with `impact`. Reviewing a convention cannot renew an assessment.

## Connect tools as needed

Use `index --status` to diagnose lookup and `index` only when requested. [SQLite](../../docs/how-to/workspace.md#save-an-optional-index) is disposable. Check evidence with `verify` and `impact`. For [read-only MCP](../../docs/reference/mcp.md) use `bin/dossier mcp --root <absolute-workspace>`. Keep registration and active native execution opt-in.

Read saved evidence offline. For new runs check `doctor` and the [plugin runtime](../../docs/how-to/workspace.md#install-the-plugin-locally). Keep dependencies out of the host project. For [new proofs](../../docs/how-to/prove.md) check the pinned Lean toolchain, Lake configuration and local imports. Preserve existing receipts when a tool is unavailable.
