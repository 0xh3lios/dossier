---
name: review
description: Assess what a dossier still establishes after a change, identify unsupported propositions or gaps in coverage, and renew affected evidence when requested.
---

# Review the basis for a claim

Start with the decision a reader would make. A verified implementation rule, a current model run and a proved theorem can all be accurate while the proposed conclusion exceeds their scope. A request for review alone leaves files unchanged.

Read host instructions, `guidance` and the [source identities](../../docs/how-to/sources.md). From the plugin root two levels above this skill, run `bin/dossier --root "$workspace" <command>` with the absolute host path. Follow the [review guide](../../docs/how-to/review.md) for the requested scope.

## Derive the claims independently

Read the behavior, source and interface before letting existing checks define the questions. Which sentence could be false with every result unchanged? Try a converse, a one-unit boundary, a different caller, a reverse order, a refusal or a changed external response. Distinguish permission from success, a witness from a guarantee and eligibility from progress.

Match each material assertion to an authored [proposition](../../docs/reference/propositions.md) or a specific gap. Check the direction, quantifier, conditions, exceptions and actual evidence. Follow each use to its assertion, call or path. Distinguish support, challenge, illustration and assumption. One narrow answer may suffice. A bundle of predicates can still have a single verdict.

For a [full dossier](../../docs/how-to/commission.md), compare the interface, executable operations, reviewed obligations and measured deployments separately. Try two or three existing operations in a new order without rebuilding guards or balances. Check aliases, units, sample values embedded in the rules, interleavings inside transactions, refusal and rollback. Run `navigation --check` after ownership changes.

## Check what a reader will infer

Use the [writing guide](../../docs/how-to/write.md). For a broad review, read the dossier in order. Identify the first place a reader must guess a term, actor or state change. Then open a decision-critical proposition directly. Can someone tell when it applies, what could reverse it and how the evidence bears on it? Report the misleading inference and the smallest correction that would prevent it. Keep narrow reviews focused on the affected passage.

## Trace the relevant evidence

Use `catalog <address> --json`, `related <address>`, `related file:<path>`, `impact` and `verify`. Follow `manifest` to the owner. A proposition shows evidence uses, a rule has prerequisites and a Spock check has assessments. Inspect each row on a nonzero exit.

- **Implementation.** Match the selected build to the cited source. Compare what the test attempted, returned and changed. For [Certora](../../docs/how-to/verification.md), require independent Dossier-owned CVL, configuration, helpers and fresh evidence. Upstream reports are references. Check invocation, signatures, `changed`, rule `issues`, prerequisite results, satisfiability, quantifiers, constructor and preservation cases, reverts, summaries, loop bounds and sanity evidence. A native `SUCCESS` covers the selected obligation.
- **Model.** Read `models <owner> --structure`, `models <address>` and the actual definitions. Check resolved starts, [quantifiers](../../docs/reference/spock.md#reachability-across-starting-states), actions, assumptions, horizon and stopping conditions. Identify paths a reduction adds or removes. Compare the report’s state count with the rows it returns. A failed possibility can give only the prefix from which the goal is unreachable.
- **Mathematics.** Use `evidence <address>` to inspect a [Lean theorem](../../docs/how-to/prove.md), type, assumptions, imports, axiom basis and receipt. For a calculation check keys, units, signs, intermediate ranges, rounding and a decisive boundary. Review `support` independently. Agreement on samples cannot establish general correspondence.
- **Deployment.** Match identity, revision, checkpoint, raw values and unknowns. Trace each binding into the initializer. Inspect `start.issues` and `start.compatibility`. A partial trace can fit several starts. Check any later choices and who controls them.

Read `catalog investigations/<id>` before citing a finding. Check the objective, variants, `groupIssues` and `conclusionStale`. Withhold a withdrawn comparison. Identify which earlier rule survives the change.

When code and model disagree, include both sides of the repair in the review. Name a call that distinguishes them and the rule or assumption to reconcile before anyone renews the assessment. A new execution can confirm the mismatch while the old model keeps producing the same answer.

## Renew only the affected work

When maintenance is requested, preserve prior inputs and outcomes. Fix the owner and preview writes. Use [Author](../author/SKILL.md) for a new verification project. Preserve failures. Repeat only affected calculations, executions or proofs. Refresh `models <owner> --capture` after native definition changes. Remember that `investigate <id>` replaces referenced results too.

Review `applicability.implementation`, `operation` and `reasoning` independently. Use `assess <exact-check> --layer <layer> --basis "…"` only for a supported comparison. Confirm `verify` and `impact` at the proposition and decision. Reconsider any withdrawn finding against the new comparison. Never edit generated hashes.

Lead with the surviving answer and the condition that changed. Give the decisive evidence, contrary cases, revision or checkpoint and what would resolve remaining uncertainty. A count of successful runs cannot establish completeness.
