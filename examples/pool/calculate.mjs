// Keep all raw units until the reservation has been subtracted.
import { readFileSync } from "node:fs";

const raw = JSON.parse(readFileSync(new URL("observation.json", import.meta.url), "utf8"));
function units(value) {
  if (typeof value !== "string" || !/^(0|[1-9][0-9]*)$/.test(value)) throw new Error("Expected a natural number in decimal");
  return BigInt(value);
}
function bind(value) {
  if (value < 0n || value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Outside direct binding range");
  return Number(value);
}

const locked = units(raw.grossLocked) - units(raw.reserved);
console.log(JSON.stringify({
  kind: "illustrative",
  asOf: "Pool revision 1, before the first call",
  source: "observation.json in raw units. Subtract the fixed reservation before binding locked funds.",
  values: { locked: bind(locked), free: bind(units(raw.free)), due: bind(units(raw.due)) },
}, null, 2));
