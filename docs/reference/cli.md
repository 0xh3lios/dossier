# Dossier CLI

Use `--root` to select a workspace and a [logical address](records.md#addresses) to select a record. Reading saved results requires Node.js alone. `verify` reads existing evidence. `check` runs Spock and can replace saved results. See [command effects](#command-effects) before choosing a command.

[Documentation](../README.md) · [Spock](spock.md) · [Records](records.md) · [Results](results.md)

```text
bin/dossier <command> [arguments] [--root <directory>] [--json | --text]
bin/dossier help [command]
bin/dossier --version
```

`bin/dossier` is relative to the plugin directory. The flags `--help` and `-h` also display help. `--root` selects an existing project directory and defaults to the current working directory except for [MCP](mcp.md), which requires an explicit root. Record paths, `--in` and trial input paths resolve inside that workspace. Relative paths for `--from` and `--out` resolve from the invoking process's working directory.

[Command effects](#command-effects) · [Discovery](#command-discovery) · [Output](#output) · [Runtime](#runtime) · [Workspace](#workspace-commands) · [Lookup](#lookup-commands) · [Evidence](#evidence-commands) · [Previews](#preview-writes) · [Exit status](#exit-status) · [Explorer](#explorer) · [Skills](#plugin-skills)

## Command effects

An agent can read a saved comparison, run an experiment or replace evidence. The command and its flags determine which of those happens. For a read-only request, check both the command and any file edits the agent proposes.

| Requested work | Command to expect | Persistent effect |
| --- | --- | --- |
| Find a method or tactic | `methods` | Advisory reading only. No model, workspace or index writes. |
| Find records and follow citations | `navigation`, `catalog`, `search`, `related`, `relationships`, `guidance`, `sources` | Read only, unless `--review`, `--from` or `--from-workspace` is present |
| Serve one project to an agent | [`mcp --root <directory>`](mcp.md) | Read-only stdio. Requires an explicit root and uses MCP framing instead of `--text` or `--json`. |
| Inspect a theorem or host result | `evidence [address]`, `search --kind theorem`, `related` | Reads the saved [evidence](evidence.md) offline |
| Check a theorem in a trusted Lean project | `prove <evidence-address>` | Runs Lake and Lean on the declared files and replaces the receipt even on failure |
| Inspect or stage a Certora project | `certora <dossier>/<run> [--out <dir>]` | Reads the selection. `--out` stages only the declared inputs in a new directory. |
| Retain a local Prover run | `certora <dossier>/<run> --from <dir>` | Checks the native inputs, saves the report and inventory and updates the run entry. No Prover execution. |
| Record a host result | `attest <evidence-address> --basis <text> [--failed]` | Saves the reviewer’s outcome and input fingerprints. The host performs the calculation or execution. |
| Read a model or compare settings | `models`, `models <address> --structure`, `compare` | Read saved data offline |
| Refresh a compiler inventory | `models <id> --capture [--dry-run]` | Replaces only `results/models.json` beside the dossier. A dry run previews the selection without invoking Spock. |
| Inspect the selected model | `lint [address] [--no-search]` | Runs Spock diagnostics in temporary directories. Leaves evidence and assessments unchanged. |
| Reproduce native results | `replay [address]` | Executes Spock in temporary directories and leaves the workspace unchanged. |
| Evaluate the evidence already on disk | `verify`, `impact` | Read only, including when an outcome is missing or stale |
| Inspect proposed changes | `new`, `check` or `investigate` with `--dry-run` | Read only. No model execution |
| Test a different premise temporarily | `trial` | Spock runs for new checks. No result or assessment is saved |
| Refresh saved results | `check`, `investigate` | Replaces results for the selected checks and any standing references in scope |
| Record a review | `assess`, `guidance <id> --review` | Replaces an assessment or guidance review |
| Archive a comparison | `freeze` | Creates a separate workspace, including the underlying evidence |

Edits the agent makes with its own file tools are separate. For example, `trial` leaves the catalog unchanged, but an agent that writes a new `.spock` extension in the repository has created a file. A preview covers only that CLI invocation.

## Command discovery

```sh
bin/dossier cli search "review changed inputs"
bin/dossier impact --help
bin/dossier schema impact
```

`cli search "<task>"` searches the local command list. Quote the task as one argument. It returns up to five ranked matches with `command`, `summary` and `writes`. Use `search` for workspace records. A command search never executes a match.

`schema <command>` describes the invocation, including positional arguments, option types, required flags, choices, file effects and an example. Include both words of a subcommand, as in `schema new investigation`. Use [record formats](records.md) for the content of manifests and trial inputs. Discovery and help work without a workspace, model engine or network connection.

The schema describes **inputs to a command**. It includes `usage`, `arguments[]`, `options[]` and `example`. Each argument or option has a `name`, `type` and `required` flag. Options can include `choices`. The `writes` field is `null` for commands without persistent writes. For commands with conditional effects, read the text and compare it with the proposed flags. For example, `schema sources` describes writes only for `--from`. The [JSON views](results.md#json-views) describe the responses.

## Output

| Invocation | Result | Command error |
| --- | --- | --- |
| Terminal | Human-readable text | Text on standard error |
| Pipe, redirected output or captured process | One compact JSON value | JSON on standard error, empty standard output |
| `--json` | JSON in any environment | JSON on standard output for callers that parse every response |
| `--text` | Human-readable text in any environment | Text on standard error |

Help and version default to text. Command search and `schema` default to JSON. Terminal JSON is indented. Use one output flag at a time. Scripts that parse the older text view should add `--text`.

Node can write runtime warnings to standard error, including a SQLite warning on some supported versions. Scripts that need a single JSON response on both success and failure should use `--json` and read standard output.

A command error has an `error` string in JSON. An [evidence result](results.md#json-views) can have a nonzero [exit status](#exit-status) and still produce a full result on standard output. For instance, a refutation can be the answer.

## Runtime

| Component | Requirement |
| --- | --- |
| Node.js | 22.18.0 or later on the 22 line, or 24.3.0 and later. Catalog queries use built-in SQLite with FTS5. |
| Spock | 0.18.0 for model execution. Dossier uses the bundled platform binary when present, otherwise `spock` on `PATH`. Install the pinned runtime with `npm ci --omit=dev --ignore-scripts` in the plugin directory. |
| Lean and Lake | Only for [rechecking a named theorem](../how-to/prove.md). The pool pins Lean 4.24.0. Spock’s own proof mode is separate. |
| Z3 | On `PATH` for induction, including a `check` that Spock routes to proof. |

`doctor` reports `version`, `node` and `spock` after checking the Spock executable. The probe allows five seconds. Reading saved results requires only Node.js. See [execution](results.md#execution) for model limits.

## Workspace commands

| Command | Effect |
| --- | --- |
| `init` | Prepares `dossiers/guidance/foundations/` and `dossiers/investigations/`. Adds `dossiers/workspace.json` and the scratch ignore rule if missing. Preserves an existing configuration. Refuses a switch that would hide standalone records. |
| `new codebase <id>` or `new system <id>` | Creates a dossier with an empty `modules` array, summary `Scope pending` and revision `unrecorded`. |
| `new investigation <id> --objective <text> [--baseline <check>] [--question <text>]` | Creates an investigation with empty `checks`. The baseline must name an existing dossier check. The original question is optional provenance. |
| `new guidance <id> [--in <parent>]` | Creates a draft of kind `convention` in the shared library. Defaults to the `foundations/` folder. |
| `guidance <id> --review` | Records fingerprints of the complete entry and cited sources in an adjacent `review.json`. Replaces the previous review. |
| `sources [id]` | Reports registered pins, expected digests and local availability. Supply the registry ID without `@`. |
| `sources [id] --from-workspace <directory>` | Restore missing files from the other workspace's verified checkouts or cache. Select all pins or one alias. The repository, commit, file path and digest must match. |
| `sources <id> --from <directory>` | Validates every declared file against the supplied local directory before caching verified bytes. Reports availability using normal [source resolution](records.md#source-citations). Leaves the checkout unchanged. |
| `index` | Builds a replacement SQLite index and installs it atomically at `dossiers/.scratch/index.sqlite`. |
| `index --status` | Reads the index status, one of `missing`, `invalid`, `stale` or `current`. Returns a reason when available. A current index can contain stale evidence. |

All `new` commands accept `--title <text>`. The default expands the ID into words. The command adds the ID directory under the chosen parent and refuses an existing destination.

- For dossiers and investigations, `--in` requires a configured workspace and names a concrete collection or group.
- After creating a dossier, the CLI suggests its next step in `next`. Place the ID in [the reading outline](../how-to/workspace.md#curate-the-dossier-outline). The creation command leaves the outline for the author to edit.
- For guidance, `--in` names a [subject folder](../how-to/guidance.md#organize-guidance-by-subject) at any depth below `dossiers/guidance/` or, in standalone workspaces, `guidance/`. Use a workspace-relative path such as `dossiers/guidance/accounting/debt`.

`init`, `index` and a verified source import ensure `dossiers/.gitignore` contains `/.scratch/`. Index validation checks metadata, counts, workspace location, format, engine version and watched paths. Catalog, model inventory, check comparison, search, related, guidance reads and Explorer catalog queries use a current index or a read-only in-memory projection. Verification, impact, execution, assessment, review and source access read workspace files directly.

## Lookup commands

| Command | Selection |
| --- | --- |
| `navigation [--check]` | Ordered [dossier outline](records.md#dossier-outline). JSON includes `file`, `mode` (`curated` or `folders`), direct `dossiers`, nested `groups` and `issues`. Text pairs each ID with its title. |
| `catalog [address] [--participant <name>]` | Inventory or focused record. Accepts `guidance` and `guidance/<id>` as well as dossier and investigation addresses. The participant filter matches a declared actor name exactly on behaviors and retains investigations referencing their checks. An unmatched participant is an error. In text output, a focused selection includes linked conditions or complete comparison groups. An exact investigation check appears first with a command to open the full comparison. |
| `models <address> --structure` | Read [operations, environments, theorems and selected properties](models.md). A component, operation or environment address implies `--structure`. |
| `models [address]` | Groups uses of the same specification, extension and authored model in the selected catalog. Omit the address to include roles across the workspace. |
| `compare <exact-check> --with <exact-check>` | Compares two saved check records by address. Both standing checks and checks local to investigations are eligible. A result file is optional. |
| `methods [address] [--skill <skill>] [--topic <topic>]` | List [methods and tactics](../how-to/methods.md) with optional intersecting filters, or use one exact address without filters. JSON contains `items` and `issues`. An item has `origin`, relative `path`, `address`, `title`, `summary`, `skills` and `topics`. Exact lookup adds `body`. Invalid project pages produce diagnostics and exit 2. The advice is separate from evidence and available without initialization. |
| `guidance [id]` | Shared entries or one entry with review details and direct users. Supply the bare ID. The `manifest` field in JSON locates the entry on disk. |
| `search [words] [--kind <kind>]` | Ranked records. Quote several words as one argument. Omit the words to browse. |
| `relationships [participant] [--direction in\|out\|both] [--relation kind]` | [Directed relationships](records.md#directed-relationships) across all collections. Follow an exact participant key. Direction defaults to both. A specific direction requires a key. The kind selects the domain meaning. |
| `related participant:<key>` | Address links for one endpoint. Open a relationship address with `catalog` or `impact` to inspect the owner and the associated proposition. |
| `related <address>` | Incoming and outgoing links for an exact record and its descendants. Choose an individual record within a group such as `investigations`. |
| `related file:<path>` | Incoming links to the exact workspace path or `@id/path`, without a line range. An unknown target is an error. |
| `impact [address]` | Behavior titles, propositions, Certora selections, Spock checks and bounds, inventory gaps, changes, suggested actions and affected findings. Includes dependent withdrawals without expanding the check selection. |

`search`, `relationships` and `related` accept `--limit <n>` from 1 to 200, default 30, and `--offset <n>` starting at 0. All three return arrays. Empty matches return `[]`.

Search kinds are `dossier`, `section`, `behavior`, `proposition`, `certora`, `component`, `operation`, `environment`, `relationship`, `check`, `investigation`, `guidance`, `theorem`, `calculation` and `execution`. Every search word must match a token prefix. Exact addresses rank first, then weighted text matches. Indexed fields include title, summary, address, manifest, status and context. Dossier and section searches include their [coverage goals](records.md#coverage-goals). Dossier and behavior searches include linked conditions. Investigation searches include comparison groups. Check context includes projected observations, assessment rationales and symbols from current [saved models](results.md#native-model-details). Search excludes raw cited files, native reports and the investigation's original question.

To follow an accounting effect from the affected claim, run `bin/dossier --root examples/pool relationships pool/claim --direction in --relation accounting`. An entry describes a relationship. Only the nested `proposition` carries the linked check’s result. Its `freshness`, `status` and `applicability` describe different decisions. Follow `behavior` for the rule and `sources` for the implementation. A search hit marked `documented` means that the relationship was authored.

### Reading model differences

```sh
bin/dossier --root examples/osm models --json
bin/dossier --root examples/osm compare osm/operations/stop/validity \
  --with investigations/withdraw/clear --text
```

`models` uses the authored model name even when multiple runs selected the generated `dossier_snapshot` model. Each group’s `uses[]` describes the proposition, limits, input selection, [starting evidence](results.md#starting-evidence), status and roles within the selected records. The same check can appear as a standing rule and a baseline. `details` distinguishes available, truncated and unavailable native summaries. Only current runs supply native settings.

`compare` returns the two addresses, a list of field differences and warnings. Inspect `init`, `next`, terminal and deadlock settings alongside the exact properties. Values under `bind.<name>`, `observed.<key>` and `constant.<name>` distinguish a mapping change from a measurement or a different constant. A missing value on one side appears as `null` in JSON. The oracle example changes the next request while keeping the property and checkpoint fixed.

Both commands return 0 for a successful lookup, including checks with different verdicts. Missing settings limit the comparison. Even an empty list of differences cannot establish equal reachable states. Read the specification, then [decide what carries over](../explanation/reuse.md).

### Link direction

A `related` row has a source (`from`), a relationship (`relation`) and a target (`to`). The result includes both incoming and outgoing links for a selected record. Each row describes one direct relationship. Following a chain through multiple records requires more than one lookup.

| `relation` | `from` | `to` |
| --- | --- | --- |
| `contains` | Dossier, section, behavior or investigation | Immediate child record |
| `baseline`, `uses` | Investigation | A standing dossier check |
| `guidance` | Record declaring an entry | `guidance/<id>`. A child can inherit this entry without a link of its own |
| `deployment` | Investigation check | Dossier supplying an installation or peer |
| `source` | Behavior, check, component, operation, environment or guidance entry | Cited `file:<path>`, including inherited citations. Several line ranges can share one link |
| `input` | Check, dossier or fact | File used by the model, mapping, initial replay, measurement, proof project, exercise or deployment definition |
| `models`, `defines` | Dossier or component | Described component or environment, or an operation on the component |
| `calls` | Operation | Another described operation called directly in Spock |
| `step` | Operation or environment | Operation cited by an authored step |
| `compiled-with` | Check | Described operation in its compiled initializer or next-action dependencies |
| `environment` | Check | Its authored execution environment |
| `mathematics` | Operation | Related Lean theorem |
| `support` | Behavior, check or investigation | Theorem, calculation or execution used by the consumer |
| `output` | Calculation or execution | Retained result of a host exercise |

For example, `related osm/operations/stop/validity` returns an incoming `baseline` link from `investigations/withdraw` and an outgoing `source` link to `file:src/osm.sol`. The source link alone does not identify the lines under review. The behavior's `sources` field retains the line ranges. Search and links cover declared records and inputs. They cannot discover an undeclared code dependency.

## Evidence commands

`models <id> --capture` compiles the selected dossier’s standing programs and saves a [shared inventory](models.md#compiler-inventory). The optional `--dry-run` reports its destination and check count. This command runs no search. `verify` and `impact` list inventory warnings in `modelIssues` separately from `gaps`. These warnings alone leave exit status unchanged.

For `check`, `verify` and `impact`, an omitted address selects the whole workspace. Use a [dossier, section, behavior or check address](records.md#addresses), `investigations`, or an individual investigation address. Selectors include descendants. For a saved theorem or host record, use `verify` or `impact` with `evidence/<owner>/<id>`. `check` runs Spock. It never rebuilds Lean. For shared guidance use `guidance <id>` instead. Selecting an investigation or one of its checks includes **all its referenced dossier checks**. Running the selection replaces their results too. Selecting a dossier check leaves investigations that reference it outside the run.

| Command | Effect |
| --- | --- |
| `evidence [address]` | Read all saved facts or one exact address. Check the current status before using a previous receipt. |
| `prove <evidence-address>` | Build a trusted Lean project and inspect the named declaration. Replaces the receipt. A failed or unavailable proof exits 2. |
| `attest <evidence-address> --basis <text> [--failed]` | Record a calculation or implementation exercise after running it independently. Never executes the host method. |
| `lint [address] [--no-search]` | Inspect prepared models, including extensions and bound constants. Returns one [native diagnostic report](spock.md#model-diagnostics) per check. Use `--no-search` for static findings. |
| `replay [address]` | Reproduce native Spock outcomes and initial replays in temporary directories. Read the saved comparison without replacing results or renewing reviews. |
| `certora <dossier>/<run> [--out <dir> \| --from <dir>] [--dry-run]` | Inspect the [Dossier project](certora.md), stage it at a new path, or retain a completed local run from its native directory. The two path options are mutually exclusive. |
| `verify [address]` | Reads saved results and applicability, reports coverage and sets an exit status. Runs no models. |
| `check [address]` | Runs Spock for every selected check and replaces individual result files. Leaves assessments unchanged. |
| `assess <check> --basis <text> [--layer <layer>]` | Requires an exact check address, current conclusive result and supporting inputs. Replaces the named `implementation`, `operation` or `reasoning` assessment while preserving the others. Without `--layer`, replaces the assessment with a single rationale for every required layer. |
| `trial <file.json>` or `trial -` | Reads an investigation from a workspace file or standard input. Requires at least one new check. Runs only new checks, returns them as `model-only` and reads existing references without refreshing them. Saves nothing. |
| `investigate <id>` | Runs the equivalent of `check investigations/<id>` and returns the investigation view, including any current comparison and finding. |
| `freeze <id> --out <new-directory>` | Exports a [current comparison](results.md#comparisons) to a new workspace under an existing parent. Reloads the copy and compares the saved results before publishing the directory locally. Runs no models. |

`investigate` and `freeze` take a bare investigation ID. A frozen workspace includes participating checks, deployment owners, relevant guidance, reviews, native inputs, mappings, initial observation files, evidence and **whole cited files**, even for line ranges. It preserves host input paths and stores selected pins under `archived-sources/<id>/` with a new registry. A withdrawn finding is omitted. Record manifests used as independent evidence prevent export. A dossier retained only for deployment identity can have an empty inventory.

## Preview writes

Use `--dry-run` with `new`, `check`, `investigate`, `models --capture` or `certora --from` / `--out` to inspect the intended writes. No files change and Spock does not run. A valid Spock preview exits 0 even if the selected checks have no saved result. A [Certora import preview](certora.md#comparing-a-rerun) reads the supplied outcomes and returns their exit status. Invalid selections or blocked inputs can exit 2. Previewing cannot establish that execution or a future write will succeed.

```sh
bin/dossier new codebase queue --root examples/osm --dry-run
bin/dossier investigate withdraw --root examples/osm --dry-run
```

- `new` validates the draft and returns `dryRun: true`, the destination `path` and the proposed `record`.
- `check` and `investigate` return `dryRun: true` and `checks[]`. Each row identifies the `address`, `mode`, `model`, result `path` and proposed `action` (`create` or `replace`). A row marked `referenced` comes from a dependency outside the selected address. The example includes both the standing stop check and the new clearing check.

Use `verify` to read evidence, `trial` to run an unsaved comparison and `--dry-run` to see which files a saved run would touch.

## Exit status

For `check`, `verify`, `investigate` and `trial`, the first applicable row wins.

| Code | Condition |
| --- | --- |
| **2** | Command error, empty selection, stale or unrun result, `error`, `inconclusive`, pending review or assessment, or a gap in the selected inventory. |
| **1** | At least one `violated` or `diverges` result in an otherwise complete selection. |
| **0** | Every selected native result is current and positive, with no outstanding requirements in scope. A successful exit cannot validate a prose conclusion. |

Authors’ remaining work appears separately under [coverage goals](records.md#coverage-goals). A listed item alone cannot change the exit status.

`verify` and `impact` accept [proposition and Certora rule addresses](propositions.md). A statement selects its uses. A rule selects its own result and the prerequisites it declares. A saved verification can stand on its own without a Spock check. `check`, `lint`, `assess` and `replay` act on Spock selections. Use `certora <dossier>/<run>` to inspect the verification project.

For `certora --from`, including its dry run, a rejected input, unconfirmed prerequisite, missing rule or inconclusive selection exits 2. A recognized violation in an otherwise conclusive selection exits 1. All selected declarations verified exits 0. Inspect `outcomes` even on a nonzero exit. The command can retain partial or negative results. A rejected directory leaves the earlier files in place.

A check or an authored proposition clears the empty-behavior diagnostic. An open proposition exits 2 when selected directly. A wider review lists the gap without letting that open item alone determine the outcome. `verify` cannot judge whether that check supports every sentence. For a whole behavior or wider selection, compare the behavior titles and check titles in `impact`, then [review the properties](../how-to/review.md#review-what-a-reader-could-rely-on) in `catalog` and the specification. The coverage reminder leaves the exit code unchanged.

Inventory gaps include empty dossiers or sections, behaviors with neither propositions nor checks, investigations without checks or references, and declared guidance awaiting review. A withdrawn finding counts when the whole investigation is selected, including workspace verification. A single check can still stand independently. Trials evaluate new outcomes and referenced checks without a workspace coverage test. A `model-only` result can exit 0. An unresolved initializer or required starting replay, or a group that fails `sameBindings`, makes a trial exit 2. Inspect `start.issues`, `groupIssues` and the individual verdicts. A saved investigation also reports failed binding agreements as gaps.

`navigation --check` exits 2 if the outline is missing, unusable or has placement issues. Plain `navigation` returns the usable order and any issues. Neither command changes evidence or the index.

Other commands return 0 on success and 2 on errors. `sources` also returns 2 for any selected file with status `missing`, `mismatch` or `error`. `impact` and `index --status` can report problems while exiting 0.

`lint` exits 0 when Spock returned diagnostics for every selection, even if a warning or `coverage-unavailable` note needs attention. It exits 2 for an empty selection, a command error or a missing report. The output never changes a check’s outcome.

### Reproducing a saved outcome

`replay` exits 0 when every selected Spock result reproduces, including a refutation or divergence. It exits 2 on an empty selection, unavailable input, stale or incomplete result, execution error or different report. It compares the engine, input digest, verdict and native report including witnesses and counters, excluding elapsed time. A changed witness can require inspection even when the proposition has the same verdict. Initial traces have their own input and outcome comparison. A relationship address selects its linked proposition, or the owning behavior's checks when it names no proposition.

Each row reports `reproduced`, `different` or `unavailable`, with a reason where applicable. Inspect `saved`, `actual` and `applicability` independently. Reproduction covers Spock alone. Pair it with `verify` or `impact` for correspondence and findings. Use `check` only to replace the saved results.

### Example exit statuses

The [oracle example](../../examples/osm/dossiers/osm/dossier.json) has a reviewed counterexample and several known gaps. These selections use `--root examples/osm` and read the same saved evidence.

| Selection | Exit | Reason |
| --- | --- | --- |
| `verify osm/quotes/read` | 0 | The design check holds and the recorded trace matches. Both have the required reviews. |
| `verify osm/quotes` | 2 | The wider section also includes `osm/quotes/permissions`, a behavior without checks. |
| `verify investigations/withdraw/clear` | 1 | The clearing check holds. The included baseline `osm/operations/stop/validity` is violated. |
| `verify` | 2 | Three behaviors lack checks. Incomplete coverage takes precedence over the violation. |

The last two selections illustrate why a caller should read `checks[]` and `gaps[]` before summarizing an exit code. A narrower query can explain a result, but it changes the scope of the answer.

## Explorer

`explore [dossier] [--port <port>]` starts a read-only HTTP server on `127.0.0.1` and prints the URL. The default port is 3677. The accepted range is 0–65535, with 0 requesting an available port. The process stays open until stopped.

The optional selection accepts an ID, a dossier directory or the path to `dossier.json`. A relative path starts at `--root`. Use the same workspace root for either invocation.

```sh
bin/dossier --root examples/pool explore pool --port 0
bin/dossier --root examples/pool explore dossiers/pool/dossier.json --port 0
```

The focused reader discovers configured owner locations and reads the selected dossier, its evidence and the guidance it cites. Search, source access and connections use this selection. Dossier investigations and other owners’ inventories remain outside the view. A cited fact can still come from another owner. The reader uses an in-memory projection and leaves the workspace index untouched. Omit the selector to browse the full workspace.

### Record links

[Explorer reference](explorer.md#record-links) covers record URLs, scope, view controls, the change feed and the read-only HTTP interface.

## Plugin skills

| Skill | Task |
| --- | --- |
| [workspace](../../skills/workspace/SKILL.md) | Project setup, collections, source pins, indexing, shared Guidance and local tactics |
| [explore](../../skills/explore/SKILL.md) | Read existing records, evidence and gaps |
| [author](../../skills/author/SKILL.md) | Maintain behaviors and independent propositions, Certora selections, shared Spock operations and selected Lean proofs |
| [observe](../../skills/observe/SKILL.md) | Establish or refresh operational evidence |
| [investigate](../../skills/investigate/SKILL.md) | Test a decision and compare alternatives |
| [review](../../skills/review/SKILL.md) | Challenge coverage and reassess previous answers after a change |
