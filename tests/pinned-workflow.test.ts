import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { related, search } from "../src/query.ts";
import { explore } from "../src/server.ts";
import { buildIndex, indexStatus } from "../src/store.ts";
import type { Dossier, Investigation } from "../src/types.ts";

const cli = fileURLToPath(new URL("../bin/dossier", import.meta.url));
const example = fileURLToPath(new URL("../examples/osm/", import.meta.url));
const repository = "https://github.com/sky-ecosystem/osm";
const ref = "@oracle/src/osm.sol";
const study = "investigations/withdraw";
const behavior = "osm/operations/stop";
const baseline = behavior + "/validity";
const alternative = study + "/clear";

function run(root: string, status: number, ...args: string[]) {
  const child = spawnSync(process.execPath, [cli, "--root", root, "--json", ...args], { encoding: "utf8" });
  assert.equal(child.status, status, args.join(" ") + "\n" + child.stderr + child.stdout.slice(0, 700));
  return JSON.parse(child.stdout);
}

function pinnedProject(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "dossier-pinned-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, "project");
  cpSync(example, root, { recursive: true, filter: path => !path.endsWith(".scratch") });
  const manifest = join(root, "dossiers/osm/dossier.json");
  const dossier: Dossier = JSON.parse(readFileSync(manifest, "utf8"));
  const stop = dossier.modules.find(m => m.id === "operations")!.behaviors.find(b => b.id === "stop")!;
  stop.sources = stop.sources!.map(source => "@oracle/" + source);
  writeFileSync(manifest, JSON.stringify(dossier));

  const digest = (file: string) => createHash("sha256").update(readFileSync(join(example, file))).digest("hex");
  const sha256 = digest("src/osm.sol");
  const commit = dossier.revision;
  const files = { "src/osm.sol": sha256, "src/LICENSE": digest("src/LICENSE"), "dossiers/osm/evm/value.sol": digest("dossiers/osm/evm/value.sol") };
  const oracle = { repository, commit, files };
  writeFileSync(join(root, "dossiers/sources.json"), JSON.stringify({ version: 1, sources: { oracle, unused: oracle } }));
  const rows = run(root, 0, "sources", "oracle", "--from", example);
  assert.equal(rows.length, 3);
  const cached = rows.find((row: {ref: string}) => row.ref === ref);
  assert.equal(cached.status, "available");
  return { root, commit, sha256, cache: cached.location as string, out: join(dir, "frozen") };
}

test("a pinned implementation supports a portable decision while local cache loss reopens only its implementation review", t => {
  const { root, commit, sha256, cache, out } = pinnedProject(t);
  const before = run(root, 2, "verify", study).checks;
  assert.deepEqual(before.map((c: {address: string}) => c.address), [baseline, alternative]);
  for (const check of before) {
    assert.equal(check.freshness, "current");
    assert.equal(check.applicability.implementation.status, "review");
    assert.equal(check.applicability.operation.status, "linked");
    const updated = run(root, 0, "assess", check.address, "--layer", "implementation", "--basis",
      "The pinned OSM preserves both quotes on stop and clears both on void.");
    assert.equal(updated.applicability.status, "linked");
    assert.deepEqual(updated.applicability.operation, check.applicability.operation);
  }

  const path = join(root, "dossiers", study, "investigation.json");
  const inquiry: Investigation = JSON.parse(readFileSync(path, "utf8"));
  const comparison = run(root, 2, "investigate", "withdraw").comparison;
  assert.ok(comparison);
  assert.notEqual(comparison, inquiry.conclusion!.comparison);
  inquiry.conclusion!.comparison = comparison;
  writeFileSync(path, JSON.stringify(inquiry));
  run(root, 1, "verify", study);
  run(root, 0, "freeze", "withdraw", "--out", out);
  const checkout = "archived-sources/oracle";
  const license = readFileSync(join(example, "src/LICENSE"));
  assert.deepEqual(readFileSync(join(out, checkout, "src/LICENSE")), license);
  assert.deepEqual(JSON.parse(readFileSync(join(out, "dossiers/sources.json"), "utf8")), {
    version: 1, sources: { oracle: { repository, commit, checkout, files: { "src/osm.sol": sha256, "src/LICENSE": createHash("sha256").update(license).digest("hex") } } },
  });
  assert.deepEqual(readFileSync(join(out, checkout, "src/osm.sol")), readFileSync(join(root, cache)));
  assert.ok(!existsSync(join(out, checkout, "dossiers/osm/evm/value.sol")));
  assert.ok(!existsSync(join(out, "dossiers/.scratch")));

  buildIndex(root);
  const source = "file:" + ref;
  assert.deepEqual(related(root, source), [alternative, behavior, behavior + "/controls", baseline]
    .map(from => ({ from, relation: "source", to: source })));
  const decision = () => search(root, "", { kind: "investigation" }).find(r => r.address === study)!.status;
  assert.equal(indexStatus(root).status, "current");
  assert.equal(decision(), "retained");
  rmSync(join(root, cache));
  assert.equal(indexStatus(root).status, "stale");
  assert.equal(decision(), "withdrawn");
  const hit = search(root, "review", { kind: "check" }).find(r => r.address === baseline)!;
  assert.equal(hit.implementation, "review");
  assert.equal(hit.operation, "linked");
  const missing = run(root, 2, "verify", study);
  assert.deepEqual(missing.withdrawnFindings, ["withdraw"]);
  assert.equal(missing.checks.length, 2);
  for (const [i, check] of missing.checks.entries()) {
    assert.equal(check.freshness, "current");
    assert.equal(check.result.digest, before[i].result.digest);
    assert.equal(check.applicability.implementation.status, "review");
    assert.equal(check.applicability.operation.status, "linked");
  }
  const rerun = run(root, 2, "investigate", "withdraw");
  assert.equal(rerun.conclusionStale, true);
  assert.equal(rerun.conclusion, undefined);
  assert.equal(rerun.references[0].result.status, "violated");
  assert.equal(rerun.checks[0].result.status, "holds");
  for (const [i, check] of [rerun.references[0], rerun.checks[0]].entries()) {
    assert.notEqual(check.result.checkedAt, missing.checks[i].result.checkedAt);
    assert.equal(check.result.digest, before[i].result.digest);
    assert.equal(check.applicability.implementation.status, "review");
    assert.equal(check.applicability.operation.status, "linked");
  }
  const frozen = run(out, 1, "investigate", "withdraw");
  assert.equal(frozen.conclusion, inquiry.conclusion!.text);
  assert.equal(frozen.comparison, comparison);

  buildIndex(root);
  assert.equal(indexStatus(root).status, "current");
  assert.equal(decision(), "withdrawn");
  run(root, 0, "sources", "oracle", "--from", example);
  assert.equal(indexStatus(root).status, "stale");
  assert.equal(decision(), "retained");
});

test("Explorer serves the cited pin as plain text with provenance and denies uncited files and raw cache paths", async t => {
  const { root, commit, sha256, cache } = pinnedProject(t);
  const { server, url } = await explore(root, 0);
  t.after(() => server.close());
  const get = (path: string) => fetch(url + "api/source?path=" + encodeURIComponent(path));
  const response = await get(ref);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Content-Type")!, /^text\/plain/);
  assert.equal(response.headers.get("X-Dossier-Repository"), encodeURIComponent(repository));
  assert.equal(response.headers.get("X-Dossier-Commit"), commit);
  assert.equal(response.headers.get("X-Dossier-SHA256"), sha256);
  assert.equal(await response.text(), readFileSync(join(example, "src/osm.sol"), "utf8"));
  for (const file of [cache, "@oracle/dossiers/osm/evm/value.sol", "@unused/src/osm.sol", "@oracle/src/LICENSE"]) {
    assert.equal((await get(file)).status, 404, file);
  }
  rmSync(join(root, cache));
  assert.equal((await get(ref)).status, 400);
});
