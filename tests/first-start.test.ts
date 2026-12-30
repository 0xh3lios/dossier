import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

// Three things go wrong before anybody reads a first answer. Each gets a sentence that says what to do.
const folder = (t:test.TestContext) => {
  const dir = mkdtempSync(join(tmpdir(),"dossier-first-"))
  t.after(() => rmSync(dir,{recursive:true,force:true}))
  return dir
}
const start = (bin:string,...args:string[]) => spawnSync(process.execPath,[bin,...args],{encoding:"utf8"})

test("A copy without its packages names the line that installs them",t => {
  const dir = folder(t)
  for (const name of ["bin","src","package.json","schema-0.6.json"]) cpSync(name,join(dir,name),{recursive:true})
  const words = start(join(dir,"bin/dossier"),"find","payment")
  assert.equal(words.status,1)
  assert.match(words.stderr,/^The packages of Dossier are missing\. Install them once with\n  npm ci --omit=dev --ignore-scripts --prefix "/)
  assert.ok(!words.stderr.includes("node:internal"))
  assert.match(JSON.parse(start(join(dir,"bin/dossier"),"find","payment","--json").stdout).error,/npm ci/)
})

test("A folder without a project is no empty answer",t => {
  const root = folder(t)
  for (const args of [["find","payment"],["run","--stale"],["explore"],["read","pool"]]) {
    const p = start("bin/dossier",...args,"--root",root)
    assert.equal(p.status,1,args[0])
    assert.match(p.stderr,/^dossiers\/workspace\.json\. This folder has no such file\. Go to the root of your project/,args[0])
  }
})

test("A project of another release is named as such",t => {
  const root = folder(t)
  mkdirSync(join(root,"dossiers"))
  for (const [version,name] of [["1","Dossier 0.5 or earlier"],["\"0.7.0\"","Dossier 0.7.0"]]) {
    writeFileSync(join(root,"dossiers/workspace.json"),`{"version": ${version}, "collections": []}`)
    const p = start("bin/dossier","find","payment","--root",root)
    assert.equal(p.status,1)
    assert.ok(p.stderr.includes("It was written for "+name+". "),p.stderr)
  }
})
