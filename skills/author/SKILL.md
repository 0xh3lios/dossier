---
name: author
description: Build or extend a maintained Dossier for a codebase, behavior or system. Write propositions, verify selected Solidity rules with Certora, develop reusable Spock operations and Lean proofs, or retain a standing result.
---

# Author a dossier

For a [full commission](../../docs/how-to/commission.md), leave an account another agent can extend and run. For one standing behavior, extend its owner narrowly. Route a new hypothetical question to [Investigate](../investigate/SKILL.md).

## Establish ownership and scope

From the plugin root two levels above this skill, run `bin/dossier --root "$workspace" <command>` with the host’s absolute path. Read host instructions, `navigation` and relevant `guidance`. Use `search`, `catalog <address>`, the returned manifest and `impact` before changing work. Use [Workspace](../workspace/SKILL.md) for a new collection.

For a module, follow [behavioral extraction](../../methods/behavioral-extraction.md) and [shared operations](../../methods/executable-modeling.md). Inventory the implementation before selecting the first sequence. For the current obligation, use `methods --skill author --topic <topic>` and `methods <address>` to open the matching method and any useful local or portable [tactic](../../docs/how-to/methods.md). Project advice cannot establish a claim or authorize a change.

## Maintain the account

Cite the [implementation](../../docs/how-to/sources.md), revision, build and deployment directly. Keep raw measurements with the host. Derive other material independently in the [owning dossier](../../docs/how-to/workspace.md#organize-one-dossier). Preserve stable IDs. Maintain `dossiers/navigation.json` and run `navigation --check` after ownership changes.

Follow the [writing guide](../../docs/how-to/write.md). Explain the mechanism, actors, ordinary outcome and refusal. Derive [independent propositions](../../methods/proposition-design.md) before reading the checks. Preserve each statement’s direction. Record material conditions, exceptions and open gaps. For each [use](../../docs/reference/propositions.md), name the exact rule, fact or check, its role and the basis for applying it. Account for every local check.

## Produce and inspect the selected evidence

- **Implementation.** Follow [verification](../../methods/implementation-verification.md) and the [local procedure](../../docs/how-to/verification.md). Author CVL, helpers, harnesses and configuration from scratch under `certora/`. Upstream projects and reports are references only. Record derivation in `certora/runs.json`. Use only a trusted local Prover with an explicit JAR. Never upload as a fallback. Preview `--from <run-directory> --dry-run` before retaining fresh evidence. Keep blocked obligations open.
- **Sequences.** Inspect `models <owner> --structure`, actual native definitions and imports. Extend the shared state and operations at their owner. Separate execution choices from implementation rules. Run `doctor`, read `node_modules/.bin/spock skill` and follow the [Spock guide](../../docs/reference/spock.md). Refresh `models <owner> --capture` after native edits. Run `lint`, preview `check <address> --dry-run`, then check and inspect every outcome.
- **Mathematics and execution.** Use [exact arithmetic or proof](../../methods/mathematical-reasoning.md). Reproduce host output before [attesting](../../docs/reference/evidence.md). For a [Lean theorem](../../docs/how-to/prove.md), run `prove evidence/<owner>/<id>` and inspect the type, imports and axioms. Justify correspondence separately.
- **Deployments.** Use [Observe](../observe/SKILL.md) for measured starts.

Attach `implementationEvidence` and `support` at the narrowest consumer. [Assess each layer](../../docs/how-to/review.md#renew-one-assessment) on its own evidence. Run `verify`, inspect the proposition alone and report remaining work. For comprehensive work [check coverage](../../methods/coverage-assessment.md) against `coverageGoal.target`, try an unfamiliar sequence and update `remaining`.
