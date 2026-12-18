# Oracle execution tests

Stopping updates and clearing both slots leave different answers for the next reader. Run `sh run.sh` from this directory with Forge and a cached Solidity 0.5.12 compiler. To select a compiler explicitly, use `SOLC=/absolute/path/to/solc-0.5.12 sh run.sh`. Add `-vvvv` to inspect the calls and return values. The runner works offline and removes its temporary project on exit.

[The tests](OSM.t.sol) deploy the [unmodified OSM](../../../src/osm.sol) to a local EVM. [The interface](value.sol) declares the upstream call. The test contract supplies two valid prices at 3,600 and 7,200 seconds, reproducing the raw quote values from the PIP_SKY checkpoint. The clock, source, ward and reader are local. No historical transaction or deployed bytecode equivalence is asserted.

| Scenario | What the tests check |
| --- | --- |
| Stop with two valid quotes | A permitted reader sees both original values and flags, even a day into the local clock. An eligible update reverts until restart. |
| Clear and restart | Both values become zero and both flags become false. `read()` reverts. Two valid updates are needed to restore a current quote. |
| Eligibility and source validity | An early `poke()` reverts. An invalid source result at the boundary leaves both quotes and the clock unchanged. Another caller can retry immediately. |
| Late update | A successful update at second 14,399 sets `zzz` to 10,800. The next update can succeed at 14,400. |
| Caller permissions | The ward needs read permission too. The reader cannot stop updates. Revoking and restoring reader permission changes access while the stored quotes survive. |

For a sensitivity check, use a disposable copy of the oracle workspace. Add the `stoppable` modifier to `peek()` after `toll` in the copy. From the copy’s `dossiers/osm/evm/` directory, running `sh run.sh --match-test testStopKeepsBothQuotesUntilAnUpdateAfterStart` there should fail with `OSM/is-stopped`.
