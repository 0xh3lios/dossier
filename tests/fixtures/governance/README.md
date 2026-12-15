# Where does a governance instruction finish?

This design case composes three pinned Sky contracts. It assumes one spell calls the source relay through the Pause proxy and propagates any error.

- [DSPause and its proxy](https://github.com/sky-ecosystem/ds-pause/blob/f43edc1c0305b3210cdd7ad524f9639a70da371c/src/pause.sol#L79-L121) check the plotted plan, code hash and ETA. A failed delegated call reverts the transaction.
- [L1GovernanceRelay](https://github.com/sky-ecosystem/lz-governance-relay/blob/ff964bb030fd84f6f0d9718aa585fc90fdc9989e/src/L1GovernanceRelay.sol#L46-L132) checks the caller's ward status, encodes the remote call and invokes the sender.
- [L2GovernanceRelay](https://github.com/sky-ecosystem/lz-governance-relay/blob/ff964bb030fd84f6f0d9718aa585fc90fdc9989e/src/L2GovernanceRelay.sol#L38-L81) checks the receiver, source endpoint and source relay. Its delegated call can revert.

The model starts after plotting. The source clock crosses the ETA once. An independent destination observation ends the search after dispatch, possibly before any delivery attempt. Waiting and a reverted attempt both leave successful execution outstanding. Revocation after dispatch can still be followed by success under the assumed route.

The model omits plan cancellation, reauthorization, transport mechanics, retries and finality. Success means the target call returned successfully. Establishing the intended effect requires destination state evidence. No actual configuration, timing or transaction is asserted.

Run `node --test tests/governance.test.ts` from the repository root.
