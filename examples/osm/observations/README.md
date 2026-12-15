# PIP_SKY at Ethereum block 26,038,516

At 2026-09-23 06:53:11 UTC the [OSM](https://etherscan.io/address/0x511485bbd96e7e3a056a8d1b84c5071071c52d6f) was running. Both buffers held valid quotes. The next update would first pass the time check at 07:00:00 UTC, 409 seconds later, assuming unchanged timing settings.

| Buffer | Getter | Raw quote | USD per SKY | Model integer |
| --- | --- | ---: | ---: | ---: |
| Current | `peek()` | 71499988600000000 | 0.0714999886 | 714999886 |
| Staged | `peep()` | 72080000000000000 | 0.0720800000 | 720800000 |

The source's `wat()` and `decimals()` identify SKY/USD with 18 decimal places. The decoder divides by 100,000,000 using integer arithmetic and rejects any remainder. One model unit is 10⁻¹⁰ USD per SKY. This scaling preserves both recorded values exactly. Other checkpoints may need different units.

## Reproduce the two views

From this folder, compare the generated files offline. If a frozen investigation omits the trace, run `node decode.mjs --trace` to inspect it.

```sh
node decode.mjs | diff - checkpoint.json
node decode.mjs --trace | diff - peek.jsonl
```

[The raw reads](reads.json) retain the block identifier, call inputs and hex responses. The [decoder](decode.mjs) derives [the starting state](checkpoint.json) from OSM storage slots 1–4 using the [Solidity layout](../src/osm.sol#L62-L88). It derives one partial observation in `peek.jsonl` from `peek()`, `peep()` and `stopped()`. The decoder checks both against each other, including the agreement of `read()` with the current value. Both views use the same `bud(reader)` and `wards(ward)` calls. These flags apply only to the two recorded addresses.

To repeat the reads with an Ethereum archive node, check chain ID 1 and compare the hash and timestamp returned by `eth_getBlockByNumber` for [block 0x18d50f4](https://etherscan.io/block/26038516) with `block` in the raw file. For each entry in `calls`, send `eth_call` with its `to`, `data` and any supplied `from` at that block. Compare the response to `result`. For each key in `storage`, repeat `eth_getStorageAt` with `osm`, that slot and the same block.

## Limits

The recorded deployment comparison matched 4,684 executable bytes of the pinned OSM build after excluding 52 bytes of Solidity metadata on each side. The metadata differed. Original build provenance remains unresolved. To compare the recorded executable with `eth_getCode` at this block, hash the first 4,684 decoded bytes of the 4,736-byte runtime with SHA-256. The recorded digest is `d406adc58937be08d3dfa155474263f4df9bed3fcc720da0dca5ccd196d21092`.

The historical calls show a starting state and what a permitted reader could obtain. They do not establish a transaction by that reader or ward, a later stop or clear, downstream consumption, or the current state of the deployment.
