# Set up a Dossier workspace

[Documentation](../README.md) · [CLI reference](../reference/cli.md) · [Record formats](../reference/records.md)

Open your repository in Codex or Claude Code. If needed, [register the plugin](#install-the-plugin-locally) first. Tell [Workspace](../../skills/workspace/SKILL.md) which directories own the code and which records you want to share.

> Use Dossier’s Workspace skill to inspect this repository. We want module records under `modules/*/dossiers` and shared decisions at the root. Show me which records already exist, where new ones would go and which tools are available. Leave the files as they are.

Look for one project root containing the records and the files they cite. Check for an older layout before [initializing](#initialize-the-project) or [adding collections](#keep-records-near-their-owners). The commands below show the operations behind these requests. The agent runs `bin/dossier` from the plugin directory. Without `--root`, the CLI uses the current directory and never searches parent directories.

## Prepare the CLI

Ask Workspace to check the active plugin copy. It needs Node.js 22.18 or later on the 22 line, or 24.3 or later. Keep plugin dependencies out of the project you are studying.

**To find a command**, describe the task with `bin/dossier cli search "review changed inputs"`. Follow a match with `bin/dossier impact --help` for usage or `bin/dossier schema impact` for its inputs. Piping a command gives you [compact JSON](../reference/cli.md#output). Use `--text` to capture the terminal view.

**To read saved evidence**, try a lookup with Node alone. Expect `osm/operations/stop`.

```sh
bin/dossier search "stop quotes" --kind behavior --root examples/osm
```

**To run models**, use `bin/dossier doctor` to check for Spock 0.18.0. If it is missing, install the pinned runtime in the Dossier directory. The CLI prefers that copy and also accepts the same version on `PATH`.

```sh
npm ci --omit=dev --ignore-scripts
bin/dossier doctor
```

Once `doctor` reports Spock 0.18.0 you can [run the tutorials](../README.md#tutorials). The CLI also works independently of either host.

**To read Lean proofs**, use `bin/dossier evidence evidence/pool/capacity --root examples/pool --text`. Node can read the saved statement, axiom list and consumers. Rebuilding a theorem uses the project’s [pinned Lean and Lake installation](prove.md#check-the-declaration). A Spock-only project needs no Lean setup. The `doctor` command checks Spock alone.

**To connect a read-only client**, point an [MCP server](../reference/mcp.md) at one project root. This is optional. Codex and Claude Code can use the skills and CLI directly.

## Install the plugin locally

Choose a clean copy of the distribution at a stable path. You can ask your coding agent to handle this step before the skills are available.

> Register the local Dossier distribution at this path for the host I’m using. If another marketplace already uses the name `dossier`, show me its source before changing it. Report the active plugin directory and check the runtime there.

These are the registration commands from the distribution directory.

**Codex**

```sh
codex plugin marketplace add "$PWD"
codex plugin add dossier@dossier --json
```

**Claude Code**

```sh
claude plugin marketplace add "$PWD" --scope user
claude plugin install dossier@dossier --scope user
claude plugin list --json
```

Locate the active plugin directory containing `skills/`. Codex reports `installedPath`. Claude Code reports `installPath` and may identify a local source in `readFromFolder`. If the host uses a versioned cache, [check the runtime](#prepare-the-cli) in that directory after each update. Start a new session to load the skills.

## Initialize the project

> Initialize Dossier at the repository root. Keep Guidance central. Show me the configuration, ignore rule and catalog before creating any dossiers.

If Workspace finds records under `dossiers/`, `guidance/` or `investigations/` without `dossiers/workspace.json`, [identify the existing layout](#move-a-standalone-workspace) before initializing. In these examples `workspace` is the absolute project path.

```sh
workspace=/absolute/path/to/project
bin/dossier init --root "$workspace"
bin/dossier catalog --root "$workspace"
```

A new project starts with an empty catalog. `init` writes `dossiers/workspace.json` with version 1 and an empty `collections` array. It prepares `dossiers/guidance/foundations/` and `dossiers/investigations/` and adds `/.scratch/` to `dossiers/.gitignore`. Keep that ignore rule and the configuration in version control.

By default, `new codebase` and `new system` create `dossiers/<id>/dossier.json`. New investigations go in `dossiers/investigations/<id>/`. All collections share one [guidance library](guidance.md#organize-guidance-by-subject). Entries start in `dossiers/guidance/foundations/<id>/` unless you choose another subject folder with `--in`.

## Keep records near their owners

Add collection paths to `dossiers/workspace.json`. The central `dossiers/` collection is implicit. This configuration also discovers records in each module's `dossiers/` directory.

```json
{
  "version": 1,
  "collections": ["modules/*/dossiers"]
}
```

Use literal directories or a whole `*` segment for one directory level. Avoid overlapping paths, including patterns that could overlap when a new module appears. Discovery includes untracked records. It descends through grouping directories and stops at a manifest or a nested workspace. It skips hidden directories, symlinks, `node_modules`, `guidance`, `results` and `assessments`.

Ask Workspace to preview each destination with [`--dry-run`](../reference/cli.md#preview-writes) on `new`. Look for a concrete **parent directory** in `--in` and a folder named for the ID below it. These examples **create** two records beside the pricing module and a system dossier in the central collection.

```sh
bin/dossier new codebase feed --title "Price feed" \
  --in modules/prices/dossiers --root "$workspace"
bin/dossier new investigation delay --title "Quote update delay" \
  --objective "Measure the delay before the next eligible update." \
  --in modules/prices/dossiers/decisions --root "$workspace"
bin/dossier new system settlement --title "Debt settlement" \
  --in dossiers/systems --root "$workspace"
bin/dossier search --root "$workspace"
```

Look for `feed`, `investigations/delay` and `settlement`. The `manifest` field in `search --json` identifies the file to edit. Codebase and system dossiers share a workspace-wide ID namespace. Grouping folders never qualify an ID. If a record is missing, inspect the collection pattern and check for an enclosing manifest or nested workspace.

Keep the implementation, tests, deployments and observations with their maintainers. The `feed` dossier can [cite](sources.md) `modules/prices/src/feed.sol` and use `deploymentFiles` to select `deployments/feed.json`. [Author the behaviors](author.md) and [define the comparison](investigate.md) in their respective manifests.

After moving records, [look them up by address](explore.md) and check the links from related investigations.

## Curate the dossier outline

> Organize our dossiers for a reader who knows the system but has never seen this repository. Start with the interactions, then group implementations by subject. Check that every dossier has a home.

Ask Workspace to keep a single reading order in `dossiers/navigation.json`. Start with `bin/dossier navigation --root "$workspace" --text`. For the two dossiers above, save the following file. The investigation stays in its own collection.

```json
{
  "version": 1,
  "groups": [
    {"title": "Systems", "dossiers": ["settlement"]},
    {"title": "Modules", "groups": [
      {"title": "Prices", "dossiers": ["feed"]}
    ]}
  ]
}
```

Choose headings that will help the next reader. A small workspace can start with `{"version":1,"dossiers":["feed"]}`. Give a shared mechanism one home and link to it from other behaviors. Title changes and directory moves can keep the same ID. To reorder the sidebar, move the ID in this file.

```sh
bin/dossier navigation --root "$workspace" --check
```

When an author adds or retires a dossier, update the outline in the same change. Open **Dossiers** and filter by **Prices** to confirm the route. A reader can still find an omitted dossier under **Unfiled**. If an expected ID is missing from discovery, check the workspace configuration and `manifest` before removing it. The [format](../reference/records.md#dossier-outline) also describes the default order.

## Check the layout from a second module

Before adding every module, ask Workspace to follow one dependency across the proposed boundary.

> Our price feed and vault are maintained separately. Show me where the feed’s read rule, the vault’s response to an invalid price and our decision to change feeds would each live. Trace the proposed decision back to the exact checks. Flag any evidence outside this checkout.

Keep the feed’s read rule beside the feed. Put the vault’s response beside the vault if its implementation determines the response to a supplied value. Put a guarantee about the [combined sequence](../explanation/systems.md) in a system dossier. A central investigation can refer to checks in both local collections and own an alternative configuration. It can also depend on a system check if the outcome turns on the order of calls.

Try the layout with one real record. Ask a second agent at the repository root to locate it by subject without being told its path. Check that the returned manifest, cited files and incoming dependencies match the proposed ownership. A fresh checkout is useful here. A local draft can appear in your catalog while the rest of the team sees no record at all.

### Resolve discovery failures

| Symptom | What to inspect |
| --- | --- |
| Only the central records appear | Check the selected root and `collections`. `modules/*/dossiers` misses `modules/prices/oracles/dossiers`. A separate workspace inside a module also stops discovery. |
| A local investigation is invisible | Look for an enclosing `dossier.json`. Put the investigation in a sibling folder below the collection, outside that dossier. |
| Two records claim the same ID | Compare their responsibilities. Bring edits to the same rule back to its owner. Assign distinct IDs to genuinely different records and update their references. |
| A new collection overlaps an existing one | Remove redundant patterns. A group inside `dossiers/` already belongs to the central collection. |

Reopen the catalog before building the index. For the first substantive pass, [plan the dossier with Author](commission.md).

## Save an optional index

For repeated lookups in a large workspace, ask Workspace to build a local SQLite index and report its status. A one-off lookup works without this step.

```sh
bin/dossier index --root "$workspace"
bin/dossier index --status --root "$workspace"
```

Expect `current`. A successful build atomically replaces `dossiers/.scratch/index.sqlite`. Keep this file private. It can contain catalog details and saved reports. The build ensures the local ignore rule.

If status is `missing`, `invalid` or `stale`, read-only lookups and Explorer fall back to an in-memory index. Rebuild when convenient. If you suspect damage, discard only `index.sqlite`. The adjacent [source cache](sources.md) may hold the only local copy of a pinned file.

A current index can contain stale results. Dossier checks the index format, workspace path, Spock version and filesystem metadata for reuse. [Review the evidence](review.md) with `impact` and `verify`, which read the workspace directly. Rebuilding leaves all results and assessments unchanged.

## Move a record between collections

1. Run `catalog`, `impact` and `verify` for the address and retain their output. Preserve any decision you need to reproduce with [an investigation bundle](investigate.md).
2. Move the entire record folder, including `results/` and `assessments/`. Keep the leaf ID and internal IDs. Leave cited inputs at their existing paths where possible.
3. Update workspace-relative paths wherever an input moved, including model imports, scripts and citations. Dossier does not rebase references.
4. Repeat the three commands. Expect the same logical address and a new manifest path. Resolve missing inputs and review any change in [evidence status](../reference/results.md) before relying on a prior answer.

## Move a standalone workspace

**Preserve the original project and matching tools first.** Check the collection root before writing a configuration file.

| Existing files | Action |
| --- | --- |
| `dossiers/dossier.json` or `dossiers/investigation.json` | A manifest occupies the collection root. Dossier 0.5.x rejects this layout. For a 0.3.x project, retain the original environment and re-author selected behaviors in a separate workspace. Run fresh Spock checks. |
| `dossiers/workspace.json` | The project already uses configured collections. Follow the [record move](#move-a-record-between-collections) above. |
| Dossiers directly under `dossiers/`, investigations directly under `investigations/` and shared entries anywhere under `guidance/`, with no workspace configuration | Standalone workspaces already support guidance folders. Migrate if you need to group dossiers or investigations or add collections. |

To migrate a standalone Spock workspace, save the full `catalog`, `impact` and `verify` output first. Check for destination conflicts. Move the contents of `guidance/` and `investigations/` into `dossiers/guidance/` and `dossiers/investigations/`, preserving subject folders, reviews, results and assessments. Keep existing dossier directories in place.

Run `init` **after** the move. Adding `dossiers/workspace.json` manually would immediately hide the former root-level guidance and investigations. If `init` refuses the change, inspect the path it reports. Update moved inputs and compare the inventory, dependencies and evidence with the saved output.

## Revise existing records

Earlier Spock builds can share a version label while using different record formats. Keep a copy of the project and the exact plugin that read it. Work on a separate copy until the new reader can account for every retained record.

1. Keep the IDs. Replace question headings with [declarative names](write.md). Give each investigation and trial a one-line `objective` that captures its decision conditions. Retain the original `question` only as optional provenance.
2. Compare duplicate inputs with the maintained files before replacing them with [citations](sources.md). Separate implementation exercises from [measurement evidence](observe.md). Repair invalid manifests at the reported paths.
3. Run `impact`. Changes confined to dossier, section or investigation titles or the optional question leave the modeled inputs unchanged. A revised behavior, check title, shared convention or objective can reopen an assessment or comparison while the Spock result stays current.
4. Review changed guidance. Run fresh checks for older combined receipts and any missing or stale results. [Assess each applicable layer](review.md) independently.
5. Recompute affected comparisons, including those given a new objective. Reconsider withdrawn findings against the new comparison. Never transplant a prior comparison ID. Verify the retained answers and record any counterexamples or remaining gaps.
