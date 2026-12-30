import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { commandLine, exitCode } from "../src/commands.ts"
import { read, replace, write } from "../src/files.ts"
import { workflows } from "../src/handbook.ts"
import { serve } from "../src/server.ts"
import { pool } from "./helpers.ts"

test("The first dossier of a project brings the handbook, and a file of the project stays as it is",async t => {
  mkdirSync(".scratch",{recursive:true})
  const root = mkdtempSync(".scratch/empty-")
  t.after(() => rmSync(root,{recursive:true,force:true}))
  const call = (...args:string[]) => commandLine([...args,"--root",root])
  const own = "# Our own way\n"
  write(root,"dossiers/handbook/show.md",own)
  const first = ["new","dossier","pool","--source","src/Pool.sol"]
  const preview = await call(...first)
  assert.equal(preview.writes.filter((w:any) => w.text).length,6)
  assert.ok(!existsSync(root+"/dossiers/handbook/cover.md"))
  await call(...first,"--save")
  assert.equal(read(root,"dossiers/handbook/show.md"),own)
  for (const id of Object.keys(workflows)) assert.match(read(root,"dossiers/handbook/"+id+".md"),/^# /)
  await assert.rejects(call("new","handbook"),/All six workflows exist/)
  rmSync(root+"/dossiers/handbook/renew.md")
  assert.deepEqual((await call("new","handbook","--save")).writes.map((w:any) => w.file),["dossiers/handbook/renew.md"])
  // A second dossier leaves the handbook alone and can join the group of the first.
  write(root,"src/Pool.sol","contract Pool {}")
  const {writes} = await call("new","dossier","other","--source","src/Pool.sol","--group","pool")
  assert.ok(!writes.some((w:any) => w.text))
  assert.deepEqual(writes.find((w:any) => w.file.endsWith("workspace.json")).record.groups,[{title:"pool",dossiers:["pool","other"]}])
})

test("Verify names the workflows that a project uses and has not written down, without failing",async t => {
  const root = pool(t), call = (...args:string[]) => commandLine([...args,"--root",root])
  const files = async () => (await call("verify")).handbook.map((h:any) => h.file.split("/").at(-1))
  assert.deepEqual(await files(),[])
  rmSync(root+"/dossiers/handbook/protect.md")
  replace(root,"dossiers/handbook/write.md","# Write\n\n> Open. Who reads a page?\n\n> Open. Which words do we use?\n")
  const checks = await call("verify")
  assert.deepEqual(checks.handbook,[{file:"dossiers/handbook/write.md",reasons:["Answer 2 open questions."]},
    {file:"dossiers/handbook/protect.md",reasons:["Write down how this project does it. Start with dossier new handbook."]}])
  assert.equal(exitCode({...checks,run:[]}),0)
  assert.equal((await call("verify","pool")).handbook,undefined)
  // Without properties and requirements nobody has to say what must stay true.
  const {handbook} = await call("guide")
  assert.deepEqual(handbook.find((h:any) => h.id === "write").open,["Who reads a page?","Which words do we use?"])
})

test("A page leads to the workflow that makes it, and the reader sees an edit of it",async t => {
  const root = pool(t), {server,url} = await serve(root)
  t.after(() => server.close())
  const get = async (path:string) => (await fetch(url+"/api/"+path)).json()
  const kinds = {"pool/claims/payment":"write","pool/run/exercise":"show","controls/authority/Pool.limit":"authority","properties/freeze":"protect",pool:"cover"}
  for (const [address,id] of Object.entries(kinds))
    assert.equal((await get("page?arg="+encodeURIComponent(address))).workflow.file,"dossiers/handbook/"+id+".md",address)
  const file = "dossiers/handbook/write.md"
  assert.match((await get("source?full=yes&arg="+file)).lines[0],/^# How Does a Page Come About/)
  replace(root,file,"# Another way\n\n> Open. Who decides?\n")
  assert.equal((await get("source?full=yes&arg="+file)).lines[0],"# Another way")
  assert.deepEqual((await get("page?arg=workspace")).handbook.find((h:any) => h.id === "write").open,["Who decides?"])
  // A page that the project adds is served as well. Nothing else in or beside the folder is.
  write(root,"dossiers/handbook/readers.md","# Readers\n")
  assert.equal((await get("source?arg=dossiers/handbook/readers.md")).lines[0],"# Readers")
  for (const [name,text] of [["dossiers/handbook/key.json","{}"],["dossiers/handbook/deep/note.md","# Note"],["dossiers/other.md","# Other"]]) {
    write(root,name,text)
    assert.ok((await get("source?arg="+name)).error,name)
  }
})
