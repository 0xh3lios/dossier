import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, rmSync } from "node:fs"
import { pool,edit,judge,state } from "./helpers.ts"
import { load } from "../src/workspace.ts"
import { run } from "../src/receipts.ts"
import { sign } from "../src/sign.ts"
import { read,replace } from "../src/files.ts"
import { exitCode } from "../src/commands.ts"
import { Answers } from "../src/answers.ts"

const exercise = "pool/run/exercise", claim = "pool/claims/payment/claims/calls"
const property = "properties/withdrawal-capacity", argument = property+"/arguments/shortfall"
const evidence = "dossiers/pool/evidence.json", book = "dossiers/pool/reviews.json"
const save = (root:string) => run(load(root),exercise,{save:true})
function chain(root:string) {
  edit(root,"dossiers/pool/arguments.json",s => s.arguments[0].evidence = [claim])
  save(root)
  judge(root,exercise)
  judge(root,claim)
  judge(root,argument)
}

test("A helper edit reopens the test alone and suspends its dependents until the run fits",t => {
  const root = pool(t)
  chain(root)
  assert.equal(state(root,property).is,"violated")
  const before = read(root,book)
  replace(root,"pool.mjs",read(root,"pool.mjs")+"\n")
  assert.equal(state(root,claim).is,"open")
  assert.equal(state(root,claim).review?.current,true)
  assert.equal(state(root,argument).review?.current,true)
  assert.equal(state(root,exercise).review?.current,false)
  save(root)
  assert.equal(state(root,exercise).is,"stands")
  assert.equal(state(root,claim).is,"read")
  assert.equal(state(root,property).is,"violated")
  assert.equal(read(root,book),before)
  const report = new Answers(load(root)).verify([exercise],true)
  assert.deepEqual(report.unread,[{dossier:"pool",count:1,addresses:[exercise]}])
  assert.deepEqual(report.run,[])
  judge(root,exercise)
  assert.equal(state(root,exercise).is,"read")
})

test("A changed word in shows reopens its citing claim but leaves the argument comparison intact",t => {
  const root = pool(t)
  chain(root)
  edit(root,evidence,s => s.evidence[1].shows += " Exactly.")
  save(root)
  assert.equal(state(root,claim).is,"stands")
  assert.equal(state(root,claim).review?.current,false)
  assert.equal(state(root,argument).is,"read")
  edit(root,"dossiers/pool/behaviors/claims.json",s => s.behaviors[0].claims[2].exception = "Unless funded.")
  assert.equal(state(root,argument).is,"open")
  assert.equal(state(root,property).is,"open")
})

test("A receipt pins the declared output and the latest failure replaces success",t => {
  const root = pool(t)
  rmSync(root+"/exercise.json")
  const preview = run(load(root),exercise)
  assert.ok(!existsSync(root+"/"+preview.file))
  assert.ok(!existsSync(root+"/exercise.json"))
  const a = save(root)
  assert.equal(a.file,"dossiers/pool/receipts/run-exercise.json")
  assert.deepEqual(a.record.outputs.map(o => o.path),["exercise.json"])
  assert.ok(!existsSync(root+"/dossiers/pool/receipts/data"))
  edit(root,a.file,r => r.options = [])
  assert.equal(state(root,exercise).is,"open")
  assert.equal(save(root).file,a.file)
  replace(root,"exercise.json","changed")
  assert.equal(state(root,exercise).is,"open")
  assert.equal(save(root).record.outcome,"failed")
  assert.equal(state(root,exercise).receipt,a.address)
  edit(root,evidence,s => s.evidence[1].files.push("absent.mjs"))
  assert.equal(save(root).record.outcome,"unavailable")
  assert.match(state(root,exercise).reasons.join(),/absent.mjs/)
})

test("Only the direct files and their hashes enter an evidence judgment",t => {
  const root = pool(t)
  save(root)
  const flags = {as:"reader",because:"The assertion checks both balances."}
  const first = sign(load(root),[exercise],flags)
  assert.throws(() => sign(load(root),[exercise],{...flags,as:"author",seen:first.seen}),/preview/)
  edit(root,"dossiers/pool/receipts/run-exercise.json",r => r.note = "Changed result.")
  assert.throws(() => sign(load(root),[exercise],{...flags,seen:first.seen}),/preview/)
  judge(root,exercise)
  const row = JSON.parse(read(root,book)).read[exercise]
  assert.deepEqual(Object.keys(row).sort(),["as","because","below","judgment","time","words"])
  assert.deepEqual(Object.keys(row.below).sort(),["exercise.mjs","observation.json","pool.mjs"])
  edit(root,book,r => delete r.read[exercise].below["pool.mjs"])
  assert.equal(state(root,exercise).is,"stands")
})

test("Record mistakes and work to run stay separate from the reading list and open properties",t => {
  const root = pool(t)
  const report = (ids:string[],list=false) => new Answers(load(root)).verify(ids,list)
  assert.equal(report([exercise]).run.length,1)
  assert.equal(exitCode(report([exercise])),1)
  save(root)
  const clean = report([exercise])
  assert.deepEqual(clean.mistakes,[])
  assert.deepEqual(clean.run,[])
  assert.equal(exitCode(clean),0)
  assert.equal(exitCode({...clean,properties:[{is:"violated"},{is:"open"}]}),0)
  assert.equal(exitCode({...clean,mistakes:[{reasons:["Missing file."]}]}),1)
  assert.deepEqual(clean.unread,[{dossier:"pool",count:1}])
  assert.equal(report([property]).properties[0].is,"open")
  rmSync(root+"/pool.mjs")
  const broken = report([exercise])
  assert.match(broken.mistakes[0].reasons.join(),/pool.mjs/)
  assert.equal(broken.run[0].address,exercise)
})

test("A shared runner changes the receipt but leaves the review current",t => {
  const root = pool(t)
  const tool = "runner.mjs"
  replace(root,tool,'import "./exercise.mjs"\n')
  edit(root,evidence,s => {
    s.evidence[1].tools = [tool]
    s.evidence[1].command = ["node",tool]
  })
  const initial = save(root)
  assert.ok(initial.record.inputs.some(i => i.name === tool))
  judge(root,exercise)
  assert.ok(!Object.hasOwn(state(root,exercise).review!.below,tool))
  replace(root,tool,read(root,tool)+"\n")
  assert.equal(state(root,exercise).is,"open")
  assert.equal(state(root,exercise).review?.current,true)
  save(root)
  assert.equal(state(root,exercise).is,"read")
  replace(root,"compiler.mjs","// Compiler helper\n")
  edit(root,evidence,s => s.evidence[1].tools.push("compiler.mjs"))
  assert.equal(state(root,exercise).is,"open")
  assert.equal(state(root,exercise).review?.current,true)
  save(root)
  assert.equal(state(root,exercise).is,"read")
  rmSync(root+"/compiler.mjs")
  assert.equal(state(root,exercise).is,"open")
  assert.equal(state(root,exercise).review?.current,true)
  edit(root,evidence,s => s.evidence[1].files.push(tool))
  assert.match(load(root).mistakes[0].reasons.join(),/duplicate/)
})

test("A command receives its literal arguments at the root and can write the declared output",t => {
  const root = pool(t)
  replace(root,"exercise.mjs",[
    'import {readFileSync,writeFileSync} from "node:fs"',
    'const base = readFileSync("dossiers/workspace.json","utf8")',
    'if (!base || process.argv[2] !== "two words") throw Error("Check the root and arguments.")',
    'writeFileSync("exercise.json","Measured.")',
    'console.log("Finished.")'
  ].join("\n"))
  edit(root,evidence,s => s.evidence[1].command.push("two words"))
  const result = save(root)
  assert.equal(result.record.outcome,"finished",result.record.note)
  assert.equal(result.output,"Measured.")
  assert.equal(state(root,exercise).is,"stands")
})

test("An answer about authority names all authority records as one input and uses this Dossier",t => {
  const root = pool(t), id = "pool/calculation/answers"
  edit(root,evidence,s => s.evidence.push({kind:"calculation",id:"answers",title:"Who may change the limit",
    files:["dossiers/controls/authority.json"],readings:["readings/today"],output:"answers.json",
    command:["dossier","ask","who","controls/authority/Pool.limit","--reading","readings/today","--json"],
    shows:"The council may change the limit.",assumptions:[],limits:[]}))
  const {record} = run(load(root),id,{save:true})
  assert.equal(record.outcome,"finished",record.note)
  assert.deepEqual(record.tools,[{name:"dossier",version:"0.6.2"}])
  const names = record.inputs.filter(i => i.kind === "record").map(i => i.name)
  assert.ok(names.includes("authority") && names.includes("readings/today"))
  assert.ok(!names.some(n => n.startsWith("controls/")))
  assert.doesNotMatch(state(root,id).reasons.join(),/Repeat/)
  edit(root,"dossiers/controls/dossier.json",s => s.deployments[0].name += " again")
  assert.match(state(root,id).reasons.join(),/Check changed inputs record\/authority/)
  edit(root,evidence,s => delete s.evidence.at(-1).readings)
  assert.match(run(load(root),id).record.note,/List readings\/today under readings/)
})
