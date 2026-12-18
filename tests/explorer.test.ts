import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { write } from "../src/files.ts";
import { search } from "../src/query.ts";
import { explore } from "../src/server.ts";
import { buildIndex, indexStatus } from "../src/store.ts";
import type { Navigation } from "../src/navigation.ts";
import type { Catalog } from "../src/types.ts";

test("Explorer serves the browser assets with a fresh style nonce for each page", async t => {
  const { server, url } = await explore(fileURLToPath(new URL("../examples/osm/", import.meta.url)), 0);
  t.after(() => server.close());
  async function pageNonce() {
    const response = await fetch(url);
    const html = await response.text();
    assert.match(html, /Dossier Explorer/);
    const nonce = html.match(/<meta name="csp-nonce" nonce="([^"]+)">/)?.[1];
    assert.ok(nonce);
    const policy = response.headers.get("Content-Security-Policy");
    assert.ok(policy?.includes(`style-src 'self' 'nonce-${nonce}'`));
    return nonce;
  }
  assert.notEqual(await pageNonce(), await pageNonce());
  for (const path of ["app.js", "style.css", "lookup.css", "check.css"]) {
    const response = await fetch(url + path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("Content-Type")!, path.endsWith(".css") ? /^text\/css/ : /^text\/javascript/);
    assert.ok((await response.text()).trim(), path);
  }
  for (const path of ["main.tsx", "build.mjs"]) assert.equal((await fetch(url + path)).status, 404);
});

test("Explorer refreshes the catalog and serves only referenced text without writing results", async t => {
  const dir = mkdtempSync(join(tmpdir(), "dossier-explorer-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const { server, url } = await explore(dir, 0);
  t.after(() => server.close());
  const get = (path: string) => fetch(url + path);
  const catalog = async (address?: string) =>
    (await get("api/catalog" + (address ? "?address=" + encodeURIComponent(address) : ""))).json() as Promise<Catalog>;
  const hits = async (params: string) => (await get("api/search?" + params)).json() as Promise<ReturnType<typeof search>>;
  assert.deepEqual(await catalog(), { dossiers: [], investigations: [] });
  assert.deepEqual(await hits("q="), []);
  cpSync(fileURLToPath(new URL("../examples/osm/", import.meta.url)), dir, { recursive: true });
  const contents = () => readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
    .map(f => [f.name, readFileSync(join(f.parentPath, f.name), "utf8")]);
  const before = contents();
  const source = await get("api/source?path=dossiers/osm/spock/osm.spock");
  assert.match(source.headers.get("Content-Type")!, /^text\/plain/);
  assert.match(await source.text(), /model clear/);
  for (const path of ["dossiers/osm/dossier.json", "api/source?path=dossiers/osm/dossier.json",
    "api/source?path=..%2Fpackage.json", "api/check"]) assert.equal((await get(path)).status, 404);
  assert.equal((await fetch(url + "api/catalog", { method: "POST" })).status, 405);
  assert.equal((await fetch(url + "api/search", { method: "POST" })).status, 405);
  for (const params of ["limit=0", "limit=text", "offset=-1", "kind=absent"]) {
    assert.equal((await get("api/search?" + params)).status, 400);
  }
  assert.equal((await catalog()).investigations[0].references[0].freshness, "current");
  const address = "osm/quotes/read/observed";
  assert.deepEqual((await catalog(address)).dossiers[0].modules[0].behaviors[0].checks.map(c => c.address), [address]);
  const checks = await hits("kind=check");
  assert.ok(checks.length > 2);
  assert.deepEqual(await hits("kind=check&limit=2&offset=1"), checks.slice(1, 3));
  assert.deepEqual(await hits("q=permission&kind=behavior"), search(dir, "permission", { kind: "behavior" }));
  assert.equal((await hits("q=matches&kind=check")).find(hit => hit.address === address)?.status, "matches");
  assert.deepEqual(await hits("q=expectation_matched"), [], "Exclude state fields found only in native reports");
  assert.deepEqual(contents(), before);
  writeFileSync(join(dir, "observations/checkpoint.json"), "{}");
  assert.equal((await catalog()).investigations[0].references[0].freshness, "stale");
  assert.equal((await hits("q=stale&kind=check")).find(hit => hit.address === address)?.status, "stale");
  assert.ok(!(await hits("q=matches&kind=check")).some(hit => hit.address === address));
  const entry = join(dir, "dossiers/guidance/foundations/authority-scope/entry.json");
  const guidance = JSON.parse(readFileSync(entry, "utf8"));
  guidance.references.push("Manual");
  writeFileSync(entry, JSON.stringify(guidance));
  assert.equal((await hits("q=needs+review+manual&kind=guidance"))[0]?.status, "review");
});

test("Explorer locates distributed records by folder and keeps their logical addresses", async t => {
  const dir = mkdtempSync(join(tmpdir(), "dossier-folders-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const folder = "modules/prices/dossiers/live";
  const manifest = folder + "/feed/dossier.json";
  const source = "modules/prices/feed.txt";
  write(dir, "dossiers/workspace.json", JSON.stringify({ version: 1, collections: ["modules/*/dossiers"] }));
  const description = "The feed returns the last published price.";
  write(dir, source, description);
  const implications = ["Readers can receive an older price between publications."];
  const feed = {
    kind: "codebase", title: "Feed", summary: "The feed publishes prices.", revision: "one",
    modules: [{ id: "quotes", title: "Quotes", behaviors: [{
      id: "read", title: "Readers receive the latest quote", description, implications, sources: [source], checks: [],
    }] }],
  };
  write(dir, manifest, JSON.stringify(feed));
  const objective = "Determine when the feed publishes a new price.";
  const question = "How long do we wait for a refresh?";
  write(dir, folder + "/update/investigation.json", JSON.stringify({
    title: "Price updates", objective, question, checks: [],
  }));
  const { path } = buildIndex(dir);
  const before = readFileSync(join(dir, path));
  assert.equal(indexStatus(dir).status, "current");
  const { server, url } = await explore(dir, 0);
  t.after(() => server.close());
  const view = async (params = "?navigation=1") =>
    (await fetch(url + "api/catalog" + params)).json() as Promise<Catalog & {navigation: Navigation}>;
  assert.equal((await view()).navigation.mode, "folders");
  write(dir, "dossiers/navigation.json", JSON.stringify({version:1,groups:[{title:"Valuation",dossiers:["feed"]}]}));
  const first = await view();
  assert.deepEqual(first.navigation.groups[0], {title:"Valuation",dossiers:["feed"],groups:[]});
  writeFileSync(join(dir, "dossiers/navigation.json"), JSON.stringify({version:1,dossiers:["feed"]}));
  const revised = await view();
  assert.deepEqual(revised.navigation.dossiers, ["feed"]);
  assert.deepEqual(revised.dossiers, first.dossiers);
  assert.equal((await view("")).navigation, undefined);
  assert.equal((await view("?navigation=1&address=feed")).navigation, undefined);
  const hits = await (await fetch(url + "api/search?q=live")).json() as ReturnType<typeof search>;
  assert.equal(hits.find(hit => hit.address === "feed/quotes/read")?.manifest, manifest);
  const update = hits.find(hit => hit.address === "investigations/update");
  assert.equal(update?.manifest, folder + "/update/investigation.json");
  assert.equal(update?.summary, objective);
  assert.deepEqual(await (await fetch(url + "api/search?q=refresh")).json(), [], "Original wording stays out of search");
  const details = await (await fetch(url + "api/catalog?address=investigations/update")).json() as Catalog;
  assert.equal(details.investigations[0].objective, objective);
  assert.equal(details.investigations[0].question, question);
  const selected = await (await fetch(url + "api/catalog?address=feed")).json() as Catalog;
  assert.equal(selected.dossiers[0].manifest, manifest);
  assert.deepEqual(selected.dossiers[0].modules[0].behaviors[0].implications, implications);
  assert.equal(selected.investigations.length, 0);
  assert.equal(await (await fetch(url + "api/source?path=" + source)).text(), description);
  feed.modules[0].behaviors[0].sources = [];
  writeFileSync(join(dir, manifest), JSON.stringify(feed));
  assert.equal((await fetch(url + "api/source?path=" + source)).status, 404);
  assert.equal(indexStatus(dir).status, "stale");
  assert.deepEqual(readFileSync(join(dir, path)), before);
});
