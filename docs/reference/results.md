# Results, freshness and applicability

For a saved Spock check, `result.status` describes the last run, `freshness` compares its executable inputs with the workspace, and `applicability` records the review connecting that outcome to code, observations and supporting arguments. A counterexample can be current and applicable.

[Documentation](../README.md) · [Spock](spock.md) · [Commands](cli.md) · [Records](records.md)

[Reading a result](#reading-a-result) · [Execution](#execution) · [Outcomes](#outcomes) · [Receipts](#receipts) · [Native model details](#native-model-details) · [Starting evidence](#starting-evidence) · [Freshness](#freshness) · [Applicability](#applicability) · [Guidance](#guidance-status) · [Comparisons](#comparisons) · [JSON](#json-views)

## Reading a result

Start with the [proposition](propositions.md), then inspect each cited result. `verify` exposes `propositions[]` with the statement and its status, `verification[]` for [Certora outcomes](certora.md#outcomes), `checks[]` for Spock and `evidence[]` for selected [Lean and host records](evidence.md) where relevant. Absent arrays can mean that category has no selected evidence. A CVL result can stand alone. The fields below describe the additional lifecycle of a Spock check.

A response from an agent can combine a model outcome with a claim about real operation. The [stop check](../../examples/osm/dossiers/osm/results/operations/stop/validity.json) and its [two assessments](../../examples/osm/dossiers/osm/assessments/operations/stop/validity.json) show which fields support each part. The paths below start at the check returned by `verify osm/operations/stop/validity` in the bundled example.

| Field | Example value | Evidence it supplies |
| --- | --- | --- |
| `address` | `osm/operations/stop/validity` | The standing check whose proposition is under review |
| `freshness` | `current` | The stored run still matches the executable inputs |
| `result.status` | `violated` | The proposition that stopping invalidates the current quote is false in the model |
| `result.report.trace[1].state` | `stopped: true` and `currentValid: true` | The modeled stop leaves the current quote valid |
| `applicability.implementation.basis` | The assignment and local execution test preserve valid quotes | The reviewer's grounds for relating this transition to the contract |
| `start.expectedInit` | `Oracle::checkpoint` | The initializer named in the shared mapping |
| `start.compatibility` | `matches` | A separate replay admits the supplied fields together at the start |
| `observation.block.number` | `26038516` | The historical block anchoring the selected starting values |
| `applicability.operation.basis` | Historical reads establish two valid quotes and the relevant permissions | The reviewer's grounds for using those initial conditions |

The run, the measurement and the review have separate times. `result.checkedAt` dates the execution. `observation.asOf` dates the starting evidence. Each layer's `assessedAt` dates a judgment about that evidence. The top-level `applicability.assessedAt` gives the latest available assessment time. It can be newer than the other layer's review.

## Execution

The [runner](../../src/spock.ts) uses Spock 0.18.0. Each check runs in a fresh temporary directory containing the specification, discovered imports and any extension or trace. Native `use` paths resolve from the workspace root. For an ambiguous single-item import, both candidate files can be staged. Spock resolves the import. Dossier removes the temporary directory after the run.

The extension is appended to the staged specification. With [bindings](records.md#checks), Dossier then appends a derived model named `dossier_snapshot` that overrides the selected constants. Reserve that name. Prose and cited evidence scripts supply no executable rules.

| Mode | Native execution | Bound |
| --- | --- | --- |
| `check` (default) | Exact CPU search with `--exact --no-gpu --no-config`. Spock can select induction for an abstract model. | `--max-distinct` defaults to 100,000 distinct states for finite search. |
| `trace` | Matches native JSON Lines observations against possible behaviors. | `--max-states` defaults to 100,000 possible states per observation. |
| `prove` | Attempts induction with Z3. | No `maxStates` option. |

For a check with `startTrace`, Dossier runs an additional native trace in its own execution budget. Reserve the name `dossier_start`. This staged model inherits the bound model’s initializer, constants, assumptions and transition settings. It clears `properties`, `invariants` and `step_properties` and sets `expect = ok`. Trace mode cannot evaluate branching properties. The replay tests compatibility with the starting observation only. It supplies no additional evidence for the primary property.

`maxStates` overrides the applicable search bound. Check and proof runs use one worker, disable caching and ignore expected outcomes. The 30-second budget covers execution, the required scope inspection for finite success and optional model details. If the budget expires during optional inspection, the established outcome stands and the details are omitted. The native output buffer limit is 8 MiB. See [runtime requirements](cli.md#runtime).

## Outcomes

| `result.status` | Meaning |
| --- | --- |
| `holds` | A nonempty finite search completed within bounds with recognized property or deadlock scope and no unchecked requirements. Read the property's quantifier. For `possibly`, each admitted start needs a path to the goal. |
| `violated` | Spock supplied a counterexample for an invariant, step property, temporal property or deadlock. A [branching counterexample](spock.md#paths-in-a-native-report) can show only the starting state. In trace mode the violation can occur on a reconstructed step. |
| `matches` | At least one behavior matches every supplied observation. The trace is nonempty and records at least one field or action. Other histories can fit. |
| `diverges` | Spock could find no matching behavior at the reported trace line. |
| `proved` | All induction obligations were proved, with at least one obligation, no failures or unknowns and no unchecked requirements. Reachability remains open. |
| `inconclusive` | A limit, timeout, failed assumption, incomplete proof, unchecked requirement, missing witness or uncertain scope prevents a conclusive answer. |
| `error` | Input, tool or report failure. Examples include a missing model, wrong selection, unreadable report, unsupported numeric field or excessive output. |

Dossier keeps integers from −9,007,199,254,740,991 through 9,007,199,254,740,991 as JSON numbers. For wider native 64-bit integers in a trace state or action argument, it saves the original digits as decimal strings. `result.integerPaths` lists their JSON Pointers relative to `result.report`. For example, `/trace/0/state/ledger/hi` can point to `"9007199254740993"`. Convert only those fields with exact integer arithmetic. An ordinary numeric-looking string stays a string. A starting replay has its own list under `result.startReplay`.

This applies to counterexamples, reachability witnesses and trace behaviors. An unsupported magnitude, an unsafe count or another unsupported report number produces an error with the field location. Dossier discards that report. [Observation bindings](records.md#snapshots) still require safe integers or booleans.

Only the first five statuses are conclusive. The native report can contain a useful path even when Dossier returns `inconclusive`. For example, a counterexample that leaves requirements unchecked or exceeds the finite state bound stays inconclusive.

Finite success requires Spock's resolved model to show a property or enabled deadlock check. State constraints, step constraints, a view or symmetry reductions prevent acceptance of finite success. A deadlock-only result says nothing about a balance invariant. A failed induction step can start in an unreachable state.

## Receipts

Paths below are relative to the owning manifest directory. For a dossier, `<key>` is `<section>/<behavior>/<check>`. For an investigation, it is `<check>`. Referenced checks keep their original owners.

| File | Stored object |
| --- | --- |
| `results/<key>.json` | `result` with `engine`, `checkedAt`, `inputs`, `digest`, `status`, `detail` and native `report` when available. The sibling `checksum` covers the address and result. |
| `results/evidence/<id>.json` | A separately fingerprinted [theorem or host receipt](evidence.md) beside its owning dossier. |
| `assessments/<key>.json` | `assessment` with `address` and the applicable layers. Each contains `inputs`, `engine`, `outcome`, `basis` and `assessedAt`. A sibling `checksum` covers the assessment. |
| `review.json` beside a guidance entry | `review` with `id`, `inputs` and `reviewedAt`, plus its `checksum`. |

Digests use SHA-256 of stable JSON with sorted object keys and preserved array order. Checksums detect accidental damage and misplaced records. They provide no author authentication.

Input preparation errors can stop a selected batch before any result is written. Once execution begins, results are replaced individually, including inconclusive or error outcomes. A failed batch can leave a mix of run times. Model execution never renews an assessment.

### Identity and change diagnostics

Each fingerprint covers a different part of the record. This matters when an agent reruns a check and reports that the result is unchanged.

| Field | What equality means |
| --- | --- |
| `result.digest` | Same logical address and executable input fingerprints. A different run can have the same digest. |
| `assessment.<layer>.outcome` | Same engine, interpreted status and native report apart from elapsed seconds. Different witness paths can change this value. |
| `assessment.<layer>.inputs` | Same model digest and dependencies for this particular review |
| `comparison` | Same [decision inputs and ordered evidence](#comparisons) across the investigation |
| `checksum` | The corresponding stored receipt passes its integrity check. Two reruns with different timestamps can have different checksums. |

A check's `changed` list concerns the run. `applicability.implementation.changed`, `applicability.operation.changed` and `applicability.reasoning.changed` concern the reviews. The shorter `impact` response merges the causes under `checks[].changes`. Common entries include the following.

| Entry | Inspect |
| --- | --- |
| `@check`, `file:<path>` or `@boundModel` | Selected model and execution options, staged files, or the derived model including bound values |
| `@model` or `Model outcome` | The model digest or outcome against which the layer was assessed |
| `@claim` or `@context` | Check statement or surrounding behavior and investigation context |
| `source:<citation>` or `evidence:<path>` | Exact cited code range or whole evidence file |
| `@mapping:<path>` or `@startTrace:<path>` | Shared mapping or initial observation used for operational review |
| `@replay` | Current initial replay status and native report, excluding elapsed seconds |
| `@snapshot:<path>` or `deployment:<id>` | Checkpoint content or installation definition |
| `guidance:<id>` | A declared convention and its reviewed inputs |

A change entry identifies where two readings disagree. To inspect the previous text, use the version of the workspace that produced the receipt. The fingerprints retain no earlier file contents.

## Native model details

An explicit run or trial can include `result.native`. Dossier inspects the staged specification with Spock 0.18.0 using `spock x ir`. The selected model includes any extension, inherited settings and snapshot bindings. Older receipts and runs where inspection fails or exceeds its limits can omit these details. Reading a catalog or rebuilding the index never invokes Spock.

| Field in `result.native` | Meaning |
| --- | --- |
| `model`, `init`, `next` | Selected model and its entry actions. A bound check selects `dossier_snapshot`. The check’s own `model` names the authored model. |
| `fields[]`, `constants[]` | Observation fields and constants with `name` and `type`. An optional `value` string preserves a Boolean, integer or simple variant literal. Consult the specification for expressions. |
| `actions[]` | The selected `next` action and the actions it calls, including branches that can be unreachable. The compiler supplies each `name`, typed `parameters[]` and source spans for guards. The reader includes conditions whose false branch stops the action. Read the full source for other enabling conditions. |
| `properties[]`, `predicates[]` | Selected properties with `name` and `kind`, and named state predicates identified in temporal formulas. Check the native report for which obligations the run settled. |
| `assumptions[]`, `deadlock`, `terminal` | Spock’s constant assumptions, deadlock setting and optional terminal predicate. The check’s written assumptions remain separate. |
| `truncated` | Some identified guard text was unavailable. Historical receipts may also contain `opportunities`, the former candidate counts for actions, guards and writes. Counts do not establish test coverage. |

The receipt checksum covers these details. Missing details leave the primary verdict intact. When a [mapping](records.md#shared-mappings) declares the expected initializer, checking that expectation requires current native details. Search includes model symbols from current runs. On a stale run the details describe the previous inputs.

## Starting evidence

Read `start` on a full check view. The source of the inputs, their use and their agreement with the model are separate.

| Field under `start` | Meaning |
| --- | --- |
| `basis` | `model`, `recorded`, `illustrative` or `unavailable`. A recorded label describes the supplied snapshot. |
| `usage` | `model` for model inputs, `bindings` for constant overrides, or `trace-only` when the snapshot supplies provenance for a trace. |
| `expectedInit` | Initializer declared by the mapping, when present. Compare with `result.native.init`. |
| `defaults[]` | On a bound check with current native details, names of constants left unbound. Some can be intentional model parameters. Inspect the specification to see which affect initial state. |
| `assumptions[]`, `unknowns[]` | Authored interpretation of the mapping. These lists do not alter any Spock choices. |
| `compatibility` | Separate replay outcome when available, one of `matches`, `diverges`, `inconclusive` or `error`. |
| `issues[]` | Unresolved problems with the declared start. |

When `startTrace` is supplied, `result.startReplay` retains the separate replay and its input digest. Read `result.status` for the primary proposition. It can hold while the selected model cannot reproduce the supplied observation. A missing, outdated or unsuccessful required replay or an initializer discrepancy prevents operational linkage and a supported finding. A match still requires review of the measurements, the projection and the other starts admitted by the model.

For a check using `mode: "trace"`, the primary report itself describes the reconstruction. A trace without bindings can cite a snapshot solely for provenance.

## Freshness

| `freshness` | Meaning |
| --- | --- |
| `current` | The saved result agrees with the selected address, executable inputs and expected engine version. |
| `unrun` | Inputs could be prepared and no result was found. |
| `stale` | Executable inputs or engine version differ, preparation failed, or the saved result is damaged or misplaced. |

The result digest binds the address and `inputs`. The `@check` entry covers spec, extension, model, mode, explicit state limit, trace path and binding map. `file:<path>` covers the original content of each staged primary input. `@boundModel` covers the derived model with selected values. The expected Spock version is checked separately.

A trace without bindings uses its snapshot only for provenance. Losing that snapshot can block another run while the saved trace result remains current. Time passing and changes outside tracked inputs leave a historical result intact.

## Applicability

| Layer | Required when | Additional inputs tracked |
| --- | --- | --- |
| `implementation` | The behavior cites source, the investigation inherits source, the check has `implementationEvidence`, or it has `evidence` without a snapshot. | Behavior statement, linked conditions, relevant dossier context, selected actors, revision, implementation citations and exercises, declared guidance and investigation context. |
| `operation` | The snapshot is recorded, or any snapshot has `evidence`. | Snapshot path and provenance, selected values, any mapping or initial observation, deployment records including peers, and measurement evidence. An operational assessment requires at least one `evidence` file. |

Each assessment binds the model digest, engine, outcome and check statement, including title, scope, intent, boundary and assumptions. Outcome identity includes the native report except `seconds`, plus status and engine. A different witness can change it. Repeating the same outcome at another time preserves it.

| `applicability.status` | Meaning in precedence order |
| --- | --- |
| `review` | A dependency is unavailable or changed, an earlier assessment lost its support, or an assessment is invalid. The basis of a layer in review is historical. The other layer may still be linked. |
| `unassessed` | At least one required layer lacks an assessment. |
| `linked` | All applicable layers have matching assessments. Inspect the individual layers to see which judgments exist. |
| `model-only` | No required layer or unresolved issue applies. New trial checks always carry this status. |

A check that uses [supporting facts](evidence.md) has a separate **reasoning** review. It connects the scope of a theorem or concrete exercise to the modeled steps, including any translation of units or omitted executions. A reviewed mapping is an argument someone assessed. Its status does not imply a proof of correspondence.

An absent layer supplies no assurance. An operational assessment alone covers the starting evidence. An implementation assessment alone covers the model's correspondence with the implementation. A linked assessment records a reviewer's judgment. Dossier cannot establish its accuracy. Missing cited text or an unavailable exercise can put the affected layer in `review` while a model run remains possible.

### Run availability and review availability

The runner prepares the selected checks before replacing results. A problem can affect the ability to run, the ability to apply an earlier result, or both.

| Condition | New execution | Saved evidence |
| --- | --- | --- |
| Missing specification, primary trace, mapping or value required by a binding | Blocked | Affected check is stale |
| Missing implementation citation or independent exercise | Can proceed if native inputs are intact | Affected assessment needs review |
| Recorded checkpoint with no `evidence` files declared | Can proceed if inputs resolve | The operation layer requires an assessment, which cannot be recorded until measurement evidence is cited |
| Named installation disagrees with the checkpoint address | Blocked | Operation needs review. A prior outcome can remain current if the model inputs still agree |
| Checkpoint missing from a trace with no bindings | Blocked | The prior native trace result can remain current. The observation needs review |

These distinctions apply to records the reader can load. An invalid manifest, duplicate ID or broken standing reference can prevent the entire catalog from loading. The caller then receives a command error before any status rows are available.

### Effects of input changes

| Change in isolation | Effect on saved work |
| --- | --- |
| Native file, primary trace, setting, resolved binding or bound value | The result becomes stale. Prior assessments depend on the previous model digest. |
| Mapping assumptions, unknowns or expected initializer change with the same bindings | Operational review and any dependent reasoning reopen. An initializer mismatch prevents operational renewal. |
| `startTrace` changes alone | The replay needs renewal. The primary result and implementation assessment can remain current while operational use is unresolved. |
| Lean import, theorem assumption, host output or supporting conversion | The fact needs renewal. A dependent reasoning assessment or investigation can reopen while the Spock result remains current. |
| Behavior text, participant description, revision, cited lines or implementation exercise | Implementation review can lapse while the model and operational assessment remain current. |
| [Condition](records.md#conditions) added to a behavior, removed from it or revised | Reopens existing implementation reviews for checks of that behavior and dependent investigation checks. A change to another behavior’s link alone leaves this review intact. |
| Check title, scope, intent, boundary or assumptions | Both prior layer assessments require review. |
| Block identity, deployment, snapshot provenance or measurement file with identical executable inputs | The operational assessment needs review. A conflicting installation can also block execution. |
| Unselected value in a bound snapshot | No effect unless another input tracks the enclosing file. An unbound trace snapshot tracks all values. |
| Dossier, section or investigation title, or original investigation question | No effect on executable results or the comparison. |
| [Comparison group](records.md#comparison-groups) added, edited or removed | Withdraws the saved finding. The runs and individual assessments retain their status. |
| Investigation objective, assumptions, limits or baseline | Changes the comparison and the implementation context of the investigation's own checks. References retain their own assessments. |

### Guidance status

`draft` identifies an entry awaiting initial review. `ready` means its recorded review matches the entry and its source inputs. `review` marks changed or unavailable material, malformed entries or invalid reviews. The view lists direct consumers in `usedBy` and problems in `changed`. A declared ID with no entry has no `manifest` path in guidance or search results.

Draft, absent or revised guidance text and unusable reviews block dependent execution. Previously reviewed text with changed or missing sources can still frame a model run. Its dependent interpretation remains unresolved. Repeating a review of identical inputs preserves their fingerprints. Guidance contributes context independently of formal evidence.

## Comparisons

An investigation exposes `comparison` when its own guidance is ready, it has at least one referenced or new check, and every participating row is current, conclusive and either `linked` or `model-only`. Any [required binding agreement](records.md#comparison-groups) must also hold, and checks must have no unresolved start issues. A primary violation or divergence qualifies. A comparison that relies on model-only results inherits their limits.

A trial uses ID `scratch` and addresses its new checks as `investigations/scratch/<check>`. Its results are model-only. Any trial comparison is provisional. For a retained finding, read the digest from the saved investigation after the required reviews.

The digest includes objective, assumptions, limitations, declared guidance inputs, baseline, any comparison groups and ordered rows. Each row contributes its address, model digest, outcome, the applicable review inputs, supporting facts and recorded assessment rationales. Rewording a rationale can change the comparison even after every review is linked again.

A matching authored `conclusion.comparison` exposes the finding as a string in the investigation view. A mismatch or unavailable comparison hides the text and sets `conclusionStale` to true. The original manifest retains the authored text. A selection omitting some investigation checks suppresses the full comparison and finding. See [exit status](cli.md#exit-status) for withdrawn findings.

### Finding states

The authored `conclusion` is an object with `text` and `comparison`. The catalog exposes only a currently supported finding as `conclusion` text. The [search](cli.md#lookup-commands) label describes the finding, independently of whether the checks refute their propositions.

| Search label | Investigation view | Meaning |
| --- | --- | --- |
| `open` | No `conclusion` or `conclusionStale` | No finding has been recorded. A comparison can already be available. |
| `retained` | `comparison` and `conclusion` | The recorded finding names the current comparison. |
| `withdrawn` | `conclusionStale: true` and no `conclusion` | The finding refers to a different comparison or the evidence is incomplete. A new comparison may already be available. |

When evidence changes, Dossier recomputes the comparison as it reads the workspace. If the original inputs and reviews are restored exactly, the same finding can reappear without editing the investigation. If a replacement comparison differs, recording a finding requires the author's interpretation of the new evidence. A digest alone cannot establish that the text follows from that evidence.

`freeze` requires an available comparison. It can export an open comparison or one with a withdrawn finding. In both cases the exported copy has no finding. The original investigation stays untouched.

## JSON views

These paths describe `--json` output. Brackets indicate array elements.

| Command | Inspection paths |
| --- | --- |
| `catalog` | `dossiers[].modules[].behaviors[].checks[]`, `investigations[].references[]`, `investigations[].checks[]`, optional `dossiers[].coverageGoal`, `dossiers[].modules[].coverageGoal`, `dossiers[].conditions[]`, `investigations[].groups[]` and `guidance[]` |
| `models` | Array of groups with `spec`, optional `extension`, `model` and `uses[]` describing each check and its use in comparisons. |
| `compare` | `left`, `right`, `differences[]` with `field`, `left` and `right`, and `warnings[]`. See [lookup commands](cli.md#lookup-commands). |
| `check`, `verify` | Full `checks[]`, plus `coverage[]`, optional `coverageNote`, optional `coverageGoals[]` with `address`, `target` and `remaining[]`, `gaps[]`, `guidance[]` and `withdrawnFindings[]` |
| `impact` | Same top-level keys, with compact `checks[].title`, optional `checks[].boundary`, `checks[].changes`, `checks[].actions`, `checks[].start`, statuses and checkpoint. Coverage rows group addresses under `design`, `recorded` and `illustrative`. |
| `investigate`, `trial` | A single investigation with `references[]`, `checks[]` and any `groups[]`, `groupIssues[]`, `comparison`, `conclusion` or `conclusionStale` |
| `assess` | One full check view |
| `search` | Array of hits with `address`, `kind`, `title`, `summary`, `status` and available `manifest`, scope or applicability fields |

### Inventory and investigation rows

`coverage[]` has one row per selected dossier behavior, including its `address` and `title`. `coverageNote` appears for a selection that includes a whole behavior. It prompts a comparison of the prose with the actual propositions and carries no status or exit code. Selecting only a check or an investigation can return partial behavior rows without that prompt. `design` contains addresses without a selected snapshot. `recorded` and `illustrative` classify checks by the snapshot loaded into the view. An unresolved installation can leave a check without an observation and therefore outside both snapshot lists. Investigation checks appear in `checks[]`. Only dossier behaviors contribute coverage rows.

`catalog investigations/withdraw` includes the standing check in its owning dossier and again in `investigations[0].references`. These two appearances represent one logical address. `verify investigations/withdraw` lists that check once alongside the local alternative. For an inventory across decisions, count distinct check addresses.

`withdrawnFindings[]` lists investigation IDs. A report on a standing check may name a dependent finding outside the selection. That warning does not add the investigation's local checks to a run. The [exit rules](cli.md#exit-status) distinguish a warning about a dependent finding from a gap in the selected scope.

### Check details

Search labels a behavior `modeled` if it has checks and `unchecked` otherwise. A check hit reports the current outcome or `stale` or `unrun`. Investigation hits report `open`, `retained` or `withdrawn` according to the finding.

A full check view shows the effective `scope`, the resolved `bind` map where used, [starting evidence](#starting-evidence), other authored fields, `address`, `freshness`, `changed`, `applicability` and available `observation`, `deploymentOwners` and `result`. Each present `applicability.implementation`, `applicability.operation` or `applicability.reasoning` exposes `status`, `changed` and any `basis` and `assessedAt`.

| Evidence within a check | Paths under `result.report` |
| --- | --- |
| Native outcome | `outcome.kind`, `outcome.name`, `unchecked`, `distinct` when present |
| Witness and counterexample | `witnesses[].trace[]` for a witness, `trace[]` for a counterexample. With `trace_kind: "branching_prefix"` the path ends where the branching property fails. Temporal loops can include `back_to` and `back_step`. |
| Trace reconstruction | `matched`, `states`, `behavior[]`, `coverage.observed_fields`, `coverage.missing_fields`, `coverage.actions`, `coverage.missing_actions`. A null `behavior[].line` marks a hidden step. |
| Induction | `obligations`, `proved`, `failed`, `unknown`, `failures[].reachability`. A bounded failure to reach a step applies only through the reported depth. |

Fields vary by native outcome. The Dossier interpretation is in `result.status` and `result.detail`. See [the scope of a result](../explanation/evidence.md). Coverage counts authored records. [Coverage goals](records.md#coverage-goals) can name known omissions. Neither establishes that the inventory is exhaustive.
