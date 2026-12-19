---
name: investigate
description: Test a new Dossier question by changing a premise, order, intervention or property. Try it on shared operations and retain a comparison when requested.
---

# Investigate a new question

Identify the decision, the closest saved answer and what could change it. Try the smallest remaining question without changing standing work. Use [Explore](../explore/SKILL.md) when existing results suffice.

From the plugin root two levels above this skill, run `bin/dossier --root "$workspace" <command>` with the host’s absolute path. Check host instructions, relevant `guidance`, `search`, `catalog`, `related` and `impact`. Inspect [source availability](../../docs/how-to/sources.md) and the [existing evidence](../../methods/evidence-assessment.md) that each alternative would need.

## Choose the comparison

Use [decision comparison](../../methods/decision-comparison.md) to distinguish changing a property from changing an action. For the deciding premise use `methods --skill investigate --topic <topic>` and `methods <address>` as needed. A [tactic](../../docs/how-to/methods.md) can suggest an alternative. It cannot authorize a write or justify an answer.

Inspect `models <owner> --structure`, native definitions, `models <address>` and `compare <exact-check> --with <exact-check>`. Reuse [shared operations](../../methods/executable-modeling.md) before transferring any verdict. Compare effective starts, calls, bounds, assumptions and the exact property. Recheck theorem premises and changed quantities per branch. Keep hypothetical actions separate from observations.

Use native inheritance for variants. A `baseline` names a standing Spock check and supplies no bindings. For [comparison groups](../../docs/reference/records.md#comparison-groups) that require identical measured inputs, select the same snapshot and [mapping](../../docs/reference/records.md#shared-mappings) on each check and set `sameBindings: true`.

## Try the question

Run `doctor`. For a [disposable trial](../../docs/how-to/investigate.md#run-an-unsaved-trial), pass `trial - --json` a title, objective and at least one new check in an investigation on stdin. Copy authored inputs from the manifest, not catalog rows. Put temporary extensions in a disposable copy and point `--root` there.

New trial results are model-only. References retain their own status. Read all outcomes, `groupIssues` and each `start.issues`. A failed start can invalidate an operational conclusion. Explain the [finding](../../docs/how-to/write.md#investigations-and-findings), first consequential difference, evidence, who controls the next step and remaining uncertainty.

## Preserve only when requested

Use `new investigation <id> --title "…" --objective "…"` and optional `--in <parent>`. Attach shared `support` to the decision and local premises to their checks. Preserve previous outcomes. Preview `investigate <id> --dry-run` since execution replaces referenced results too. Tie the finding to its current `comparison` and renew review after objective changes.

For [independent replay](../../docs/how-to/investigate.md#freeze-a-comparison), use `freeze <id> --out <new-directory>` outside the plugin and host. Inspect whole cited files and notices before sharing. Verify the frozen copy and rerun on a copy.
