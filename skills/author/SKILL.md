---
name: author
description: Develop a full Dossier for a module, codebase or system. Build shared Spock operations and check the independent claims a reader will rely on. Author selected Lean proofs and reusable evidence from calculations or concrete executions. Extend one rule or promote a finding.
---

# Author checked documentation

For a request to **build or complete a dossier**, give the next agent an executable account of the implementation at a named revision and boundary. The next agent should be able to run an unfamiliar sequence without rebuilding the state or guards, and find each independently useful answer with its limits. For **one standing behavior**, extend just the relevant rules and evidence. Route a new question alone to [Investigate](../investigate/SKILL.md) for a disposable trial.

## Locate the implementation and its owner

Run `bin/dossier --root "$workspace" <command>` from the plugin root two directories above this skill. Use the absolute host path. In a new project follow [workspace setup](../../docs/how-to/workspace.md). Read `guidance` and follow [shared conventions](../../docs/how-to/guidance.md) to their sources. Declare the guidance the explanation needs.

Find the owner with `search`. Read `catalog <address>` and `impact <address>`, then extend the returned `manifest`. Otherwise use `new codebase <id> --title "…"` for an implementation or `new system <id> --title "…"` for enduring interactions. Add `--in <parent>` for a [configured collection](../../docs/how-to/workspace.md#keep-records-near-their-owners).

Whenever you add, rename or retire a dossier, maintain [the reading outline](../../docs/how-to/workspace.md#curate-the-dossier-outline) in `dossiers/navigation.json` in the same change. Read `navigation`, place the ID once beside related mechanisms and run `navigation --check`. If no outline exists, establish one for the discovered dossiers. Keep IDs through moves and title edits. Leave investigations and evidence with their owners.

Inspect the working tree and record the revision. Cite [existing sources](../../docs/how-to/sources.md) with workspace-relative paths or reviewed `@id/path` pins. Follow imports and inherited guards. Cite a whole file where a change outside a range could alter the rule. Reuse exercises and notes in place. Leave unavailable code explicit.

## Build the shared rules incrementally

For a [full dossier](../../docs/how-to/commission.md), trace the interface before choosing properties. Identify the shared state, identities, units, entry points, authority, failure paths, external calls and transaction boundaries. Locate the owner of each mechanism. Use `models [address]` to find checks, then inspect the native definitions and imports for reusable rules, including ones no check selects.

Set a [coverage goal](../../docs/how-to/author.md#maintain-a-coverage-goal) for the requested capability in `coverageGoal.target`. Keep concrete omissions in `remaining`. Let the most consequential unanswered question choose the first increment. Keep the broader goal when that question is settled.

1. Start with [two related operations on the same state](../../docs/how-to/compose.md). Run them together early. Check that the second sees the first operation’s writes. Extend those definitions at their owner as coverage grows.
2. Give each operation parameters for the inputs that can vary. Preserve guards, results, writes and unchanged fields. Keep identities consistent across calls and handle aliases such as sender and recipient being the same account. Put sample actors, amounts, schedules and bounds in the exploration. A check may always choose the largest payment even when the payment rule accepts smaller amounts.
3. Distinguish an unavailable move from an attempted call that reverts. Admit the attempt when refusal matters. Follow caller changes and call order, model any rollback and exclude interleavings the implementation forbids.
4. Reuse Spock functions, actions and predicates across standalone and composed checks. Vary initializers, action selection and properties with native models. If two representations are needed, identify the authority for each concern, how their states relate and what must be reconciled after a change.

For a consequential interaction, follow the actual caller, permission, target, effect and conditions. Reuse workspace participant keys from `relationships`. Put [directed relationships](../../docs/reference/records.md#directed-relationships) on the behavior that explains them. A ledger may credit an account without calling it. Inspect the code and evidence before assigning meaning. Keep the links readers need, without copying the call graph.

## Identify the promises in each behavior

For comprehensive work, read each important behavior as the next user would. Derive what they might rely on from the interface, source and prose before choosing the checks. Which answers could differ in truth, require a different premise or quantifier, go stale independently or change what someone does?

- Follow permission through the remaining guards to actual execution. Try the converse, a refusal, rollback, an unchanged field, an adjacent amount or the opposite order where it could change an answer.
- If a caller can succeed, consider whether the option stays available, every admitted schedule succeeds or someone can ensure success. A path to payment can coexist with a path that leaves a debt unpaid. Check both when the distinction matters.
- Give each [independent proposition](../../docs/how-to/author.md#choose-the-unit-of-a-check) a stable check ID, declarative title, real native property, boundary, result and relevant evidence, or state the unresolved claim and why. Reuse the start, actions and helpers. Vary the native model when the verdict needs to stand alone. Keep hypothetical policies in investigations.

One check can answer a narrow rule. An invariant, step property and reachability witnesses can jointly support it. Keep related predicates together, avoid repeating a run under a new title and separate mechanisms into behaviors. For a focused request, stop when the evidence answers it.

Distinguish [a path from each starting state](../../docs/reference/spock.md#reachability-across-starting-states) from a witness for one selectable case. Inspect both ends of sampled ranges. Keep measured starts fixed unless the question explicitly varies them.

## Choose evidence for the unresolved question

Spock explores the actions, schedules and properties. Check the selected mode’s arithmetic range. A restricted witness needs a compatible concrete execution. A wider guarantee needs [coverage of relevant starts and steps](../../docs/explanation/reuse.md) and preservation of the property. State which paths a reduction excludes or adds. Keep unsupported semantics open.

Enforce the horizon in the actions. Spock can still take enabled steps when `terminal` holds. Try a step past the intended end. Exercise a failing path too. Use [exact trace values](../../docs/reference/results.md#outcomes) for comparisons beyond the safe binding range. Preserve exact quantities in the host and test any split representation at the carry and borrow boundaries.

Choose the smallest result that answers the question. A path or concrete balance rarely needs a new proof. Reach for [Lean](../../docs/explanation/lean.md) when the conclusion must cover arbitrary inputs, an unbounded family of finite sequences or a reduction that discards behavior. Reuse definitions and existing lemmas. A full dossier can be complete within its declared scope with no Lean project.

Use `evidence` to find existing work before adding optional [`facts`](../../docs/reference/evidence.md) to the owning dossier.

- For exact quantities, use a host `calculation` with integer inputs, units, checked ranges, signs, casts and intermediate rounding. Try a one-unit change.
- For a concrete sequence, use an independent `execution` of the implementation. Identify the revision, starting state, actual returns and rollback. Label simulated cases separately from historical observations.
- For a general obligation, consider a [Lean theorem](../../docs/how-to/prove.md) about the state transitions or a reduction. State the premises and conclusion before proving it. Pin the project, list the local imports and run `prove evidence/<owner>/<id>` on trusted inputs. Inspect the declaration, type and axioms. Leave incomplete proofs open. Spock’s own `mode: "prove"` is a separate result.

For host records, run the project’s method and compare the retained output before `attest evidence/<owner>/<id> --basis "…"`. Use `--failed` for an unsuccessful exercise. Attesting records your judgment and runs no host code. If a host uses Lean to compute a table, record the generated values as a calculation. Check the reachable inputs and link any theorem about completeness separately. Never infer a theorem from a successful evaluation.

## Document and challenge each increment

Apply the [writing guide](../../docs/how-to/write.md) and [record reference](../../docs/reference/records.md#dossiers). Use functional section names in `modules` and declarative behavior titles such as **Stopping updates preserves both quotes**. Keep IDs stable. Lead with the actor, condition and effect. Cite the enforcing code. Document refusal, preserved state, obligations and limits. Separate inferred `implications` from checked propositions. Leave unchecked rules visible with reasons. Link a [condition](../../docs/reference/records.md#conditions) to its named predicates when a distinction changes a decision.

Run `doctor`. Read `node_modules/.bin/spock skill` in the plugin checkout or `spock skill` with the matching executable on PATH. Follow [the first check](../../docs/tutorials/first-check.md) for the record layout. Title the proposition with its exact strength and polarity. Keep that title even when refuted. Predict an adverse case and demonstrate that the decisive branch is reachable. State finite choices, exclusions and actor assumptions.

For [measured inputs](../../docs/how-to/observe.md), inspect the actual initializer. Reuse a `mapping` for shared bindings and use `startTrace` for an independent starting observation. Cite the raw measurement or its reproduction in `evidence`. Keep hypothetical actions distinct from the observed start.

For a new or revised model, run [`lint <address>`](../../docs/reference/spock.md#model-diagnostics). Inspect excluded branches against the intended scope. Keep real guards even if a narrow schedule never reaches them. A trusted host can use [model-based tests](../../examples/pool/README.md#model-based-tests) to compare sampled steps against the implementation.

Preview uncertain writes with `check <address> --dry-run`. Run `check <address>` to replace the selected results. Read every row. A conclusive run awaiting assessment can exit 2. Compare each relevant guard, outcome and state change with source and an independent implementation exercise. Cite the exercise in `implementationEvidence`. Record supported judgments with `assess <exact-check> --layer implementation --basis "…"`. Review deployment and measurement separately before using `--layer operation`.

Link relevant facts with `support` at the narrowest behavior or check. Give the `record` address, a `relation` of `reviewed`, `differential` or `assumed`, and a `basis` explaining the mapping and limits. Review that link separately with `assess <exact-check> --layer reasoning --basis "…"`. A mathematical proof establishes its own statement. Keep any unverified connection to the model or source conditional.

## Hand off the account

Run `verify <address>`. Compare the goal with the actual interface, executable sequences, refusals, arithmetic, transaction boundaries, checked bounds, independent exercises and any requested deployment evidence. Try a different order or caller using the same operations. Identify what another agent can execute together and where the definitions live.

Before closing a behavior, point from each consequential sentence to its evidence or mark the inference, assumption or gap. Update the goal in the same authorized edit. Close only items supported by evidence. Narrow partial answers, add missing cases and report the next useful check. A count of checks or an empty list cannot certify completeness. When promoting a finding, preserve the original investigation and keep its hypothetical premises there.
