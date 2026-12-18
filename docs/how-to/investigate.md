# Investigate a decision

A queue can finish the day with enough money and an unpaid claim if the claimant’s only attempt came before the transfer. Give [Investigate](../../skills/investigate/SKILL.md) the outcome you care about and the alternatives you can choose. Start with a temporary trial.

[Documentation](../README.md) · [Investigation fields](../reference/records.md#investigations) · [Worked trials](../tutorials/investigation.md)

> Compare funding the queue now with waiting one epoch, using the same recorded balances and claims. Can an eligible claim still be outstanding at the end of epoch 4? Let the operator remain inactive. Show the decisive sequence or tell me which premise is missing. Keep the trial unsaved.

Look for the assumption that explains the difference. An earlier payment on one path leaves open whether every eligible claim gets paid. If the missing step is a measurement, ask [Observe](observe.md) to establish it.

## Establish the baseline

1. [Find existing checks](explore.md) and read their exact properties. Inspect `impact` and `verify` at the addresses you intend to reuse. Preserve any previous comparison needed for replay before replacing results.
2. Fix the deployment, pending claims, balances, permissions, scheduling rules and observation horizon. Name the one condition that changes. Record other differences if the comparison cannot hold them fixed.
3. Specify how to distinguish the alternatives. For a delay, include a state in which another claimant can consume the available assets before funding arrives. If payment depends on an operator, allow the operator’s inaction unless the premise explicitly guarantees service.

An existing check can serve as `baseline`. Put additional dossier checks in `uses`. Each reference must identify one check. A new question can start with no references. For a joint guarantee, [model the interaction](author.md#select-a-property-that-could-change-the-answer).

## Isolate the difference

Keep the starting conditions fixed. First change when the operator sends funds. Then, in a separate comparison, ask whether the claimant can retry. If you want a stronger guarantee, keep the actions fixed and change the property from possible payment to inevitable payment. Each comparison tells you something different.

### Compare two schedules

Work out one execution by hand before interpreting a search over many executions. Take a queue with 30 units on hand and two eligible claims. A needs 40 units and B needs 30. The queue pays in full or leaves the claim outstanding. A single transfer adds 40 units. For this exercise, A attempts payment in epoch 3 and B attempts payment in epoch 4, with no retries.

| Step | Fund at the start of epoch 3 | Fund at the start of epoch 4 |
| --- | --- | --- |
| A attempts payment | 70 available, A receives 40 | 30 available, A remains unpaid |
| B attempts payment | 30 available, B receives 30 | 70 available, B receives 30 |
| End of epoch 4 | Empty queue, no debt | 40 available, 40 still owed to A |

Both branches have enough total funding. Their outcomes differ because A makes its only attempt before the delayed transfer. Keep the amounts, claimant order, refusal rule and end of epoch 4 fixed when testing that explanation.

> Show me the matching path in each model. Then admit a retry by A in epoch 4 on both branches. On the delayed branch, test whether payment becomes possible and whether A can still remain unpaid. Show the original paths alongside the revised outcomes.

With delayed funding, an optional retry can make payment possible while leaving the unpaid execution intact. Requiring the retry removes that execution. Give the stronger scheduling assumption its own comparison if the decision depends on it. Record who controls the retry, whether anyone is obliged to submit it and what the model assumes about execution before the deadline.

If an execution ends before the deadline, inspect the terminal condition. If it can wait forever in epoch 3, check how the model represents clock progress. State whether the property concerns all executions, only those reaching the deadline or the existence of one payment path. The [repayment example](../explanation/decisions.md) shows how preserving an option can still leave payment uncertain.

### Express the comparison

In Spock, one model can inherit another’s settings. Compare the initializer and overrides before attributing an outcome to the one difference you intended. The bundled oracle illustrates the two changes separately.

- **Change the intervention.** In the [oracle comparison](../../examples/osm/dossiers/osm/spock/osm.spock#L391-L403), `clear` inherits from `stop` and changes the requested action. Both models test the same invariant.
- **Change the property.** The [promotion trial](../tutorials/investigation.md#3-strengthen-the-property) retains the actions and starting values. It asks whether a possible outcome is inevitable.

Add a [comparison group](../reference/records.md#comparison-groups) if the shared premise or outcome would otherwise be hard to see. State what you hold fixed, what you measure and what changes. Record assumptions shared by every check in the investigation’s `assumptions` list.

Set `sameBindings: true` when every alternative in the group must use the same snapshot and bindings. Review any `groupIssues`. Even identical inputs can produce different initial states. Use `compare <address> --with <address>` on saved checks and inspect the initializers, settings, properties and first states of any returned paths.

## Run an unsaved trial

For the queue commands below, set `workspace` to your own workspace and prepare `experiments/delay.json` there. For a complete runnable example, use the [oracle trial](../tutorials/investigation.md#trial-investigations).

Start with the authored check in its manifest. Include a declarative title, an objective and at least one new check in the investigation. The responses from `catalog` and `trial --json` contain extra fields that the authoring schema rejects. Pass the file relative to the workspace root or use `trial -` to supply the object on standard input.

```sh
bin/dossier doctor
bin/dossier --root "$workspace" trial experiments/delay.json --json
```

Use `extension` to append a native property to the staged specification. For an entirely disposable exercise, put the extension and supporting files in a temporary workspace copy. Keep any new inputs separate from the existing model.

Read `references` for saved results and `checks` for the new runs. Trials leave references untouched and return model-only results for new checks. Inspect the decisive path, including who acted and which step changed the balance. For a witness, state which choices made it possible. For a missed deadline, show the steps that left the claim outstanding. If the search rules out payment altogether, explain why the other choices also fail. One unpaid path leaves that question open.

### Decide which work to retain

- Keep an exploratory change temporary while deciding whether a distinction matters. Preserve the authored trial inputs separately if another reviewer needs to repeat it.
- Add a check to the existing investigation when it tests the same decision under another explicitly identified premise. Reconsider the whole finding when the comparison changes.
- Start a separate investigation when the objective changes. Comparing payment timing at a fixed budget and choosing a funding source require different assumptions about control and availability.
- When a trial establishes a standing implementation rule, ask [Author](author.md) to document that rule with its owning behavior. Reference the resulting check from decisions that depend on it.

## Keep a comparison

A change to the allowed actions can invalidate an argument even when the recorded inputs stay fixed. A payment theorem that excludes fees cannot settle a comparison that introduces a fee. Read the [supporting evidence](../reference/evidence.md) for each alternative. Put only shared premises on the investigation itself.

> Keep this comparison as a Dossier investigation. Show which checks it reuses and pause before replacing any shared results.

Before refreshing a saved decision, use `investigate <id> --dry-run` to [preview the result files](../reference/cli.md#preview-writes). Check each referenced address. Rerunning a shared check can affect other investigations.

Use `new investigation` to create a durable record. If you already have an exact check address, pass it as `--baseline <address>`. To save the update investigation’s trial, [use its prepared inputs](#retain-the-tutorial-trial).

```sh
bin/dossier --root "$workspace" new investigation funding-delay \
  --title "Queue funding delay" \
  --objective "Compare outstanding claims at the end of epoch 4 under immediate funding and a one-epoch delay."
```

Edit the returned `investigation.json`. Include the decision conditions, supporting dossier checks and any new checks. When grouping alternatives, describe each intervention in its `change` field. In the [oracle comparison](../../examples/osm/dossiers/investigations/withdraw/investigation.json), `stop()` and `void()` are both hypothetical calls. The investigation uses `stop()` as the baseline. Both checks select the same snapshot and mapping. Only the starting conditions were observed.

- **Existing checks suffice.** Set `baseline` or `uses` and leave `checks: []`. Run `catalog investigations/funding-delay --json` and `verify investigations/funding-delay`. If the comparison is available, you can [record a finding](#record-a-finding) without rerunning a model.
- **New checks or changed model inputs.** Copy the authored inputs and any extension into the project at their referenced paths. For recorded checkpoints, include `evidence` on each new check. A baseline contributes source citations. Its measurements and assessments do not carry over automatically.

**Running `investigate` replaces results for the referenced dossier checks too.** Preserve earlier decisions first.

```sh
bin/dossier --root "$workspace" investigate funding-delay --json
bin/dossier --root "$workspace" impact investigations/funding-delay
```

Resolve incomplete checks. [Review each required layer](review.md#renew-one-assessment) before recording a finding.

## Retain the tutorial trial

Use the temporary workspace from [the update investigation](../tutorials/investigation.md). Its `promotion.json` contains the authored investigation. Its `question.spock` extends the model. Keep both files available. These commands create a manifest from the original input and run the comparison in that copy of the project.

```sh
bin/dossier --root "$workspace" new investigation promotion \
  --title "Promotion at the next update" \
  --objective "Test guaranteed promotion from the same checkpoint as the saved witness." &&
  cp "$workspace/promotion.json" "$workspace/dossiers/investigations/promotion/investigation.json"
bin/dossier --root "$workspace" investigate promotion
```

Expect exit 2 for pending assessments. Inspect `investigations/promotion/guarantee`. Compare the trial’s invalid-sample path with the [contract branch](../../examples/osm/src/osm.sol#L131-L139) and [independent exercise](../../examples/osm/dossiers/osm/evm/OSM.t.sol#L96-L114). For the measurement, reconcile the [raw readings and decoder](../../examples/osm/observations/README.md) with the snapshot. The observed clock fixes the earliest eligible timestamp. A block, a caller and an invalid response at that time are hypothetical.

[Record separate assessments](review.md#renew-one-assessment) for `implementation` and `operation` when supported. Check `verify investigations/promotion` again. With both reviews linked, expect exit 1 for the counterexample. A decisive violation can support a finding.

## Record a finding

Read `investigations[0].comparison` in `catalog investigations/<id> --json` for the **saved investigation**. If the digest is absent, inspect `impact` for open work. A comparison based solely on model results supports only a model-level conclusion.

In the owning `investigation.json` add a `conclusion` object. Set `text` to the scoped answer and `comparison` to that exact digest. Include the decisive path, the remaining obligation or uncertainty and what would reverse the answer. See a [retained comparison](../../examples/osm/dossiers/investigations/withdraw/investigation.json) for the complete shape.

Verify the whole investigation and confirm that its catalog entry displays the intended `conclusion`. A new comparison can be available while the previous finding is withdrawn. Reconsider that finding before attaching it to a new digest.

## Freeze a comparison

Set `id` to the bare investigation ID, such as `promotion` or `funding-delay`. Set `bundle` to the absolute path of a new directory outside the workspace and plugin. Its parent must already exist.

```sh
bin/dossier --root "$workspace" freeze "$id" --out "$bundle"
bin/dossier --root "$bundle" verify "investigations/$id"
bin/dossier --root "$bundle" catalog "investigations/$id" --json
```

Compare `investigations[0].comparison` and `investigations[0].conclusion` with the original catalog. A bundle can contain a valid comparison without any finding. Export omits withdrawn conclusions.

The bundle contains a workspace with the relevant records, reports and **whole cited files**, even for line ranges. It carries pinned sources under `archived-sources/`. Inspect contents, licenses and replay dependencies before sharing. For a rerun, use a separate working copy with the same Dossier and Spock versions. A dossier included only for its deployment identity can leave gaps in whole-workspace verification.
