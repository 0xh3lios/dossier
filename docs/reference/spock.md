# Spock in Dossier

[Documentation](../README.md) · [Checks](records.md#checks) · [Execution and results](results.md)

[Spock](https://github.com/leostera/spock) is the language and checker Dossier uses to test protocol behavior. A `.spock` file defines the states, actions and properties. Dossier selects a model, supplies any recorded inputs and keeps the result with the behavior or decision it concerns. A reviewer connects that model to an implementation and, where relevant, a deployment.

[Oracle comparison](#one-property-two-actions) · [Model selection](#the-selected-model) · [State and step properties](#state-and-step-properties) · [Temporal properties](#temporal-properties) · [Evidence paths](#paths-in-a-native-report) · [Execution modes](#choosing-an-execution)

## One property, two actions

> Use Explore to compare the two checks in `investigations/withdraw`. Show me what stays fixed, the action that changes and the fields that decide the result. Use the saved evidence.

The [oracle investigation](../../examples/osm/dossiers/investigations/withdraw/investigation.json) compares two ways an authorized operator could withdraw a quote. The [checkpoint](../../examples/osm/observations/checkpoint.json) records a running oracle, a valid current price and a permitted reader at Ethereum block 26,038,516. Both actions are hypothetical.

The [property](../../examples/osm/dossiers/osm/spec/osm.spock#L320-L329) requires a completed request to succeed, stop updates and leave the reader seeing an invalid quote. The [two models](../../examples/osm/dossiers/osm/spec/osm.spock#L391-L403) share the starting state, assumptions and invariant. The second inherits the first and changes the action.

| Contract action | Decisive modeled state | Saved result |
| --- | --- | --- |
| [`stop()`](../../examples/osm/src/osm.sol#L97-L99) | `stopped` becomes true. `currentValid` stays true. | [`violated`](../../examples/osm/dossiers/osm/results/operations/stop/validity.json) |
| [`void()`](../../examples/osm/src/osm.sol#L122-L126), modeled as `clear` | `stopped` becomes true. Both quote buffers lose validity. | [`holds`](../../examples/osm/dossiers/investigations/withdraw/results/clear.json) |

The `stop` model declares that it expects an invariant violation. Dossier reports the actual outcome even when the author anticipated it. The counterexample explains why stopping updates alone can leave the old quote readable. The second result covers one modeled call from those same conditions. It says nothing about downstream consumers that cached a price.

## The selected model

A check names a specification and one model in it. The source file can contain several models sharing definitions. The [oracle specification](../../examples/osm/dossiers/osm/spec/osm.spock#L339-L403) uses inheritance to isolate a change in the administrative action.

```spock
model stop {
    ..observed;
    next = Oracle::request_stop;
    assumptions = [can_compare];
    invariants = [Oracle::no_valid_quote];
    expect = invariant(Oracle::no_valid_quote);
}

model clear {
    ..stop;
    next = Oracle::request_clear;
    expect = ok;
}
```

Both inherit `init = Oracle::checkpoint` and `terminal = Oracle::finished`. The [assumption](../../examples/osm/dossiers/osm/spec/osm.spock#L331-L333) requires an authorized ward, a permitted reader, a valid current quote and a running oracle. A failed assumption leaves the result inconclusive. The [request actions](../../examples/osm/dossiers/osm/spec/osm.spock#L158-L166) permit one request from the initial state. Changing `next` in `clear` preserves the inherited invariant.

### Bound constants

The standing check names `model: "stop"`. Its [shared mapping](../../examples/osm/dossiers/osm/spec/checkpoint.json) includes `"CURRENT": "current"`. Follow that one value through the [recorded inputs](../../examples/osm/observations/checkpoint.json) and the [saved run](../../examples/osm/dossiers/osm/results/operations/stop/validity.json).

| Location | Value | Role |
| --- | --- | --- |
| `observed` model default | `CURRENT = 11` | Small sample for direct model execution |
| Snapshot `values.current` | `714999886` | Quote in units of 10⁻¹⁰ USD per SKY |
| Staged `dossier_snapshot` | `const CURRENT = 714999886;` | Constant override in a derived model inheriting `stop` |
| `result.report.trace[0].state.current` | `714999886` | Initial state actually reached by `Oracle::checkpoint` |
| `result.report.trace[1].state.current` | `714999886` | Value preserved after `Oracle::stop` |

The binding supplies a constant. The [initial action](../../examples/osm/dossiers/osm/spec/osm.spock#L38-L54) determines how it enters the state. [Another initializer](../../examples/osm/dossiers/osm/spec/osm.spock#L56-L77) overrides both prices. A `mapping` records which initializer was intended. The separate `startTrace` checks whether the selected model admits the supplied fields together at the start. Direct execution of the unmodified `stop` model with its defaults would test a different starting state.

## Reading a model with an agent

Use `models [address]` to find checks that share a specification and model. Select two checks with `compare <address> --with <address>`. Ask the agent to show the selected definitions, including inherited settings. In Explorer, the Spock model view summarizes the definitions available in the result. Use the specification to check the details.

| Inspect | What matters for the answer |
| --- | --- |
| Initial state and constants | Which values can vary? Which come from the checkpoint? Operational bindings override model defaults in a derived `dossier_snapshot` model. |
| `next` and action guards | Who chooses each move? Can an actor refuse, an upstream call fail or time pass without progress? |
| Assumptions and `terminal` | What must be true before the comparison applies? Where does the run stop? An omitted retry can change a recovery claim. |
| Invariants and step properties | Does the rule concern a state, or the change from one state to the next? A refused call preserving a balance requires comparing both states. |
| Temporal properties | Does one execution suffice, or must every admitted execution meet the requirement? The [update tutorial](../tutorials/investigation.md) tests both readings. |

A coverage goal, a named condition or a comparison group helps readers navigate the evidence. These records add no transitions or constraints. A path through the model shows one execution. A count of explored states cannot tell you whether a relevant actor or action was omitted.

## State and step properties

A state property takes a state and returns a Boolean. A step property takes the state before an action and the state after it. The [controls model](../../examples/osm/dossiers/osm/spec/osm.spock#L358-L366) uses both.

| Declaration | Example | What would refute it |
| --- | --- | --- |
| `invariants` | [`Oracle::reads_agree`](../../examples/osm/dossiers/osm/spec/osm.spock#L92-L101) relates read results to permission and stored validity. | A reachable state where an unauthorized reader obtains a quote |
| `step_properties` | [`Oracle::control_effects`](../../examples/osm/dossiers/osm/spec/osm.spock#L184-L198) compares the administrative call's effects with the preceding state. | A rejected call changing either buffer |

A guard such as `require self.ward` would exclude the unauthorized call entirely. The [modeled stop action](../../examples/osm/dossiers/osm/spec/osm.spock#L103-L119) instead admits the attempt and records `reverted` and `last` so the step property can inspect the refusal. Those two fields represent call outcomes. They have no corresponding storage slot.

## Temporal properties

The [repayment specification](../../tests/fixtures/allocator/repayment.spock#L71-L85) uses one state predicate, `Buffer::settled`, in three temporal formulas.

| Formula | Required behavior |
| --- | --- |
| `possibly(Buffer::settled)` | Some path reaches settlement. |
| `always(possibly(Buffer::settled))` | A path to settlement remains available from every reachable state. |
| `inevitably(Buffer::settled)` | Every admitted path reaches settlement. |

A path that permanently consumes the available funds can refute the second property. A repeatable refusal can refute the third while leaving the second true. The [executable example](../../tests/allocator.test.ts) checks both cases. See [Possibility, control and progress](../explanation/decisions.md) for the operational implications. An `intent` label on a Dossier check never selects the formula.

## Paths in a native report

Spock records different paths for different kinds of evidence. These paths are relative to `result.report`.

| Evidence | Location and interpretation |
| --- | --- |
| [Promotion witness](../../examples/osm/dossiers/osm/results/updates/seed/first_two.json) | `witnesses[0].trace` contains the initial state, a valid sample, a wait and another valid sample. The top-level `trace` is empty. |
| [Counterexample](../../examples/osm/dossiers/osm/results/operations/stop/validity.json) | `trace` contains the initial state and the action leading to the invariant violation. `outcome.name` identifies the failed invariant. |
| [Trace match](../../examples/osm/dossiers/osm/results/quotes/read/observed.json) | `trace` names the input file. `behavior` contains the reconstruction. A row's `line` connects it to a supplied observation. A null line marks an inferred step. |
| [Repeating path](../../tests/allocator.test.ts#L26-L42) | `back_to` names the state revisited and `back_step` identifies the closing action. In the progress case, declining returns to state 0 and permits another request. |

The oracle [trace input](../../examples/osm/observations/peek.jsonl) contains one state and no actions. Its report lists seven observed fields, four missing fields and no observed action. The reconstructed state still contains `now` and `zzz` because the model initializes them from bound constants. A reader can trace those numbers to the checkpoint, but the trace supplies no independent observation of either field.

## Arithmetic at the implementation boundary

A unit that fits in a source contract may exceed the range of a model input. Dossier accepts booleans and safe integers for direct bindings. Preserve larger raw values exactly in the evidence. Check the range of each intermediate product in the selected Spock mode before relying on a conversion. Explicit execution, symbolic reasoning and the contract can have different arithmetic.

For a fee calculation, compare the implementation on both sides of a rounding threshold and where a multiplication can overflow. A scaled integer can preserve ordering while losing a one-unit shortfall. A representation split into digits needs its own tests for carry, borrow, rounding and overflow. Record which operations the evidence covers and keep unsupported cases open.

## Choosing an execution

| Request | Spock mode | Evidence to ask for |
| --- | --- | --- |
| Explore a finite set of modeled choices | `check` | The property, search scope and any witness or counterexample. An abstract model can trigger induction. |
| Reconcile recorded events with the model | `trace` | Fields actually observed, steps reconstructed by Spock and the first mismatch, if any. Several histories can fit the same observations. |
| Establish an inductive property | `prove` | The obligations discharged with Z3 and any assumptions. Reachability needs separate evidence. |

**Explore** can read saved results without Spock. **Investigate** can run a temporary trial to challenge one premise. For a durable change, ask **Author** or **Investigate** to preview which results would be replaced, including shared references. A rerun leaves implementation, operational and reasoning assessments for **Review**. For an argument about arbitrary payment sizes, see [the separate Lean workflow](../how-to/prove.md).

Dossier 0.5.0 uses Spock 0.17.0. For language syntax, an agent can consult `spock skill` from that version. For the exact limits, acceptance rules and optional model details, see [execution and results](results.md). The [scope of a result](../explanation/evidence.md) explains what a completed search can establish about the protocol.
