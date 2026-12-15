import assert from "node:assert/strict";
import reads from "./reads.json" with { type: "json" };

const { chainId, block, osm, source, reader, ward, calls, storage } = reads;
assert.equal(chainId, "0x1");
assert.equal(osm, "0x511485bbd96e7e3a056a8d1b84c5071071c52d6f");
assert.match(block.hash, /^0x[0-9a-f]{64}$/);
assert.ok(process.argv.length === 2 || (process.argv.length === 3 && process.argv[2] === "--trace"),
  "Usage: node decode.mjs [--trace]");

function integer(value) {
  const n = Number(value);
  assert.ok(Number.isSafeInteger(n) && n >= 0, "Expected a safe unsigned integer");
  return n;
}
function flag(value) {
  assert.ok(value === 0n || value === 1n, "Expected a binary flag");
  return value === 1n;
}
function price(raw) {
  assert.equal(raw % 100_000_000n, 0n, "Price cannot be represented exactly at 10^-10 USD");
  return integer(raw / 100_000_000n);
}
function call(name, data, to = osm, from) {
  const input = calls[name];
  assert.equal(input.to, to);
  assert.equal(input.from, from);
  assert.equal(input.data, data);
  assert.match(input.result, /^0x[0-9a-f]{64}$/);
  return BigInt(input.result);
}
function quote(name, selector) {
  const input = calls[name];
  assert.equal(input.to, osm);
  assert.equal(input.from, reader);
  assert.equal(input.data, selector);
  assert.match(input.result, /^0x[0-9a-f]{128}$/);
  return [BigInt(input.result.slice(0, 66)), flag(BigInt("0x" + input.result.slice(66)))];
}
function slot(n) {
  const hex = storage["0x" + n];
  assert.match(hex, /^0x[0-9a-f]{64}$/);
  return BigInt(hex);
}

assert.equal(call("wat", "0x4ca29923", source), BigInt("0x" + Buffer.from("SKY/USD").toString("hex").padEnd(64, "0")));
assert.equal(call("decimals", "0x313ce567", source), 18n);
const access = {
  reader: flag(call("bud", "0x4fce7a2a" + reader.slice(2).padStart(64, "0"))),
  ward: flag(call("wards", "0xbf353dbb" + ward.slice(2).padStart(64, "0"))),
};

// Solidity packs each Feed with uint128 val in the low half and uint128 has above.
const cur = slot(3), nxt = slot(4);
const packed = {
  current: price(BigInt.asUintN(128, cur)),
  next: price(BigInt.asUintN(128, nxt)),
  currentValid: flag(cur >> 128n),
  nextValid: flag(nxt >> 128n),
  stopped: flag(slot(1)),
  ...access,
};
const config = slot(2);
const hop = integer(BigInt.asUintN(16, config >> 160n));
const zzz = integer(BigInt.asUintN(64, config >> 176n));
const now = integer(block.timestamp);
assert.equal(BigInt.asUintN(160, config), BigInt(source));
assert.equal(call("src", "0x2e7dc6af"), BigInt(source));
assert.equal(integer(call("hop", "0xb0b8579b")), hop);
assert.equal(integer(call("zzz", "0xa4dff0a2")), zzz);
assert.equal(flag(call("pass", "0xa7a1ed72")), now >= zzz + hop);

// Decode what the permitted reader saw separately from the storage layout.
const [current, currentValid] = quote("peek", "0x59e02dd7");
const [next, nextValid] = quote("peep", "0x0e5a6c70");
const state = {
  current: price(current), next: price(next), currentValid, nextValid,
  stopped: flag(call("stopped", "0x75f12b21")), ...access,
};
assert.ok(access.reader && currentValid, "This record contains a successful read()");
assert.equal(call("read", "0x57de26a4", osm, reader), current);
assert.deepEqual(state, packed, "The getter observations disagree with storage");

const checkpoint = {
  kind: "recorded",
  deployment: "pip-sky",
  block: { network: "ethereum", number: integer(block.number), hash: block.hash, address: osm },
  asOf: new Date(now * 1000).toISOString(),
  source: "Ethereum block " + integer(block.number) + " (" + block.hash + "), PIP_SKY " + osm +
    ". Slots 1–4 and historical calls. Reader " + reader + ", ward " + ward + ". Prices in 10^-10 USD per SKY.",
  values: { ...packed, hop, zzz, now },
};
console.log(process.argv[2] === "--trace" ? JSON.stringify({ state }) : JSON.stringify(checkpoint, null, 2));
