---
name: author
description: Build or extend a maintained Dossier for a codebase, behavior or system. Write propositions, verify selected Solidity rules with Certora, develop reusable Spock operations and Lean proofs, or retain a standing result.
---

# Author a dossier

A [full commission](../../docs/how-to/commission.md) should leave a reader able to explain the implementation and another agent able to run its operations together. For a single standing behavior, extend its owner narrowly. A new question or hypothetical change alone belongs to [Investigate](../investigate/SKILL.md).

## Establish the subject

From the plugin root two directories above this skill, run `bin/dossier --root "$workspace" <command>` with the absolute host path. Read local instructions, relevant `guidance` and `navigation`. Use `search`, `catalog <address>` and `manifest` to find the existing owner, then `impact` before replacing evidence. Follow [Workspace](../workspace/SKILL.md) for a new collection. Maintain `dossiers/navigation.json` and run `navigation --check` when ownership changes.

Cite the [implementation](../../docs/how-to/sources.md), selected revision, build and deployments directly. Keep measurements and provenance with the host. Use upstream specifications, tests, audits and notes as leads. Derive the account from the implementation and write the verification inputs, models, cases and explanation in the [owning dossier](../../docs/how-to/workspace.md#organize-one-dossier). Avoid copying source files.

For a full dossier, inventory public and inherited operations, shared storage, units, identities, authority, guards, rounding, external calls, rollback, deferred obligations and consequential orders. Choose a small sequence through shared state to develop first. Track the rest in `coverageGoal.target` and specific `remaining` items. Keep the broader goal even after settling one question.

## Write the mechanism before selecting evidence

Use the [writing guide](../../docs/how-to/write.md#build-understanding-across-a-dossier). Introduce the purpose and boundary in the dossier. Order the [modules](../../docs/reference/records.md#dossiers) by what a reader needs to know. A module can be inline or selected by the ID of `behaviors/<id>.json`.

Follow one identity or obligation through the ordinary call. Change a decisive condition and show what the caller can still do after refusal. State who acts next. Name recurring [conditions](../../docs/reference/records.md#conditions) and verify the meaning of directed [relationships](../../docs/reference/records.md#directed-relationships) in code. Separate calls, permission, configuration and indirect effects.

Before reading the check list, ask which sentences could differ in truth or change a decision independently. Look for permission versus success, exact boundaries, unaffected balances, retry, ordering and the difference between availability, progress and control. A narrow mechanism may need only one answer.

Give each independent statement a [proposition](../../docs/reference/propositions.md) under its behavior. Keep the subject and decisive conditions understandable from a direct link. Preserve the direction of `statement` through refutations. Supply `when` and `exception` where material. Each `uses` entry cites one `rule`, `fact` or local `check`. Give its `role` and explain in `basis` which assertion, path or calculation matters. Name any `gap`. Account for every local check when authoring the array. A proposition can combine evidence or need no Spock check.

## Choose evidence for the unanswered part

- **A particular Solidity build.** Follow [local verification](../../docs/how-to/verification.md) and the [Certora profile](../../docs/reference/certora.md). Reuse appropriate Dossier-owned work. Write new CVL, configuration, harnesses and helpers from scratch in `certora/`, even if an upstream rule would be identical. Record derivation in `certora/runs.json`. Check satisfiable premises, reverts, signatures, base and preservation cases and prerequisites. Challenge a false assertion in a disposable build. Use only a trusted local Prover with an explicit JAR. Never upload as a fallback. Preview `--from <run-directory> --dry-run` before retaining a fresh run. Leave blocked obligations open.
- **A sequence.** Inspect `models <owner> --structure`, `models <owner>`, native files and imports. Start with [operations on shared state](../../docs/how-to/compose.md). Extend a missing rule at its owner. Preserve parameters, aliases, caller changes, refusal and rollback. Put sample values, schedules, starts and bounds in the environment. An excluded move can hide an attempted call that fails. Enforce horizons in actions. `terminal` alone can leave steps enabled.
- **A calculation or general relationship.** Register [facts](../../docs/reference/evidence.md) for exact calculations, execution tests and [Lean theorems](../../docs/how-to/prove.md). Reproduce trusted host output before `attest`. For a theorem run `prove evidence/<owner>/<id>` and inspect the type, imports and axiom basis. Explain correspondence to the model and code separately.
- **A deployment.** Use [Observe](../observe/SKILL.md) to establish the identity, checkpoint, exact inputs and effective start. Keep later actions hypothetical.

## Challenge the result and hand off

For Spock, run `doctor` and read `node_modules/.bin/spock skill`. Follow the [first check](../../docs/tutorials/first-check.md) and [model guide](../../docs/reference/models.md). Refresh `models <owner> --capture` when native inputs change. Inspect [quantification across starts](../../docs/reference/spock.md#reachability-across-starting-states), arithmetic and any executions added or lost. Make the decisive case reachable. Several properties can share one verdict. Use separate checks for independently needed outcomes.

Run `lint`, preview `check <address> --dry-run` and run the selected check. Inspect outcomes even on exit 2. Compare a boundary or adverse order independently, cite `implementationEvidence` and put `support` at its narrowest consumer. [Assess each applicable layer](../../docs/how-to/review.md#renew-one-assessment) separately.

Verify the proposition and its evidence. Read the account in order, then open a proposition alone. Repair any missing premise at its owner. For a full commission, try an unfamiliar sequence on the shared operations. Report the scoped answer, open work and evidence needed next.
