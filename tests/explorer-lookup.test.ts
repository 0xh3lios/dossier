import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import * as Effect from "effect/Effect";
import { loadCatalog, loadSource, participantMatches, searchPage, sourceUrl } from "../explorer/api.ts";
import { readCatalog } from "../src/query.ts";

test("a participant matches exact names and includes each investigation using the participant's checks once", () => {
  const catalog = readCatalog(fileURLToPath(new URL("../examples/osm", import.meta.url)));
  const study = catalog.investigations[0];
  study.references.push(catalog.dossiers[0].modules[0].behaviors[0].checks[0]);
  const { rows } = participantMatches(catalog, "Reader");
  assert.deepEqual(rows.filter(row => row.kind === "investigation").map(row => row.address), ["investigations/withdraw"]);
  assert.equal(rows.find(row => row.address === "osm/quotes/permissions")?.manifest, "dossiers/osm/dossier.json");
  assert.ok(!rows.some(row => row.address === "osm/updates/clock"));
  assert.deepEqual(participantMatches(catalog, "reader").rows, []);
});

test("the extra search hit signals another page and remains available at the next offset", async t => {
  const hits = Array.from({ length: 31 }, (_, i) => ({ address: "oracle/" + i }));
  const urls: URL[] = [];
  t.mock.method(globalThis, "fetch", async (path: string) => {
    const url = new URL(path, "http://127.0.0.1");
    urls.push(url);
    return Response.json(hits.slice(Number(url.searchParams.get("offset"))));
  });
  const first = await Effect.runPromise(searchPage("q & a", "behavior", 0));
  assert.equal(first.more, true);
  assert.equal(first.rows.length, 30);
  assert.deepEqual(Object.fromEntries(urls[0].searchParams), { q: "q & a", kind: "behavior", offset: "0", limit: "31" });
  const second = await Effect.runPromise(searchPage("q & a", "behavior", first.rows.length));
  assert.equal(second.more, false);
  assert.deepEqual(first.rows.concat(second.rows), hits);
});

test("source requests omit the line suffix and never highlight part of a missing range", async t => {
  const cited = "@feed/src/price+feed.sol#L2-L3";
  assert.equal(sourceUrl(cited), "/api/source?path=%40feed%2Fsrc%2Fprice%2Bfeed.sol");
  t.mock.method(globalThis, "fetch", async () => new Response("start\r\nmiddle\r\nend\r\n"));
  const complete = await Effect.runPromise(loadSource(cited));
  assert.deepEqual(complete.rows, ["start", "middle", "end"]);
  assert.deepEqual(complete.highlight, { first: 2, last: 3 });
  assert.equal(complete.pin, undefined);
  const short = await Effect.runPromise(loadSource("src/feed.sol#L2-L4"));
  assert.equal(short.missing, true);
  assert.equal(short.highlight, undefined);
});

test("interrupting a pending catalog request aborts fetch", async t => {
  const started = new Promise<AbortSignal>(resolve => {
    t.mock.method(globalThis, "fetch", (_url: string, { signal }: { signal: AbortSignal }) => {
      resolve(signal);
      return new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
    });
  });
  const cancel = Effect.runCallback(loadCatalog);
  const signal = await started;
  assert.equal(signal.aborted, false);
  cancel();
  if (!signal.aborted) await new Promise(resolve => signal.addEventListener("abort", resolve, { once: true }));
  assert.equal(signal.aborted, true);
});

test("an unavailable source reports the server's reason instead of treating it as file contents", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response("Missing pinned source @feed/src.sol", { status: 400 }));
  await assert.rejects(Effect.runPromise(loadSource("@feed/src.sol")), /Missing pinned source @feed\/src.sol/);
});
