import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { commandFor, describe, findCommands } from "../src/commands.ts";

const cli = join(import.meta.dirname, "../bin/dossier");
const sample = join(import.meta.dirname, "../examples/osm");
function run(root: string, status: number, ...args: string[]) {
  const r = spawnSync(process.execPath, [cli, "--root", root, ...args], {encoding:"utf8"});
  assert.equal(r.status, status, args.join(" ") + "\n" + r.stderr + r.stdout.slice(0, 500));
  return r;
}

test("discovery ranks tasks locally, keeps workspace search separate and exposes the command contract", () => {
  for (const [task, command] of [
    ["lint","lint"], ["review changed inputs","impact"], ["read results without running Spock","verify"],
    ["what depends on this file","related"], ["create a dossier","new codebase"],
    ["try a hypothesis without saving","trial"], ["preserve a comparison","freeze"],
    ["mcp","mcp"], ["rerun investigation","investigate"], ["find an actor","catalog"], ["open explorer","explore"],
  ]) {
    const hits = findCommands(task);
    assert(hits.length <= 5);
    assert.equal(hits[0].command, "dossier " + command, task);
    assert.equal(hits[0].writes, describe(commandFor(command)).writes);
  }
  const missing = join(sample, "missing");
  const hits = JSON.parse(run(missing,0,"cli","search","review changed inputs").stdout);
  assert.equal(hits[0].command, "dossier impact");
  assert.deepEqual(findCommands("zxxyy"), []);
  const mcp = JSON.parse(run(missing,0,"schema","mcp").stdout);
  assert.deepEqual(mcp.options.map((o:{name:string}) => o.name),["--root","--help"]);
  assert.equal(mcp.options[0].required,true);
  assert.equal(mcp.writes,null);
  const schema = JSON.parse(run(missing,0,"schema","new","investigation").stdout);
  assert.deepEqual(schema.options.filter((o: {required:boolean})=>o.required).map((o:{name:string})=>o.name), ["--objective"]);
  assert.equal(schema.arguments[0].required,true);
  assert.match(schema.writes,/investigation\.json/);
  assert.match(run(missing,0,"new","investigation","--help").stdout,/--objective <text>/);
  assert.equal(run(missing,0,"help","check").stdout,run(missing,0,"check","--help").stdout);
  assert.match(run(missing,0,"-h").stdout,/cli search/);
  const typo = run(missing,2,"verfy");
  assert.equal(typo.stdout,"");
  assert.match(JSON.parse(typo.stderr).error,/dossier verify/);
});

test("piped results are compact JSON, text is explicit and errors respect the selected stream", () => {
  const filtered = run(sample,0,"search","staged","--kind","behavior","--limit","1");
  // Node 22 and 24 can emit a SQLite ExperimentalWarning on stderr.
  assert.doesNotMatch(filtered.stderr, /"error":/);
  assert.equal(filtered.stdout, JSON.stringify(JSON.parse(filtered.stdout)) + "\n");
  assert.equal(JSON.parse(filtered.stdout)[0].kind,"behavior");
  assert.equal(JSON.parse(run(sample,1,"verify","investigations/withdraw").stdout).checks[0].result.status,"violated");
  assert.equal(JSON.parse(run(sample,2,"verify","osm/updates").stdout).gaps.length,1);
  assert.match(run(sample,0,"catalog","osm/updates","--text").stdout,/Coverage goal  osm\/updates/);
  const lookup = run(sample,2,"related","missing","--json");
  assert.match(JSON.parse(lookup.stdout).error,/Unknown address/);
  const explicit = run(sample,2,"verify","missing","--json");
  assert.equal(explicit.stderr,"");
  assert.match(JSON.parse(explicit.stdout).error,/Unknown address/);
  const text = run(sample,2,"verify","missing","--text");
  assert.equal(text.stdout,"");
  assert.match(text.stderr,/^Unknown address/);
  assert.match(JSON.parse(run(sample,2,"search","--json","--text").stdout).error,/Choose/);
});

test("previews validate the same draft and show every selected output without touching the workspace", t => {
  const root = mkdtempSync(join(tmpdir(),"dossier-preview-"));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  cpSync(sample,root,{recursive:true});
  const snapshot = () => readdirSync(root,{recursive:true,withFileTypes:true})
    .filter(d=>d.isFile()).map(d=>[d.parentPath,d.name,readFileSync(join(d.parentPath,d.name))]);
  const before = snapshot();
  const create = ["new","investigation","candidate","--objective","Compare two readers."];
  const draft = JSON.parse(run(root,0,...create,"--dry-run").stdout);
  assert(draft.dryRun);
  assert.equal(existsSync(join(root,draft.path)),false);
  const preview = JSON.parse(run(root,0,"investigate","withdraw","--dry-run").stdout);
  assert.deepEqual(preview,JSON.parse(run(root,0,"check","investigations/withdraw/clear","--dry-run").stdout));
  assert.equal(preview.dryRun,true);
  assert.deepEqual(preview.checks.map((c:{address:string;referenced:boolean;action:string})=>[c.address,c.referenced,c.action]),[
    ["osm/operations/stop/validity",true,"replace"],["investigations/withdraw/clear",false,"replace"],
  ]);
  for (const check of preview.checks) assert(existsSync(join(root,check.path)));
  run(root,2,"check","unknown","--dry-run");
  run(root,2,"new","investigation","candidate","--dry-run");
  run(root,2,"new","codebase","osm","--dry-run");
  run(root,2,"index","--dry-run");
  assert.deepEqual(snapshot(),before);
  assert.equal(JSON.parse(run(root,0,...create).stdout).path,draft.path);
  assert.deepEqual(JSON.parse(readFileSync(join(root,draft.path),"utf8")),draft.record);
  const path = join(root,preview.checks[0].path);
  rmSync(path);
  const fresh = JSON.parse(run(root,0,"check",preview.checks[0].address,"--dry-run").stdout);
  assert.equal(fresh.checks[0].action,"create");
  assert(!existsSync(path));
});
