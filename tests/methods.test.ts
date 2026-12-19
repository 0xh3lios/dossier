import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { methods, skills } from "../src/methods.ts";
import { readCatalog } from "../src/query.ts";
import { buildIndex, indexStatus } from "../src/store.ts";
import { inspection, report } from "../src/report.ts";
import { load } from "../src/workspace.ts";

const plugin = join(import.meta.dirname,"..");
const tactic = "dossiers/tactics/accounting/rounding.md";
const advice = `---
skills: author review
topics: accounting rounding
---

# A second split

Compare the same total across several requests.

A project-specific limit can leave the remainder with the issuer.
`;

function fixture(t:TestContext) {
  const root = mkdtempSync(join(tmpdir(),"dossier-advice-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  function write(text:string, path=tactic) {
    mkdirSync(dirname(join(root,path)),{recursive:true});
    writeFileSync(join(root,path),text);
  }
  function run(status:number,...args:string[]) {
    const r = spawnSync(process.execPath,[join(plugin,"bin/dossier"),"--root",root,"--json",...args],
      {env:{...process.env,PATH:""},encoding:"utf8"});
    assert.equal(r.status,status,r.stderr+r.stdout.slice(0,500));
    return JSON.parse(r.stdout);
  }
  return {root,write,run};
}

test("a small first lookup returns summaries, then one exact body without a workspace, index or native tools", t=>{
  const {root,run} = fixture(t);
  const all = methods(root);
  assert.deepEqual(all.issues,[]);
  assert.equal(new Set(all.items.map(i=>i.address)).size,all.items.length);
  for(const skill of skills) assert(methods(root,{skill}).items.some(i=>i.address.startsWith("method/")),skill);
  for(const item of all.items) {
    assert.equal(item.origin,"plugin");
    assert(!item.body);
    assert(methods(root,{address:item.address}).items[0].body?.startsWith("# "+item.title));
  }
  const list = run(0,"methods","--topic","certora","--skill","review");
  assert.deepEqual(list,methods(root,{skill:"review",topic:"certora"}));
  assert(list.items.some((i:{address:string})=>i.address==="method/implementation-verification"));
  assert(!JSON.stringify(list).includes("## "));
  assert.equal(run(0,"methods","method/implementation-verification").items.length,1);
  assert.equal(run(0,"schema","methods").writes,null);
  assert(!existsSync(join(root,"dossiers")));
});

test("a host technique can share a name without shadowing portable advice or withdrawing evidence", t=>{
  const {root,write,run} = fixture(t);
  cpSync(join(plugin,"examples/pool"),root,{recursive:true});
  const assess = () => { const ws = load(root); return report(ws,inspection(ws)); };
  const before = assess();
  const catalog = readCatalog(root);
  write(advice);
  const index = buildIndex(root);
  const bytes = () => readFileSync(join(root,index.path));
  const saved = bytes();
  const hits = () => methods(root,{skill:"review",topic:"rounding"}).items;
  const names = hits().map(i=>i.address);
  assert(names.includes("tactic/accounting/rounding"));
  assert(names.includes("project/accounting/rounding"));
  assert(!methods(root,{skill:"observe"}).items.some(i=>i.origin==="project"));
  assert.equal(run(0,"methods","project/accounting/rounding").items[0].origin,"project");
  write(advice.replace("A second split","A different test"));
  assert.equal(hits().find(i=>i.origin==="project")?.title,"A different test");
  assert.equal(indexStatus(root).status,"current");
  assert.deepEqual(readCatalog(root),catalog);
  assert.deepEqual(assess(),before);
  assert.deepEqual(bytes(),saved);
});

test("bad advice cannot become evidence, select a file, or suppress a good method", t=>{
  const {root,run,write} = fixture(t);
  write(advice.replace("author review","review review"));
  write(advice,"dossiers/other/ignored.md");
  write(advice,"dossiers/tactics/accounting/subfolder/ignored.md");
  write(advice,"dossiers/tactics/.hidden/unlisted.md");
  symlinkSync(join(root,"dossiers/other"), join(root,"dossiers/tactics/alias"), "dir");
  symlinkSync(join(root,"dossiers/other/ignored.md"),join(root,"dossiers/tactics/accounting/link.md"));
  const list = run(2,"methods");
  assert.match(list.issues[0],/Invalid or repeated/);
  assert(!list.items.some((i:{origin:string})=>i.origin==="project"));
  assert.equal(run(0,"methods","method/evidence-assessment").items[0].origin,"plugin");
  for (const args of [["--skill","unknown"],["--topic","../path"],["project/../other/ignored"],
    ["project/accounting/link"],["project/alias/ignored"],["method/evidence-assessment","--skill","author"]]) {
    assert(run(2,"methods",...args).error);
  }
  assert.deepEqual(run(0,"catalog"),{dossiers:[],investigations:[]});
  assert(!existsSync(join(root,"dossiers/.scratch")));
});
