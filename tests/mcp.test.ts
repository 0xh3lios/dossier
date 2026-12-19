import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";

test("MCP follows evidence offline and withdraws a finding in the same read-only session", {timeout:30_000}, async t => {
  const root = mkdtempSync(join(tmpdir(), "dossier-mcp-"));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  cpSync(join(import.meta.dirname, "../examples/pool"), root, {recursive:true});
  const files = () => readdirSync(root, {recursive:true, withFileTypes:true}).filter(f => f.isFile())
    .map(f => [f.parentPath, f.name, readFileSync(join(f.parentPath, f.name), "utf8")]);
  const original = files();
  const child = spawn(process.execPath, [join(import.meta.dirname, "../bin/dossier"), "mcp", "--root", root],
    {cwd:root, env:{...process.env, PATH:""}});
  t.after(() => { child.kill(); });
  const lines = createInterface({input:child.stdout})[Symbol.asyncIterator]();
  let errors = "", id = 0;
  child.stderr.on("data", chunk => { errors += chunk; });
  const send = (message:object) => child.stdin.write(JSON.stringify({jsonrpc:"2.0", ...message}) + "\n");
  async function request(method:string, params:object) {
    send({method, params, id:++id});
    const line = await lines.next();
    assert(!line.done, errors || "Unexpected end of server output");
    const reply = JSON.parse(line.value);
    assert.equal(reply.jsonrpc, "2.0");
    assert.equal(reply.id, id);
    return reply;
  }
  async function call(name:string, args:object) {
    const {result, error} = await request("tools/call", {name, arguments:args});
    assert(!error && result && !result.isError, JSON.stringify(error ?? result?.content));
    assert.equal(result.content[0].type, "text");
    assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
    return result.structuredContent;
  }

  const protocolVersion = "2025-11-25";
  const hello = await request("initialize", {protocolVersion, capabilities:{}, clientInfo:{name:"test", version:"1"}});
  assert.equal(hello.result.protocolVersion, protocolVersion);
  assert(hello.result.capabilities.tools);
  assert.deepEqual((await request("ping", {})).result, {});
  send({method:"notifications/initialized"});
  const {tools} = (await request("tools/list", {})).result;
  assert(tools.every((tool:{annotations:{readOnlyHint:boolean}}) => tool.annotations.readOnlyHint));
  assert.deepEqual(tools.map((tool:{name:string}) => tool.name).sort(),
    ["dossier_impact", "dossier_methods", "dossier_models", "dossier_navigation", "dossier_read", "dossier_related", "dossier_relationships", "dossier_search", "dossier_source"]);

  const result = await call("dossier_methods",{skill:"review",topic:"certora"});
  assert(result.items.some((i:{address:string}) => i.address === "method/implementation-verification"));
  assert(!result.items.some((i:{body?:string})=>i.body));
  const detail = await call("dossier_methods",{address:"tactic/certora/method-coverage"});
  assert.match(detail.items[0].body,/constructor/i);
  for (const args of [{address:"project/../README"},{root:".."},{skill:"missing"}]) {
    assert((await request("tools/call",{name:"dossier_methods",arguments:args})).result.isError);
  }
  const operation = "pool/models/spock/components/pool/pay";
  const model = (await call("dossier_models", {address:operation})).dossiers[0];
  assert.equal(model.selections[0].next,"Pool::ordinary");
  assert.equal(model.selections[0].checks[0].status,"violated");
  assert.equal(model.theorems[0].declaration,"Pool.capacity");
  assert(!JSON.stringify(model).includes('"report":'));
  const inspected = await call("dossier_impact",{address:"pool/claims/payment/propositions/refusal"});
  assert.equal(inspected.propositions[0].status,"documented");
  assert.equal(inspected.checks.length,0);
  assert.equal((await call("dossier_impact",{address:operation})).checks[0].status,"violated");
  const nav = await call("dossier_navigation", {});
  assert.deepEqual(nav.dossiers, ["pool"]);
  assert.deepEqual(nav.issues, []);
  const address = "evidence/pool/capacity", study = "investigations/funding", path = "lean/Pool.lean";
  const incoming = await call("dossier_relationships", {participant:"pool/claim", direction:"in", kind:"accounting"});
  assert.equal(incoming.relationships.length, 1);
  const debit = incoming.relationships[0];
  assert.equal(debit.from, "pool/vault");
  assert.equal(debit.proposition.status, "violated");
  assert.equal(debit.proposition.applicability, "linked");
  const scope = await call("dossier_read", {address:debit.address});
  assert.equal(scope.dossiers[0].modules[0].behaviors[0].relationships[0].id, "debit");
  const outbound = await call("dossier_relationships", {participant:"pool/claim",direction:"out"});
  assert.deepEqual(outbound.relationships, []);
  const hits = await call("dossier_search", {query:"Pool.capacity", kind:"theorem", limit:1, offset:0});
  assert.equal(hits.hits[0].address, address);
  const evidence = await call("dossier_read", {address});
  assert.equal(evidence.evidence[0].status, "proved");
  const links = await call("dossier_related", {address});
  assert(links.links.some((link:{from:string}) => link.from === study));
  assert.deepEqual(await call("dossier_source", {path}), {path, text:readFileSync(join(root,path),"utf8")});
  const decision = async () => (await call("dossier_read", {address:study})).investigations[0];
  const before = await decision();
  assert(before.conclusion);
  assert((await request("tools/call", {name:"dossier_prove", arguments:{address}})).error);
  for (const [name, args] of [["dossier_read", {address:"evidence/pool/absent"}], ["dossier_source", {path:"README.md"}],
    ["dossier_read", {address,root:".."}], ["dossier_search", {limit:0}], ["dossier_relationships", {direction:"out"}]]) {
    assert.equal((await request("tools/call", {name, arguments:args})).result.isError, true);
  }
  assert.deepEqual(files(), original);

  appendFileSync(join(root,path), "\n-- revised proof input\n");
  const revised = files();
  assert.equal((await call("dossier_read", {address})).evidence[0].status, "stale");
  assert.equal((await call("dossier_models",{address:operation})).dossiers[0].theorems[0].status,"stale");
  const after = await decision();
  assert(after.conclusionStale && !after.conclusion);
  assert.equal(after.references[0].freshness, "current");
  assert.deepEqual(after.references[0].result, before.references[0].result);
  assert.equal(after.references[0].applicability.reasoning.status, "review");
  assert.deepEqual((await call("dossier_impact", {address})).withdrawnFindings, ["funding"]);
  const closed = once(child, "close");
  child.stdin.end();
  assert.equal((await closed)[0], 0, errors);
  assert.deepEqual(files(), revised);
});
