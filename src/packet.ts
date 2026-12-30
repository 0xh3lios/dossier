import { randomInt } from "node:crypto"
import { mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, resolve, sep } from "node:path"
import { json, pretty } from "./files.ts"
import { packetText, type Mistake } from "./packetText.ts"
import { Judgments, reviewable } from "./reviews.ts"
import { record, requireThat, text } from "./schema.ts"
import type { Entry, Workspace } from "./workspace.ts"
import type { Review } from "./records/review.ts"

type Flags = Record<string,string>
type Key = {file:string,subjects:string[],comparison:string,mistake?:Mistake}
type Reply = Pick<Review,"judgment"|"because"> & {subject:string}
const family = (e:Entry) => e.kind === "claim" || e.kind === "argument" ? e.kind : "evidence"
const page = (e:Entry) => e.kind === "claim" ? e.address.slice(0,e.address.lastIndexOf("/claims/")) : e.address

function select(w:Workspace,ids:string[],flags:Flags) {
  requireThat(ids.length || flags.unread || flags.sample,"Name a subject or choose --unread or --sample.")
  const chosen = new Set<Entry>(), priority = new Set<string>(), judgments = new Judgments(w)
  const all = [...w.entries.values()]
  for (const e of all) if (e.kind === "argument" && e.record.conclusion.startsWith("properties/"))
    for (const id of e.record.evidence) priority.add(id)
  function add(e:Entry) {
    if (reviewable.includes(e.kind)) chosen.add(e)
    else if (e.kind === "rule") add(w.get(e.owner+"/project/"+e.address.split("/")[2]))
    else if (e.kind === "property") {
      for (const id of e.rests) {
        const a = w.get(id)
        if (a.kind !== "argument" || a.record.conclusion !== e.address) continue
        add(a)
        for (const claim of a.record.evidence) add(w.get(claim))
      }
    } else if (e.kind === "dossier" || e.kind === "workspace") {
      for (const item of all) if (reviewable.includes(item.kind) && (!e.owner || e.owner === item.owner)) chosen.add(item)
    } else if (e.kind === "section" || e.kind === "behavior") {
      for (const id of e.rests) if (["behavior","claim"].includes(w.get(id).kind)) add(w.get(id))
    } else throw Error("Choose a dossier, section, page, property or subject to review. Check "+e.address)
  }
  for (const id of ids.length ? ids : ["workspace"]) add(w.get(id))

  const pages = new Map<string,{rank:number,items:Entry[]}>(), read:Entry[] = []
  function include(e:Entry,rank:number) {
    const id = page(e), group = pages.get(id) ?? {rank,items:[]}
    group.rank = Math.min(group.rank,rank)
    group.items.push(e)
    pages.set(id,group)
  }
  for (const e of chosen) {
    if (!flags.unread && !flags.sample) { include(e,0); continue }
    if (judgments.readByReader(e.address)) read.push(e)
    else if (flags.unread) {
      const changed = w.reviews.has(e.address) && !judgments.get(e.address).review?.current
      const rank = priority.has(e.address) ? 0 : e.kind === "claim" ? 1 : 2
      include(e,rank+(changed ? 0 : 3))
    }
  }
  const sample = Number(flags.sample ?? 0)
  requireThat(Number.isSafeInteger(sample) && sample >= 0,"Choose a nonnegative whole number for --sample.")
  for (let n=0;n<sample && read.length;n++) include(read.splice(randomInt(read.length),1)[0],6)
  return [...pages.values()].sort((a,b) => a.rank-b.rank).map(g => g.items)
}

// Keep pages together. Never show the real wording again in a neighboring argument.
function groups(w:Workspace,pages:Entry[][],size:number) {
  const entries = pages.flat(), packets:Entry[][] = []
  for (let start=0;start<entries.length;) {
    let end = start+1
    while (end < entries.length && end-start < size && family(entries[end]) === family(entries[start])) end++
    // Measure the actual text, including shared lines only once. Leave room
    // for a reversal. A single long subject keeps all its cited lines.
    if (end-start > 1) {
      const {counts} = packetText(w,entries.slice(start,end),false)
      const over = counts.findIndex(n => n > 11996)
      if (over >= 0) end = start + Math.max(1,over)
    }
    if (end < entries.length && page(entries[end-1]) === page(entries[end])) {
      let boundary = end
      while (boundary > start && page(entries[boundary-1]) === page(entries[end])) boundary--
      if (boundary > start) end = boundary
    }
    packets.push(entries.slice(start,end))
    start = end
  }
  return packets
}

export function packet(w:Workspace,ids:string[],flags:Flags) {
  requireThat(flags.out && flags.key,"Give a packet folder with --out and a private file with --key.")
  const size = Number(flags.size ?? 22)
  requireThat(Number.isSafeInteger(size) && size > 0,"Choose a positive whole number for --size.")
  const batches = groups(w,select(w,ids,flags),size)
  const out = resolve(w.root,flags.out), key = resolve(w.root,flags.key)
  const outside = (folder:string,file:string) => requireThat(file !== folder && !file.startsWith(folder+sep),
    "Keep the key outside the packet folder.")
  outside(out,key)
  mkdirSync(out,{recursive:true})
  mkdirSync(dirname(key),{recursive:true})
  outside(realpathSync(out),realpathSync(dirname(key)))
  requireThat(!readdirSync(out).length,"Choose an empty packet folder.")
  const packets = batches.map((entries,i) => {
    const file = "packet-"+String(i+1).padStart(3,"0")+".md"
    const subjects = entries.map(e => e.address)
    const {markdown,mistake,comparison} = packetText(w,entries,entries.length >= 5 && entries[0].kind === "claim")
    return {file,subjects,comparison,mistake,markdown}
  })
  writeFileSync(key,pretty({packets:packets.map(({markdown,...row}) => row)}),{flag:"wx",mode:0o600})
  for (const p of packets) writeFileSync(resolve(out,p.file),p.markdown,{flag:"wx"})
  return {out,key,packets:packets.map(p => ({file:p.file,count:p.subjects.length}))}
}

function readKey(w:Workspace,path:string) {
  const data = json(readFileSync(resolve(w.root,path),"utf8"),path)
  record(data,"packets",path)
  requireThat(Array.isArray(data.packets),"Choose a packet key.")
  const keys = new Map<string,Key>()
  for (const p of data.packets) {
    record(p,"file subjects mistake comparison",path)
    text(p.file,"a packet name")
    text(p.comparison,"a packet comparison")
    requireThat(Array.isArray(p.subjects) && p.subjects.length,"List the subjects in the key.")
    if (p.mistake) {
      record(p.mistake,"subject original changed",path)
      requireThat(p.subjects.includes(p.mistake.subject) && p.mistake.original !== p.mistake.changed,
        "Check the changed claim in the key.")
      text(p.mistake.original,"the original words")
      text(p.mistake.changed,"the changed words")
    }
    for (const id of p.subjects) {
      text(id,"a subject in the key")
      requireThat(!keys.has(id),"Use each subject once in the key.")
      keys.set(id,p as Key)
    }
  }
  return keys
}

export function checkPackets(w:Workspace,path:string,answers:Reply[]) {
  const keys = readKey(w,path), replies = new Map<string,Reply>(), touched = new Set<Key>()
  for (const row of answers) {
    const key = keys.get(row.subject)
    requireThat(key,"The key has no subject "+row.subject+".")
    if (row.judgment === "object" || w.get(row.subject).kind !== "claim") text(row.because,"a reason for "+row.subject)
    touched.add(key)
    replies.set(row.subject,row)
  }
  const skipped:{file:string,reason:string}[] = [], withheld:(Mistake & {because:string})[] = []
  for (const p of touched) {
    const entries = p.subjects.map(id => w.get(id)), mistake = p.mistake
    requireThat(packetText(w,entries,mistake ?? false).comparison === p.comparison,
      "The comparison changed since "+p.file+" was written. Send a fresh packet.")
    if (!mistake) continue
    const reply = replies.get(mistake.subject)
    if (reply?.judgment !== "object") {
      skipped.push({file:p.file,reason:"The reader missed the planted mistake. Nothing from this packet will be signed."})
      for (const id of p.subjects) replies.delete(id)
    } else {
      replies.delete(mistake.subject)
      withheld.push({...mistake,because:reply.because!})
    }
  }
  return {rows:[...replies.values()],skipped,withheld}
}
