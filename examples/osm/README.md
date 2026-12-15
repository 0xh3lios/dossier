# Oracle Security Module

This directory is the project root for a small, offline example. The [local tests](test/README.md) compile the [contract](src/osm.sol) directly from the project’s source directory. The [original license](src/LICENSE) accompanies the contract. The [historical observations](observations/README.md) describe PIP_SKY at Ethereum block 26,038,516.

The [dossier](dossiers/osm/dossier.json) cites the project's source ranges, test files and observations by paths relative to this directory. It owns the [Spock model](dossiers/osm/spec/osm.spock), behavior descriptions, model results and correspondence assessments. The [shared guidance](dossiers/guidance/foundations/authority-scope/entry.json) distinguishes ward authority from permission to read. The [investigation](dossiers/investigations/withdraw/investigation.json) compares two hypothetical actions from the recorded starting state.

Four checks use the [same mapping](dossiers/osm/spec/checkpoint.json) to bind observations to Spock constants. The getter trace tests whether the model can reproduce the recorded fields. The three checks of hypothetical actions also replay that observation against their own initializer. A matching start leaves the subsequent actions hypothetical. [Reusing a model](../../docs/explanation/reuse.md) shows how a different initializer can discard the supplied prices.

## Quote validity after a pause

Run these commands from the plugin root.

```sh
bin/dossier catalog osm/operations/stop --root examples/osm
bin/dossier related file:src/osm.sol --root examples/osm
bin/dossier compare osm/operations/stop/validity --with investigations/withdraw/clear --root examples/osm
bin/dossier verify investigations/withdraw --root examples/osm
```

The final command exits 1. Spock found a counterexample to the proposition that stopping updates invalidates the current quote for a permitted reader. The same reader would see a false validity flag after clearing. The historical reads establish the starting state only.

In a project of your own, use the existing source, tests and observations at their own paths. A [workspace](dossiers/workspace.json) can keep its dossiers in the central collection or group them alongside the code they describe.
