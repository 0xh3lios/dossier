# Records and addresses

A **logical address** identifies a record across the CLI, Explorer and MCP. A **file path** locates the material to edit. Moving a section from `dossier.json` to `behaviors/withdrawals.json` can preserve every address in the section.

[Documentation](../README.md) · [Spock](spock.md) · [Commands](cli.md) · [Results](results.md)

Manifests are UTF-8 JSON objects. The [record types](../../src/types.ts) describe the shapes. The [reader](../../src/schema.ts) rejects unknown fields. Generated [receipts](results.md#receipts) live separately.

[Owners](#record-ownership) · [Layout](#workspace-layout) · [Addresses](#addresses) · [File paths](#file-paths) · [Sources](#source-citations) · [Guidance](#guidance) · [Dossiers](#dossiers) · [Coverage goals](#coverage-goals) · [Conditions](#conditions) · [Checks](#checks) · [Deployments](#deployments) · [Snapshots](#snapshots) · [Investigations](#investigations) · [Comparison groups](#comparison-groups)

## Record ownership

A record has a logical identity, a location in the project and a representation in the catalog. An agent reading the catalog can follow the `manifest` field to the file that owns the claim. Only the authored fields in that file belong in a new manifest.

| Information | Source of record | What the catalog adds |
| --- | --- | --- |
| [Theorem, calculation or execution](evidence.md) | A dossier’s optional `facts` list and host-owned files | A separate `evidence` inventory with status, receipt and consumers |
| [Proposition and its evidence](propositions.md) | The behavior’s optional `propositions` array | Statements under the owning behavior, links to checks, facts and saved verification |
| Behavior and its standing checks | `dossier.json` or `behaviors/<section>.json` | Addresses, resolved deployments, observations, results and assessment status |
| Decision and alternatives | `investigation.json` | Expanded references, new check results, comparison digest and the finding if still supported |
| Convention or interpretation | `entry.json` | Review status, changed inputs and direct users |
| Source, measurement or model | Cited workspace files or a source pin | The part relevant to the check, such as bound values or the saved model summary |
| Outcome or assessment | Generated [receipt](results.md#receipts) beside the owner | Current freshness and applicability computed against the project files |

For example, the [withdrawal investigation](../../examples/osm/dossiers/investigations/withdraw/investigation.json) contains a `baseline` address and one local `checks` entry. Its catalog view contains the baseline's full check under `references[0]`. An agent preserving a new investigation should copy the address into `baseline` or `uses`. The authored schema rejects `references`, `result`, `freshness` and other fields supplied by the reader.

## Workspace layout

| Path from the workspace root | Contents |
| --- | --- |
| `dossiers/workspace.json` | Configuration with `version` equal to 1 and `collections` an array of additional collection paths |
| `dossiers/<id>/behaviors/<section>.json` | A section listed by ID in the manifest, including its behaviors, propositions and local checks |
| `dossiers/<id>/certora/runs.json` | [Dossier-owned verification projects](certora.md), selections and references to retained outputs |
| `dossiers/<id>/spock/models.json` | [Components, operations and execution environments](models.md) |
| `dossiers/<id>/results/models.json` | Optional compiler inventory, regenerated with `models <id> --capture` |
| `dossiers/<id>/results/certora/<run>/` | Retained native report and input inventory |
| `dossiers/<id>/dossier.json` | Default location for a codebase or system dossier |
| `dossiers/investigations/<id>/investigation.json` | Default location for an investigation |
| `dossiers/guidance/foundations/<id>/entry.json` | Default location for a shared guidance entry. Its review goes in the adjacent `review.json`. |
| `dossiers/navigation.json` | Optional [reading order](#dossier-outline) for discovered dossiers |
| `dossiers/sources.json` | Optional registry of pinned sources across collections |
| `dossiers/.scratch/` | Ignored SQLite index and verified source cache |

A configured workspace always includes `dossiers/`. A configuration such as `{"version":1,"collections":["modules/*/dossiers"]}` adds one collection per matching module. Each `*` occupies a whole segment and matches one directory. Collection patterns must be disjoint, including possible matches and ancestor paths. The reader checks overlap case-insensitively.

A dossier or investigation can sit under any group below a collection. Literal collection and group names exclude `*`, `?`, square brackets and braces. Each record occupies its own directory. Discovery stops at a manifest or nested workspace. It skips hidden directories, symlinks, `node_modules`, `guidance`, `results` and `assessments`. A collection root cannot itself hold a dossier or investigation.

Without `dossiers/workspace.json`, standalone discovery reads dossiers and investigations only in immediate child directories of `dossiers/` and `investigations/` respectively. The standalone library lives at `guidance/` under the workspace root. See [workspace setup and migration](../how-to/workspace.md).

In either layout, guidance discovery follows subject folders to any depth and stops at `entry.json` or a nested workspace. Each new entry requires at least one folder between the library root and its ID directory. Subject folders follow the same naming rules as collection groups. Reserve `entry.json` and `review.json` for files.

New guidance IDs exclude `node_modules`, `guidance`, `results` and `assessments`. Existing entries directly under the library root remain readable. Leave any flat entries named `guidance`, `results` or `assessments` in place. Discovery skips those names below a subject folder.

## Dossier outline

The [outline](../how-to/workspace.md#curate-the-dossier-outline) has `version: 1` and optional arrays `dossiers` and `groups`. A group has a nonempty `title` and the same two optional arrays. Each level lists its direct dossier IDs in order, then its nested groups in order. Titles are unique among siblings ignoring case. **Unfiled** is reserved at the top level. A group needs content.

Every discovered dossier ID belongs once. The first placement wins. Unknown IDs, repeated IDs, empty groups and unplaced dossiers appear in `issues`. The reader appends unplaced IDs under **Unfiled**. A malformed outline uses folder order and reports the error. Without a file, the reader uses the central and scattered collections, omits `dossiers` directory names and shortens common parent paths. Flat dossiers remain direct entries.

Only dossier IDs participate. Group titles have no effect on record addresses, discovery, evidence, applicability or the organization of other readers.

## Addresses

| Record | Logical address |
| --- | --- |
| Dossier | `<dossier>` |
| Evidence record | `evidence/<dossier>/<fact>` |
| Section | `<dossier>/<section>` |
| Behavior | `<dossier>/<section>/<behavior>` |
| [Proposition](propositions.md) | `<dossier>/<section>/<behavior>/propositions/<id>` |
| [Certora rule or invariant](propositions.md#saved-certora-results) | `<dossier>/verification/<run>/rules/<name>` |
| Dossier check | `<dossier>/<section>/<behavior>/<check>` |
| Investigation | `investigations/<id>` |
| Investigation check | `investigations/<id>/<check>` |
| Guidance entry | `guidance/<id>` |

A manifest's containing directory supplies its ID. Collection and group names never enter the address. Dossiers share one workspace-wide namespace across both kinds. `guidance`, `evidence` and `investigations` are reserved dossier IDs. Investigations and guidance each have their own workspace-wide namespace. Section, behavior and check IDs must be unique among siblings.

- **ID** matches `^[a-z][a-z0-9_-]*$`. A Spock identifier matches `^[A-Za-z_][A-Za-z0-9_]*$`.
- **Text** is a nonblank string unless a draft allows an empty value. Titles and investigation objectives use one declarative line. The reader rejects question marks, line breaks and common question openings. See [writing conventions](../how-to/write.md).
- **List** means a JSON array. **Map** means a JSON object with the specified keys and values. An optional field may be omitted. A list may be empty unless a rule requires an item.

Address selectors match complete segments. `ledger/settlement` selects the section and its descendants. `ledger/sett` cannot select that section. The catalog also accepts `investigations`, `evidence` or `guidance` for an entire group.

### Address forms in one comparison

The same record can appear under several names depending on the field or command. These examples refer to the [oracle workspace](../../examples/osm/dossiers/workspace.json).

| Location | Value | Interpretation |
| --- | --- | --- |
| Investigation manifest | `dossiers/investigations/withdraw/investigation.json` | Physical file under the project root |
| `investigate` or `freeze` argument | `withdraw` | Bare investigation ID |
| `catalog` selector | `investigations/withdraw` | Logical address of the investigation |
| `baseline` and the first group alternative | `osm/operations/stop/validity` | Check owned by the oracle dossier |
| Local group alternative | `clear` | ID in this investigation's `checks` list |
| Full address of the local check | `investigations/withdraw/clear` | Selector for lookup, execution and assessment |
| `conditions[].behaviors[]` on the oracle | `operations/stop` | Behavior relative to the dossier that defines the condition |

Moving a record between collections preserves its logical address when its ID stays fixed. Move its result and assessment directories with it. If an input file moves too, update every workspace-relative reference to it. Renaming an ID changes the addresses of its descendants and the identity used to validate their receipts.

## File paths

Inputs use slash-separated paths from the workspace root, regardless of the manifest location. Files must be regular UTF-8 text. Absolute paths, empty or hidden segments, traversal, symlinks, `node_modules`, backslashes, colons, control characters and embedded `#` are excluded.

Generated `results/` and `assessments/` files and guidance `entry.json` and `review.json` files cannot serve as inputs. Only source citations accept pinned references and line suffixes. Deployment files, evidence, snapshots, traces and specifications use ordinary workspace paths.

## Source citations

Behavior and guidance `sources` accept a workspace path such as `src/feed.sol` or a pinned reference such as `@oracle/src/feed.sol`. Append `#L7` or `#L7-L11` to select one line or an inclusive range. Lines start at 1. A local range tracks only its selected text. A pin always requires the declared whole-file digest.

The [source registry](../../src/sources.ts) at `dossiers/sources.json` contains `version` equal to 1 and `sources`, a map from ID to the following object.

| Field | Required | Value |
| --- | --- | --- |
| `repository` | Yes | HTTPS repository URL with a path and no credentials, query or fragment |
| `commit` | Yes | Full Git commit ID in 40 or 64 lowercase hexadecimal digits |
| `files` | Yes | Nonempty map from repository-relative path to SHA-256 of the file bytes in 64 lowercase hexadecimal digits |
| `checkout` | No | Workspace-relative directory containing the declared paths |

Resolution checks the checkout first. Only an absent checkout file permits lookup at `dossiers/.scratch/sources/<sha256>`. A changed checkout reports `mismatch` even with a matching cache entry. Pin identity includes ID, repository, commit, path and digest. Moving the checkout preserves that identity. Dossier reads locally and leaves repository provenance to the reviewer.

## Guidance

Every `entry.json` field is required. A draft may contain empty strings for `summary`, `owner` and `scope`, and empty lists.

| Field | Value |
| --- | --- |
| `kind` | `term`, `unit`, `authority`, `time`, `evidence`, `modeling` or `convention` |
| `title`, `summary`, `owner`, `scope` | Text naming the distinction, its meaning, maintainer and domain of use |
| `guidance`, `limitations`, `reviewWhen` | Lists of instructions, limits and triggers for review |
| `sources` | List of tracked source citations |
| `references` | List of textual references. External content is never fetched. |

Review requires the descriptive fields and first three lists to be populated, at least one source or reference, and all cited sources to resolve. See [guidance status](results.md#guidance-status).

On a dossier, behavior, check or investigation, optional `guidance` means a **list of distinct entry IDs**. Use the bare ID, as in `"guidance": ["authority-scope"]`, regardless of the entry's folder. A dossier check inherits entries from its dossier and behavior. An investigation check inherits entries from its investigation. Standing references retain their own dependencies.

## Dossiers

The `modules` array gives the section order. Each item is a section object or the ID of one stored in `behaviors/<id>.json`. A section file contains one object with the matching `id`. Use an inline section for a small [pool](../../examples/pool/dossiers/pool/dossier.json). Give independently maintained mechanisms their own files as the account grows.

```json
{
  "kind": "codebase",
  "title": "Withdrawal queue",
  "revision": "release-3",
  "summary": "A request creates a claim that can be paid once it matures.",
  "modules": ["requests", "payments"]
}
```

This manifest reads `behaviors/requests.json` first, then `behaviors/payments.json`. A missing file, mismatched ID or duplicate section is an error. The reader never loads unlisted files by guessing from their names. A search hit’s `manifest` leads to the file containing that section. Results and assessments stay under the dossier root.

Each behavior owns its [propositions](propositions.md) and `checks`. A proposition can cite an execution, calculation, theorem, CVL declaration or Spock check. A direct source citation belongs on the behavior.

A dossier can own [evidence records](evidence.md) even when it has no Spock checks. Use `modules: []` for an evidence-only owner. Place a `support` list on a behavior, an individual check or an investigation. A behavior’s links apply to each of its checks. The catalog resolves this inheritance. Keep the original links at their authored locations when editing.

| Object | Required fields | Optional fields |
| --- | --- | --- |
| `dossier.json` | `kind` (`codebase` or `system`), `title`, `summary`, `revision` and `modules` (section list) | `scope`, `coverageGoal`, `actors`, `state`, `conditions`, `relationships`, `limitations`, `deployments`, `deploymentFiles`, `guidance`, [`facts`](evidence.md) |
| Section | `id`, `title`, `behaviors` (behavior list) | `coverageGoal` |
| Behavior | `id`, `title`, `description`, `checks` (check list) | [`propositions`, `example`](propositions.md), `participants`, [`relationships`](#directed-relationships), `sources`, `assumptions`, `unchanged`, `refusal`, `implications`, `limitations`, `guidance`, [`support`](evidence.md#support-links) |

`scope` and `refusal` are text. `actors` and `state` map names to descriptions. `participants` lists distinct actor names with exact spelling and case. Dossier-level `relationships` and behavior-level `assumptions`, `unchanged`, `implications` and `limitations` are text lists. Behavior `sources` apply to all its checks. Use `checks: []` for a behavior with no Spock search. It may already have substantial implementation evidence.

### A behavior and its check

This abbreviated design example is a complete `dossier.json` shape. It selects the [access model](../../examples/osm/dossiers/osm/spock/osm.spock#L358-L361) from the oracle workspace. It omits deployments, operational evidence and the other behaviors in the [full dossier](../../examples/osm/dossiers/osm/dossier.json).

```json
{
  "kind": "codebase",
  "title": "Oracle quote access",
  "summary": "A reader needs permission to inspect the quote buffers.",
  "revision": "ec26fd0e081dc815ca50064130fba5cdfde0cddb",
  "actors": { "Reader": "The caller inspecting a quote." },
  "modules": [{
    "id": "quotes",
    "title": "Quote access",
    "behaviors": [{
      "id": "read",
      "title": "The current quote remains readable while updates are stopped",
      "description": "A permitted caller can read a valid current quote while the oracle is stopped.",
      "participants": ["Reader"],
      "refusal": "Without reader permission the call reverts.",
      "sources": ["src/osm.sol#L77-L88", "src/osm.sol#L142-L153"],
      "checks": [{
        "id": "access",
        "title": "Reader permission and current validity determine whether read() succeeds",
        "scope": "design",
        "intent": "safety",
        "spec": "dossiers/osm/spock/osm.spock",
        "model": "access"
      }]
    }]
  }]
}
```

The enclosing directory supplies the dossier ID. With ID `oracle`, the check address is `oracle/quotes/read/access`. The source citations make implementation review applicable. The check itself selects one named model. Dossier never derives a property from the behavior's description.

### Coverage goals

A dossier or section can have one `coverageGoal` object. Both fields are required when the object is present.

| Field | Meaning |
| --- | --- |
| `target` | Nonempty text stating what a reader should be able to establish within this scope |
| `remaining` | List of distinct, nonempty text items describing work that would close known gaps |

An absent goal leaves the target unspecified. An empty list records no remaining work known to the author. The inventory and its checks provide the evidence. A goal edit alone leaves results, assessments, findings and verification status unchanged.

The full catalog includes goals. Selecting a dossier includes its sections’ goals. Selecting a section shows only that section’s goal. Narrower selections, participant filters and frozen investigations omit goals. See [maintaining a coverage goal](../how-to/author.md#maintain-a-coverage-goal).

### Directed relationships

A behavior may include a `relationships` array. Each entry describes one directed relationship in that behavior. The owning behavior supplies its meaning in context, sources, supporting records and revision. For example, the [withdrawal pool](../../examples/pool/dossiers/pool/dossier.json) records a request separately from its accounting effect.

```json
{
  "id": "debit",
  "from": "pool/vault",
  "to": "pool/claim",
  "kind": "accounting",
  "title": "Payment reduces the outstanding claim",
  "when": "The amount must be positive and within both free funds and the amount due.",
  "check": "short"
}
```

| Field | Meaning |
| --- | --- |
| `id` | Stable ID unique within this behavior. The example address is `pool/claims/payment/relationships/debit`. |
| `from`, `to` | Stable workspace participant keys, each one or more slash-separated IDs. Exact, lower case. Reuse the same key only for the same participant. |
| `kind` | One of the meanings below. |
| `title` | Declarative sentence naming the effect or dependency. |
| `when` | Optional text naming material preconditions or limits. |
| `check` | Optional ID of a **Spock check** on this behavior. Here `short` links the relationship to the check’s scope, checkpoint, outcome and applicability. The derived `proposition` field in a relationship response describes that check. Authored propositions have [separate addresses](propositions.md#files-and-addresses). |

| Kind | From | To |
| --- | --- | --- |
| `call` | Actual caller | Callee |
| `authority` | Participant requiring or holding permission | Target of the permission |
| `configuration` | Participant setting a value | Component configured |
| `accounting` | Component changing a balance | Account or quantity affected |
| `dependency` | Consumer | Provider |
| `message` | Sender | Intended recipient |

Cite sources or supporting evidence on the behavior, or evidence on the specified check. A citation enables inspection. It cannot establish that the interpretation is correct. The host owns its participant keys, identities and measured configuration. Dossier validates the shape of the keys and the local check reference. A participant can have no dossier. Neither a repeated actor label nor a model import creates a link. The dossier's optional prose list remains useful for background.

Editing an entry changes the implementation context of its named check or, without `check`, all checks of the behavior. Reassess affected interpretations and dependent decisions. The executable result can remain current. A focused check view or frozen comparison omits links specific to other checks. Find directions through [lookup](cli.md#lookup-commands).

## Conditions

A dossier’s optional `conditions` list names distinctions that affect one or more behaviors. For example, [a readable quote](../../examples/osm/dossiers/osm/dossier.json) requires both permission and a valid current value. Stopping updates preserves the current value. Its age remains a separate concern.

| Field | Required | Value |
| --- | --- | --- |
| `id`, `title` | Yes | ID unique within the dossier’s conditions and a declarative name |
| `meaning` | Yes | Text describing the condition and what it enables or changes |
| `behaviors` | Yes | One or more distinct local `section/behavior` addresses, such as `quotes/read`. Each must exist in the dossier. |
| `predicates` | No | Distinct Spock names, such as `Oracle::reads_agree`. Each segment separated by `::` must be a Spock identifier. |
| `limits` | No | Text list of distinctions or consequences the condition leaves open |

Predicate names point to the model. Dossier validates their spelling only. A condition can describe unchecked behavior. Its presence cannot establish that a deployment met it or that an action is reachable.

A change to the meaning or limits reopens implementation review for the linked behaviors’ assessed checks. Model runs stay current if their executable inputs are unchanged. A scoped catalog or frozen investigation retains only the links to included behaviors.

## Checks

A check selects a native Spock model and its inputs. The initializer determines the admitted starts. A snapshot can supply values or identify the origin of a trace. An investigation assigns roles such as baseline and alternative. Those roles can change without changing the model. `scope`, `intent`, `boundary` and written `assumptions` are descriptions. Spock enforces the executable specification.

| Field | Required | Value |
| --- | --- | --- |
| `id`, `title` | Yes | ID unique among sibling checks and a title describing what the selected properties test |
| `scope` | No | Defaults to `operational` with a snapshot or `design` without one. An investigation check can instead carry the label `counterfactual`. |
| `spec`, `model` | Yes | Native `.spock` path and Spock model identifier |
| `intent` | No | `safety`, `possibility`, `preservation`, `progress`, `policy` or `conformance` |
| `boundary`, `assumptions` | No | Scope description and list of premises, respectively |
| `guidance` | No | Shared entry IDs |
| `extension` | No | Separate `.spock` file appended to the staged spec. The base import tree must exclude it. |
| `mode` | No | `check` by default, `trace` or `prove` |
| `trace` | Trace mode only | Required native Spock JSON Lines file, distinct from all specifications |
| `maxStates` | No | Positive safe integer for `check` or `trace`. See [execution limits](results.md#execution). |
| `snapshot` | No | Workspace-relative path to a [snapshot](#snapshots). Required with an explicit `operational` label, forbidden with `design`, optional with `counterfactual`. |
| `mapping` | No | Workspace-relative path to a [shared mapping](#shared-mappings). Requires a snapshot. |
| `bind` | No | Nonempty inline map from Spock constant names to snapshot keys. Requires a snapshot. Names must be distinct from any shared bindings. |
| `startTrace` | No | Path to a one-state Spock JSON Lines file for a separate [initial observation replay](#initial-observation-replay). Requires a bound snapshot and a mode other than `trace`. |
| `implementationEvidence` | No | List of whole-file inputs for implementation review |
| `support` | No | [Links to facts](evidence.md#support-links) needed for this check in addition to the behavior’s links |
| `evidence` | No | List of whole-file inputs for operational review with a snapshot, or implementation review without one |

### Scope and file combinations

A snapshot requires bindings from `mapping`, `bind` or both, except in `trace` mode. These examples assume a check with `id`, `title`, `spec` and `model`.

| Purpose | Additional fields | Effect |
| --- | --- | --- |
| Search representative cases | None | The model supplies its configured starts. |
| Test a rule at a checkpoint | `snapshot`, `mapping`, `startTrace` | The mapping binds constants and names the expected initializer. Spock separately tests the start against an observation. |
| Supply one illustrative input | `snapshot`, `bind` | The selected value overrides a model constant. Check its use in the specification. |
| Reconstruct observations | `mode: "trace"`, `trace`, `snapshot` | Without bindings the snapshot supplies provenance only. The native trace supplies the observations. |
| Compare two interventions | Each check selects its own inputs. An investigation identifies the alternatives. | Both can use one mapping. A baseline reference alone supplies no snapshot, bindings, mode or bound. |

### Shared mappings

A mapping is a JSON object. Put it in the dossier’s `starts/` folder. Keep the original measurements with the project that collected them. The [oracle mapping](../../examples/osm/dossiers/osm/starts/checkpoint.json) connects four checks to the same ten constants. Each check names its own snapshot, so a later checkpoint can reuse the mapping.

| Field | Required | Value |
| --- | --- | --- |
| `init` | Yes | Expected Spock initializer, such as `Oracle::checkpoint`. Dossier compares it with the initializer reported by Spock. |
| `bind` | Yes | Nonempty map. Each key names a Spock constant. Its value names a key in the snapshot's `values`. |
| `assumptions` | No | List of premises required to interpret the selected values. |
| `unknowns` | No | List of unresolved facts that may affect the interpretation. |

A check can add inline bindings for constants unique to that question. Repeating a shared name is an error even when the selected field agrees. The check view shows the resolved `bind` map. Edit the authored files separately.

The mapping cannot select or rewrite the initializer. An unavailable or different initializer leaves operational correspondence unresolved. The prose lists explain the projection. To vary an unknown, explicitly admit its possible values in Spock.

### Initial observation replay

`startTrace` points to a separate file containing one JSON line with a single nonempty `state` object and no action. Use the model's state field names. For example, [the bundled input](../../examples/osm/observations/peek.jsonl) supplies prices, validity flags, two permissions and the stopped flag.

```json
{"state":{"current":714999886,"next":720800000,"currentValid":true,"nextValid":true,"stopped":false,"reader":true,"ward":true}}
```

Spock replays that observation against the selected model with its bindings. The replay checks **compatibility**. A match establishes that at least one start fits the supplied fields. Other starts may also be possible. The replay leaves the primary search unchanged. For an observed sequence use `mode: "trace"` and `trace` instead. See [the starting evidence](results.md#starting-evidence) and [the observation guide](../how-to/observe.md).

## Deployments

`deployments` maps IDs to inline objects. `deploymentFiles` maps IDs to paths containing one such object each. An ID may appear once per dossier across the two maps. Every object requires five text fields, `name`, `network`, `address`, `revision` and `description`.

A dossier check resolves installations within its dossier. An investigation resolves them among dossiers owning its references, or across all dossiers when it has no references. Identical definitions may be shared. Conflicting, missing or unreadable selected definitions block execution. The catalog includes resolved `deployments` and any `deploymentIssues` by ID.

## Snapshots

| Field | Required | Value |
| --- | --- | --- |
| `kind` | Yes | `recorded` or `illustrative` |
| `asOf`, `source` | Yes | Text describing the checkpoint and provenance |
| `values` | Yes | Map from nonempty names to booleans, safe integer literals or strings |
| `deployment` | With a block | Primary deployment ID. Also permitted without a block. |
| `block` | No | For recorded snapshots only. Requires `network`, `hash`, `address` as text and `number` as a nonnegative safe integer. |
| `block.peers` | No | Map of additional deployment IDs to observed addresses at the same block. Excludes the primary ID. |

Snapshot numbers require integer literals between −9,007,199,254,740,991 and 9,007,199,254,740,991. Large raw amounts can remain strings. Bindings accept only booleans and safe integers. With bindings, the observation view retains only selected values. An unbound trace snapshot provides provenance for the trace.

The network and addresses must agree with each selected installation. Addresses compare exactly, with case-insensitive comparison for `0x` plus 40 hexadecimal digits. The loader checks consistency against the records. Authenticity of the block and measurements requires independent evidence.

## Investigations

| Field | Required | Value |
| --- | --- | --- |
| `title`, `objective` | Yes | Subject and declarative decision or comparison objective |
| `checks` | Yes | List of new checks. A saved investigation can rely on references alone. A trial needs a new check. |
| `question` | No | Original wording as provenance |
| `baseline`, `uses` | No | One exact dossier check address and a list of additional dossier check addresses, respectively. Each reference must exist and appear only once. |
| `assumptions`, `limitations`, `guidance` | No | Lists of premises, limits and shared entry IDs |
| `support` | No | [Links to facts](evidence.md#support-links) needed for the comparison as a whole |
| `groups` | No | List of [comparison groups](#comparison-groups) within this investigation |
| `conclusion` | No | Object with `text` and `comparison`. The latter is the [comparison digest](results.md#comparisons) in 64 lowercase hexadecimal digits. |

References provide context and inherited behavior citations for new checks. Each check selects its own model and inputs. A property spanning participants requires a model of their interaction.

### References without a local check

A saved investigation can compare two existing results directly. This example asks what evidence supports an access rule at one historical checkpoint. Both references resolve in the oracle workspace.

```json
{
  "title": "Reader access at the recorded checkpoint",
  "objective": "Identify which parts of the access rule the historical trace exercises.",
  "baseline": "osm/quotes/read/access",
  "uses": ["osm/quotes/read/observed"],
  "checks": []
}
```

The first result covers the modeled access cases. The second matches one observation. The comparison does not turn that observation into a test of every case. A [trial](cli.md#evidence-commands) with this exact input would fail because it has no new check to execute.

### Comparison groups

A group identifies the checks that address one comparison. In the [oracle investigation](../../examples/osm/dossiers/investigations/withdraw/investigation.json), the starting checkpoint and reader stay fixed. The ward calls `stop()` in the standing check `osm/operations/stop/validity` and `void()` in the local check `clear`.

| Field | Value |
| --- | --- |
| `id`, `title` | ID unique within the investigation’s groups and a declarative name |
| `premises` | One or more distinct statements of what all alternatives share |
| `outcomes` | One or more distinct quantities or effects to compare, such as quote validity |
| `sameBindings` | Optional Boolean. Set to `true` to require matching selected inputs across all alternatives. |
| `alternatives` | At least two objects with `check` and `change`. Each `check` must be unique within its group. |
| `alternatives[].check` | Exact standing address from `baseline` or `uses`, or the bare `id` of a new check in this investigation |
| `alternatives[].change` | Text identifying the intervention or proposition in this case |

With `sameBindings: true`, the checks need the same snapshot path and selected values, identical nonempty resolved binding maps and the same expected initializer. A mismatch appears in `groupIssues` and withholds the comparison digest and finding. Matching inputs alone cannot establish equivalent initial states. Compare the native initializers, inherited defaults, constraints, actions and properties separately.

A check can appear in more than one group or in none. Only common premises belong in a group. Inspect the model variants, bindings and evidence to establish what actually stayed fixed. Groups do not constrain Spock.

Changing the groups withdraws a saved finding until the author reviews the new [comparison](results.md#comparisons). The finding covers the full investigation, including checks outside the selected group. A scoped catalog omits groups with missing alternatives.
