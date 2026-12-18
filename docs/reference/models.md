# Model components and execution environments

A **component** groups reusable state and operations in a Spock program. An **execution environment** selects how to initialize that state, which operations can run and when a run may stop. Several checks can use the same environment and test different properties.

The withdrawal pool’s [payment action](../../examples/pool/dossiers/pool/spock/pool.spock#L26-L33) accepts an amount. Its [ordinary environment](../../examples/pool/dossiers/pool/spock/pool.spock#L44-L47) chooses one or two units and permits release, payment or waiting. The [standing check](../../examples/pool/dossiers/pool/dossier.json) asks whether settlement is reachable. Each of these can change independently.

## Files and ownership

| File beside the dossier | Owner | Contents |
| --- | --- | --- |
| One or more `.spock` files, including imports elsewhere in the workspace | Model author | Executable rules, actions, initializers, properties and native model declarations |
| [`spock/models.json`](../../examples/pool/dossiers/pool/spock/models.json) | Dossier author | Optional descriptions of the components and environments, including the choices and omissions that matter to a reader |
| [`results/models.json`](../../examples/pool/dossiers/pool/results/models.json) | `models <id> --capture` | Optional compiler inventory shared across this dossier’s standing selections |
| `results/<section>/<behavior>/<check>.json` | `check` | One [native outcome](results.md#native-model-details), including selected settings when available |

`spock/models.json` explains the choices the author made. `results/models.json` records which definitions the compiler found. Either can exist on its own. Editing the explanation leaves the executable inputs unchanged. Capturing definitions records structure alone. For a verdict, inspect the check result.

## Addresses

| Object | Form | Example |
| --- | --- | --- |
| Component | `<owner>/models/spock/components/<id>` | `pool/models/spock/components/pool` |
| Operation | Component address followed by `/<name>` | `pool/models/spock/components/pool/pay` |
| Environment | `<owner>/models/spock/environments/<id>` | `pool/models/spock/environments/ordinary` |

These are reader addresses. Use them with `catalog`, `related`, `models` or [MCP](mcp.md). Use `impact` to inspect dependencies. Select a check to execute or replay it. An operation name is the native identifier, including case. Renaming it changes the address.

## Authored descriptions

`spock/models.json` has `version: 1` and at least one component or environment. Both lists are optional. Each entry needs an [ID](records.md#addresses) and a declarative `title`. Paths are workspace-relative. The following complete file describes a single operation from the pool.

```json
{
  "version": 1,
  "components": [{
    "id": "pool",
    "title": "Withdrawal pool",
    "source": "dossiers/pool/spock/pool.spock",
    "type": "Pool",
    "purpose": "Locked funds become spendable on release.",
    "operations": [{
      "name": "pay",
      "title": "Pay the claim",
      "condition": "The amount is positive and fits both free funds and the claim.",
      "effect": "Subtract the amount from free funds and the claim.",
      "refusal": "An unaffordable payment is unavailable in this model."
    }]
  }]
}
```

### Components and operations

| Field | Meaning |
| --- | --- |
| `source` | A `.spock` file among this dossier’s check inputs, including imports |
| `type` | Optional native receiver, here `Pool`. Omit for a free function. |
| `purpose` | What this component represents and why its state matters |
| `state` | Optional map from field name to meaning, including units where relevant |
| `operations` | Nonempty list. Each operation has a native `name`, readable `title` and `effect`. A source and qualified name may appear once. |
| `condition`, `refusal` | Optional operation fields. Distinguish a disabled action, a returned failure and a rolled-back call. |
| `steps` | Optional ordered account of calls inside one operation. A step has `title` and optional `detail` and `via`. |
| `sections` | Optional list of module IDs where the operation introduces the mechanism. At most one lead operation per module. |
| `support` | Optional [support links](evidence.md#support-links) to this dossier’s Lean theorems. The basis describes how the mathematics relates to the operation. |

A step’s `via` names `<component-id>/<operation-name>`. For example, `pool/pay` refers to `Pool::pay`. A step can describe an effect internal to a function without naming a separate operation.

An operation’s theorem link provides mathematical context. A check that relies on a theorem also needs its own support link and review. Changing the theorem can reopen that review while leaving the Spock outcome current.

### Environments

| Field | Meaning |
| --- | --- |
| `spec` and `next` | Workspace path of the selected specification and resolved next action, such as `Pool::ordinary` |
| `kind` | `sequence` for a prescribed order, `comparison` for selected cases or orders, `exploration` for repeated action choices, `calculation` for a computation |
| `start` | Starting conditions, including what is measured, assumed or left free |
| `inputs` | Optional map from a readable dimension to its admitted values. Preserve exact units. |
| `steps` | Nonempty list of steps. In an exploration these describe available choices. In a comparison, `branch` can name an alternative. |
| `retains` | State that survives into the next transition. Identify intermediate quantities reduced to flags. |
| `limits` | Exclusions that change what a reader can infer |
| `checks` | Nonempty map keyed by `<section>/<behavior>/<check>` within the dossier. Each entry has a `title` and optional `detail` and [`example`](propositions.md#worked-examples). The example belongs to that entry and omits `propositions`. |

An environment step may list its relevant `checks` using the same relative keys. Omit that field for a shared step. Each member check needs at least one relevant step. A check can appear in only one authored environment. Filtering the display leaves the native run intact.

In a comparison, put common steps first and keep each named branch together. Branches describe alternatives from the common prefix. For example, after an approval one branch revokes the grant and retries. Another spends the original grant. Putting the two alternatives in one sequence would give the payment a different starting state.

## Compiler inventory

```sh
bin/dossier --root examples/pool models pool --structure --text
bin/dossier --root examples/pool models pool --capture --dry-run
```

The first command reads the current catalog. The second previews the destination and selection count. Omit `--dry-run` to invoke the pinned Spock compiler on each prepared selection and replace the generated file. Capture lowers the program without exploring states. It needs a dossier ID. A failed selection leaves the previous file in place.

`program.definitions` contains structures, functions and actions compiled from the initializer, next action and their static dependencies. Each entry has a workspace file, inclusive source lines and a native name. Structures have typed fields. Functions and actions have parameters and direct call indices. `program.uses` maps each relative check key to its input digest, definition indices and available property expressions. Indices belong to this particular selection. Use logical addresses to refer to operations elsewhere.

A saved invariant body is the predicate Spock evaluated. A saved state predicate from a temporal formula is only one operand. Inspect the [native property](spock.md#paths-in-a-native-report) for its path and time operators. Static inclusion says nothing about which branch executed. Unselected helpers may still exist in the source.

## Grouping and changes

`models <address> --structure --json` returns `dossiers[]` with the scoped descriptions, available compiler inventory, any issues, relevant theorems and `selections[]`. A selection lists the individual check addresses, properties, outcomes and applicability. [`models [address]`](cli.md#reading-model-differences) groups uses by the native declaration instead.

Dossier compares selected files, execution modes, scopes, observations, mappings, trace paths, bindings, state limits, assumptions and saved native settings. A shared next action alone cannot merge two starts. Different properties may share an environment. Truncated, stale or unavailable settings stay separate.

`verify` and `impact` report model inventory issues separately from check outcomes. A changed input removes that selection’s old compiled data from the current view. An invalid checksum withholds the inventory. Review the native definitions, capture again and compare the authored descriptions with the new program. A matching inventory cannot establish the accuracy of the prose.

[Read the model in Explorer](explorer.md#models-and-proofs) · [Maintain shared operations](../how-to/compose.md) · [Review a change](../how-to/review.md)
