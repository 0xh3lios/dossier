# Oracle Security Module

A price can remain valid after an oracle stops accepting updates. A consumer that expects the price to disappear needs to know which call the operator made.

The [Oracle Security Module](src/osm.sol) holds a current quote and stages the next one. An authorized operator, called a *ward*, can stop updates with `stop()` or clear both slots with `void()`. Stopping alone leaves both quotes as they were. Reading those slots requires [separate permission](dossiers/guidance/foundations/authority-scope/entry.json).

| What to establish | Where to start |
| --- | --- |
| What happens to each quote | [Read the behavior and its propositions](../../docs/how-to/explore.md#inspect-the-oracle-comparison). |
| What this build enforces | Compare the [local tests](dossiers/osm/evm/README.md) with the [three verification rules](../../docs/how-to/verification.md#read-the-retained-rule). |
| Which values held together | Inspect the [historical readings](observations/README.md) of PIP_SKY at Ethereum block 26,038,516. |
| What each intervention could change | Follow the [comparison](dossiers/investigations/withdraw/investigation.json) from that shared start. Neither intervention was observed. |

The [dossier](dossiers/osm/dossier.json) cites the contract and its [original license](src/LICENSE) is kept beside it. The dossier owns its verification inputs, [model](dossiers/osm/spock/osm.spock), concrete tests and assessments.

Four checks use the [same mapping](dossiers/osm/starts/checkpoint.json) to supply recorded values to the model. One tests whether the getter trace fits. The other three replay those fields against their own starting states before exploring hypothetical actions. [Reusing a model](../../docs/explanation/reuse.md) shows why supplying a value alone cannot establish the model used it.

## Quote validity after a pause

Run these commands from the plugin root.

```sh
bin/dossier catalog osm/operations/stop --root examples/osm
bin/dossier related file:src/osm.sol --root examples/osm
bin/dossier compare osm/operations/stop/validity --with investigations/withdraw/clear --root examples/osm
bin/dossier verify investigations/withdraw --root examples/osm
```

The final command exits 1. Spock found a counterexample to the proposition that stopping updates invalidates the current quote for a permitted reader. The same reader would see a false validity flag after clearing. The historical reads establish the starting state only.

## Local verification

The [verification project](dossiers/osm/certora/runs.json) was written for this dossier against [the selected OSM](src/osm.sol). It supplies a minimal [feed interface](dossiers/osm/certora/value.sol) to compile the contract. The three rules make no call to the feed. [View the saved output](dossiers/osm/results/certora/pause/output.json) or [reproduce it locally](../../docs/how-to/verification.md#stage-and-run-locally).

The retained run used Certora CLI 8.22.0, JDK 21, `solc-0.5.12`, Z3 5.5.0, cvc5 1.5.0, Yices 2.8.0 and `tac_optimizer` from the matching Prover revision. The [8.22.0 JAR](https://github.com/Certora/CertoraProver/releases/tag/8.22.0) reported build `86fda496a8.dirty`. Its SHA-256 was `8eaaaf21017e9a58697d55d7a4c3a470736771a85325a21988d568ff67e9091c`.

The Prover warns that reverted calls leave return values undefined. The rules save each revert flag and guard returned data by success. Separate negative controls invalidated the assertions on the current quote after `stop()` and `void()`. In both cases the modified rule failed. The [walkthrough](../../docs/how-to/verification.md#challenge-the-result) gives the exact changes.

For your own [workspace](dossiers/workspace.json), keep direct references to the selected implementation, deployment and measured observations. Write fresh verification inputs under the owning dossier.
