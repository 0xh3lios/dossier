---
name: workspace
description: Set up Dossier, organize collections, Dossier Explorer navigation and sources, locate host calculations, implementation tests or Lean projects, manage the index and maintain shared Guidance.
---

# Set up a workspace and maintain shared knowledge

Find the host's existing Dossier root and instructions. The plugin root is two directories above this skill. Run `bin/dossier --root "$workspace" <command>` there, using the host directory's absolute path. Keep records with the host. A request to explain setup needs no writes.

Use `cli search "<task>"` for [command discovery](../../docs/reference/cli.md#command-discovery), `schema <command>` for arguments and effects, and `search` for project records. Captured results default to compact JSON. Use `--text` for a short human reading or `--json` when command errors must also go to standard output. Preview an unfamiliar destination with `new … --dry-run`.

## Start or adopt a workspace

Check for `dossiers/workspace.json` and any earlier layout. If `dossiers/dossier.json` occupies the collection root, follow the [adoption boundary](../../docs/how-to/workspace.md#move-a-standalone-workspace). Do not mix records or convert older checker results. Read `guidance` and `search --kind dossier`. If a manifest fails validation, locate the reported file before creating anything. Identify who owns the sources, observations and conventions. For requested setup in a new project, run `init`. It includes `dossiers/` automatically. Add [collections](../../docs/how-to/workspace.md#keep-records-near-their-owners) only where the project keeps records. Keep guidance central.

## Establish the reading order

For a maintained workspace, curate [`dossiers/navigation.json`](../../docs/how-to/workspace.md#curate-the-dossier-outline) from `navigation` and the discovered dossiers. Group by the subjects readers seek. Give every dossier ID one home and order each group from prerequisite to consequence. Use a flat list for a small collection. Start when there is a dossier to place. Check `navigation --check` after collection changes. A missing record calls for checking discovery first. Host applications can organize the same records differently.

## Source ownership

Locate existing code, tests, deployment records, observations and host-managed checkouts before creating any files. Keep them with their owners. Use workspace-relative citations across collections. For external code, follow [source references](../../docs/how-to/sources.md). Reuse a repository, full commit, path and file SHA-256 in `dossiers/sources.json`. Prefer an existing host checkout. Never create a second tracked source tree to make a citation resolve.

Inspect pins with `sources [id]`. Only for requested cache setup, use `sources <id> --from <verified-local-tree>`. For a second workspace, `sources [id] --from-workspace <prepared-root>` restores missing pins from matching verified files, including cached files. Check the reported location and digest. A mismatching checkout needs investigation. Keep cached bytes and the SQLite index in the ignored `dossiers/.scratch/`. A read-only lookup needs no import or index build.

Use `search --kind relationship` to discover [participant keys](../../docs/reference/records.md#directed-relationships). Reuse the host's stable vocabulary across collections. Keep any naming convention in Guidance and leave address bindings, measured grants and deployment history with their owners.

## Record layout

Use [reference names](../../docs/how-to/write.md#names-that-survive-a-new-result) for the catalog. Name collections for enduring work, codebases for the implementation and systems for the interaction. Keep stable IDs through display changes. For earlier Spock records with question headings or no objective, follow [revision guidance](../../docs/how-to/workspace.md#revise-existing-records) in the authorized scope.

Use `evidence` to find registered calculations, executions and theorems. Locate their owners in the host project. Look for exact calculation scripts, raw inputs and units, test harnesses and retained outputs. Identify whether a replay uses local fixtures or a fork. For an existing Lean project, locate the toolchain pin, Lake configuration, source modules and imports. Keep build products out of the records. [Author](../author/SKILL.md) can register a reusable result once at its owner.

Keep shared Spock definitions and [mappings](../../docs/reference/records.md#shared-mappings) with the subject that owns the mechanism. Point other collections and system checks to the originals. Use `models [address]` and `related file:<path>` to identify consumers before moving an input. Follow native imports too. Preserve checkpoints and supporting measurements at host-owned paths.

For a project maintaining several implementations, look up `guidance` and `guidance <id>` across collections. When useful, keep a short central convention on where shared state and operations live, how to identify revisions and deployments, which units apply and where one transaction ends. Link to the owners of evidence. Project rules can tighten the default. [Author](../author/SKILL.md) can begin a full dossier even without a convention.

Existing standalone workspaces can stay as they are. Adding the configuration hides root-level guidance and investigations. Follow the [migration steps](../../docs/how-to/workspace.md#move-a-standalone-workspace) only when moving those records is in scope. Never convert historical material implicitly.

Use `index --status` for a read-only diagnosis. For requested indexing, run `index` and check its status again. The [SQLite index](../../docs/how-to/workspace.md#save-an-optional-index) is disposable. Reads work without it. Use `verify` and `impact` for the state of the evidence.

For a [read-only MCP connection](../../docs/reference/mcp.md), use `bin/dossier mcp --root <absolute-workspace>` with a client that starts a local process. Keep registration opt-in. Point each client at the intended project.

Use `doctor` for the Spock runtime. The [Dossier reader and optional Spock server](../../docs/reference/mcp.md#choosing-a-connection) have different roles. Keep active native execution opt-in. Lean is optional. Read saved evidence offline. For [new proofs](../../docs/how-to/prove.md), identify the host’s pinned Lean toolchain, Lake configuration and local imports. Check availability before rebuilding. Leave existing receipts intact when a tool is missing. Use the [plugin runtime instructions](../../docs/how-to/workspace.md#install-the-plugin-locally) if its pinned Spock is missing. Keep plugin dependencies out of the host project.

## Curate one reusable distinction

Use the [entry guide](../../docs/how-to/guidance.md). Look up `guidance <id> --json` and inspect the manifest, owner and direct users before editing. Preserve important dependent answers before changing the entry. Prefer improving an existing entry. Name the distinction with a noun phrase, such as **Ward authority and reader permission**. Give concrete instructions in the body. Keep current balances, installation facts, executable rules and conclusions in their owning records.

Use `new guidance <id> --title "…"` for shared terminology, units, authority and conventions in **Foundations**. [Group entries by subject](../../docs/how-to/guidance.md#organize-guidance-by-subject) when useful. Add `--in dossiers/guidance/accounting/debt` for a debt convention, or `--in guidance/accounting/debt` in a standalone workspace. Create folders as entries need them. Choose IDs unique across the library. To regroup an entry, move its whole directory with its review. Keep its leaf ID, `guidance/<id>` address and bare ID in consumer lists.

Follow each cited source and test a boundary where the guidance would mislead. Record the limit and a concrete event that warrants review. Use `guidance <id> --review` after that editorial review. If support is missing or disputed, leave the entry open and explain what would resolve it.

When authorized to connect the guidance, declare `guidance` at the narrowest consumer. A linked draft blocks dependent runs. After editing, use `impact` and report direct users, affected conclusions and any further checks needed. Reviewing an entry cannot authorize actions, supply a property or renew a model result or assessment.
