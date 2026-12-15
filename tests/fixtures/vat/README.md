# Vat accounting and settlement

This fixture asks two separate questions. Run both from the repository root with `node --test tests/accounting.test.ts`. The tests work on a temporary copy of the settlement dossier.

## Does the historical ledger balance?

Yes. At [Ethereum block 26,039,660](https://etherscan.io/block/26039660), `debt − vice − Σ(Art × rate)` was **zero rad** over the recorded keys. Run `node tests/fixtures/vat/reconcile.ts` to repeat the calculation offline.

The [checkpoint](checkpoint.json) preserves unsigned getter values as decimal strings. Each `ilks` row holds the key, normalized debt `Art` in wad (10¹⁸) and stored `rate` in ray (10²⁷). Their product is already in rad (10⁴⁵), the unit of `debt` and `vice`. [The calculation](reconcile.ts) retains full integer precision. Truncating each product to whole wad would discard 5,383,905,803,066,127,424,778,692,459 rad in total.

To reconstruct the inputs from Ethereum archive data, check the recorded block hash and [Vat address](https://etherscan.io/address/0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b).

1. From block 8,928,152 through 26,039,660 inclusive, select the Vat's [anonymous logs](https://github.com/sky-ecosystem/dss/blob/29ad8577ac9cb2c358ab36169d5930b13da79ac6/src/vat.sol#L61-L88) with the `init(bytes32)` selector `0x3b663195` right-padded to 32 bytes in topic zero. Topic one supplies each initialized key. The retained history yielded 78 distinct keys.
2. At the checkpoint call `debt()` and `vice()`. For each initialized key, take the first two unsigned words from [`ilks(bytes32)`](https://github.com/sky-ecosystem/dss/blob/29ad8577ac9cb2c358ab36169d5930b13da79ac6/src/vat.sol#L37-L58). Restore each ASCII key by right-padding it to 32 bytes with zeros.
3. The recorded writer history also identified four keys touched by `fold` without initialization. Repeat the getter for `PAX-A`, `USDP-A`, `RWA-001` and the all-zero key (empty string). Each had zero Art and rate.

The independent key inventory detects a missing getter even when its contribution is zero. The calculation assumes complete historical indexing and accurate archive responses. It cannot prove mapping completeness, individual vault balances or an identity at any other block.

## Does fee accrual clear the Vow's debt?

The [system dossier](dossiers/settlement/dossier.json) tests a small design model independently of the historical calculation. It preserves the following call boundaries from the pinned source.

- [Jug.drip](https://github.com/sky-ecosystem/dss/blob/29ad8577ac9cb2c358ab36169d5930b13da79ac6/src/jug.sol#L118-L124) calls [Vat.fold](https://github.com/sky-ecosystem/dss/blob/29ad8577ac9cb2c358ab36169d5930b13da79ac6/src/vat.sol#L260-L267) in the same transaction. The Vow gains credit while its obligation remains.
- [Vow.flog and Vow.heal](https://github.com/sky-ecosystem/dss/blob/29ad8577ac9cb2c358ab36169d5930b13da79ac6/src/vow.sol#L117-L128) release a mature batch and request settlement in separate calls. [Vat.heal](https://github.com/sky-ecosystem/dss/blob/29ad8577ac9cb2c358ab36169d5930b13da79ac6/src/vat.sol#L245-L251) reduces both account balances and both debt totals.

[Spock](dossiers/settlement/fees.spock) explores six states. Accrual and release can happen in either order. After both, the caller can settle in one or two calls. The `automatic` model deliberately asks a false question. Its counterexample stops immediately after accrual, with two units each of credit and outstanding debt. The `option` model supplies a path to settlement. That path establishes possibility under the stated assumptions. The model omits real balances, fee rounding, changing permissions and the choice to wait indefinitely.

One test drops the Vow queue check in a temporary model. The Vat equation still balances after settlement, yet the queued amount exceeds the remaining obligation. Only the combined invariant catches this discrepancy.
