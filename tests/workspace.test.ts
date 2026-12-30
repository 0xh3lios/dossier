import test from "node:test"
import assert from "node:assert/strict"
import { renameSync, mkdirSync, rmSync } from "node:fs"
import { load } from "../src/workspace.ts"
import { pool, edit } from "./helpers.ts"
import { replace, write } from "../src/files.ts"
import { Judgments } from "../src/reviews.ts"
import { run } from "../src/receipts.ts"
import { source } from "../src/pages.ts"

test("An outline chooses the reading order independently of collection depth", t => {
  const root = pool(t)
  mkdirSync(root+"/modules/pay/dossiers",{recursive:true})
  renameSync(root+"/dossiers/pool", root+"/modules/pay/dossiers/pool")
  edit(root,"dossiers/workspace.json", w => w.collections = ["dossiers","modules/*/dossiers"])
  const w = load(root)
  const claim = "pool/claims/payment/claims/full"
  assert.ok(w.get("pool/proof/capacity").usedBy.has(claim))
  assert.ok(w.get(claim).usedBy.has("properties/withdrawal-capacity/arguments/shortfall"))
  edit(root,"dossiers/workspace.json", w => w.collections.push("modules/pay/dossiers"))
  assert.match(load(root).mistakes[0].reasons.join(),/overlap/)
})
test("An orphan and a dangling citation both need repair",t => {
  const root = pool(t)
  edit(root,"dossiers/pool/behaviors/claims.json", s => s.behaviors[0].claims[0].evidence[0].from="run/absent")
  const issue = load(root).mistakes[0]
  assert.equal(issue.file,"dossiers/pool/behaviors/claims.json")
  assert.match(issue.reasons.join(),/run\/absent/)
  write(root,"dossiers/pool/behaviors/extra.json","{}")
  assert.match(load(root).get("pool").problems.join(),/extra/)
})
test("An argument cannot prove its own claim",t => {
  const root = pool(t)
  const id = "pool/claims/payment/claims/full"
  edit(root,"dossiers/pool/arguments.json", s => s.arguments.push({id:"loop",conclusion:id,evidence:[id],assumptions:[],role:"supports",reasoning:"Circular.",limit:"None."}))
  assert.match(load(root).get(id).problems.join(),/circular support/)
})
test("A pin checks exact bytes and a citation must identify a real line",async t => {
  const root = pool(t)
  const {bytes,read,replace} = await import("../src/files.ts")
  write(root,"vendor/Pool.mjs","first\nsecond\n")
  edit(root,"dossiers/sources.json",r => r.sources.pool = {repository:"Local example",commit:"b".repeat(40),checkout:"vendor",files:{"Pool.mjs":bytes("first\nsecond\n")}})
  const refs = "dossiers/pool/behaviors/claims.json"
  edit(root,refs,s => s.behaviors[0].sources = ["@pool/Pool.mjs#L1-L2"])
  const id = "pool/claims/payment"
  assert.ok(load(root).get("sources/pool").usedBy.has(id))
  edit(root,refs,s => s.behaviors[0].sources[0] += "9")
  assert.match(load(root).get(id).problems.join(),/range/)
  edit(root,refs,s => s.behaviors[0].sources = ["@pool/Pool.mjs#L1"])
  replace(root,"vendor/Pool.mjs",read(root,"vendor/Pool.mjs")+"\n")
  assert.match(load(root).get(id).problems[0],/pinned bytes/)
})
test("A deployment can omit its contract but cannot name one that nobody defined",t => {
  const root = pool(t), file = "dossiers/controls/dossier.json"
  edit(root,file,s => s.deployments[0].contract = "controls/Other")
  assert.match(load(root).get("controls/deployments/pool").problems.join(),/controls\/authority\/Other/)
  edit(root,file,s => delete s.deployments[0].contract)
  assert.deepEqual(load(root).mistakes,[])
})

test("A large dossier loads once and reading one claim visits only its direct support",async t => {
  const root = pool(t)
  const {Answers} = await import("../src/answers.ts")
  const copies = (n:number,item:any,key:string) => Array.from({length:n},(_,i) => ({...item,id:key+i}))
  edit(root,"dossiers/pool/evidence.json",s => s.evidence.push(...copies(897,s.evidence[0],"sum").map(x =>
    ({...x,output:"out/"+x.id+".json"}))))
  edit(root,"dossiers/pool/searches.json",s => s.searches.push(...copies(268,s.searches[0],"test")))
  edit(root,"dossiers/pool/behaviors/claims.json",s => {
    const rows = s.behaviors[0].claims
    rows.push(...copies(2897,rows[1],"case"))
  })
  const start = performance.now(), w = load(root), answers = new Answers(w), loaded = performance.now()
  assert.equal(answers.read("pool/claims/payment/claims/case2896").standing.is,"open")
  assert.equal(answers.judgments.cache.size,2)
  const read = performance.now()
  t.diagnostic("270 searches, 900 other evidence items and 2900 claims. Load "+(loaded-start).toFixed(1)+" ms. Read "+(read-loaded).toFixed(2)+" ms.")
})

test("A copy that leaves out a file keeps every standing and says what is missing",t => {
  const root = pool(t), id = "pool/calculation/balance"
  run(load(root),id,{save:true})
  const {hash} = load(root).inputs.digest("observation.json",false), full = new Judgments(load(root)).get(id)
  rmSync(root+"/observation.json")
  assert.notEqual(new Judgments(load(root)).get(id).is,full.is)
  replace(root,"left-out.json",JSON.stringify({"observation.json":{hash,size:3_400_000}}))
  assert.deepEqual(new Judgments(load(root)).get(id),full)
  assert.throws(() => source(load(root),"observation.json"),/leaves the file out\. It has 3\.4 MB/)
})
