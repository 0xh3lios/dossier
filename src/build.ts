// Write a site that needs no server. The records stay as they are, and no other command looks at this folder.
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { randomUUID } from "node:crypto"
import { Answers } from "./answers.ts"
import { ask } from "./ask.ts"
import { catalog } from "./catalog.ts"
import { assemble, brief, guidance, type Part } from "./content.ts"
import { pretty, resolveFile } from "./files.ts"
import type { Directory, Page } from "./model.ts"
import { reader } from "./pages.ts"
import { passage } from "./passages.ts"
import { fileOf, key, placesOf } from "./places.ts"
import { requireThat } from "./schema.ts"
import type { Workspace } from "./workspace.ts"

const plugin = resolve(import.meta.dirname,"..")
const example = join(plugin,"examples/pool/dossiers/.build/content")
const message = (error:unknown) => error instanceof Error ? error.message : String(error)
// These are parts of other pages. Nobody opens them alone in a site.
const inside = ["workspace","sources","pin","receipt"]

// A reading holds every value that was asked. The answers made from it are what a site shows.
function slim(p:Page):Page {
  const {workflow:_,...rest} = p, open = (id:string) => !id.startsWith("receipts/") && !id.startsWith("sources")
  const page:Page = {...rest,restsOn:p.restsOn.filter(open),usedBy:p.usedBy.filter(open),refs:Object.fromEntries(Object.entries(p.refs).filter(([id]) => open(id)))}
  // The hash of every input is needed to judge a result. A visitor reads the judgment.
  if (p.last) page.last = {...p.last,inputs:[],...p.last.setup && {setup:{...p.last.setup,cases:[]}}}
  if (p.kind === "rule" && p.project) {
    const {sanity:_sanity,dependencies:_dependencies,places:_places,...project} = p.project
    return {...page,files:[project.source,project.spec],project:{...project,sanity:[]}}
  }
  if (p.kind === "reading") {
    const {id,kind,base,networks,omissions,plan} = p.record
    return {...page,restsOn:[],files:[],refs:{},record:{id,kind,networks,...base && {base},...omissions && {omissions},...plan && {plan}}}
  }
  return page
}

export async function build(w:Workspace,flags:Record<string,string>) {
  const folder = flags.out ? resolve(flags.out) : resolveFile(w.root,"dossiers/.build")
  if (flags.part) return part(w,flags.part,folder)
  requireThat(folder !== w.root && folder !== resolve("."),"Choose a folder of its own with --out")
  const site = join(folder,"site"), made = "data/catalog.js"
  requireThat(!existsSync(site) || existsSync(join(site,made)),"Move the folder "+site+" away. It was not made by dossier build.")
  requireThat(!lstatSync(folder,{throwIfNoEntry:false})?.isSymbolicLink(),"Replace the link with a folder at "+folder)

  // Everything here is private to this computer until somebody changes this file.
  mkdirSync(join(folder,"content"),{recursive:true})
  if (!existsSync(join(folder,".gitignore"))) writeFileSync(join(folder,".gitignore"),"*\n")

  const answers = new Answers(w), views = reader(w,answers)
  const {catalog:rows,parts,unplaced} = assemble(catalog(w,answers,views.chain),w,id => answers.judgments.get(id),folder,!flags.defaults)
  const left:{what:string,why:string}[] = []
  const files = new Map<string,Record<string,unknown>>()
  const put = (command:string,args:string[],value:unknown,options:Record<string,string> = {},file = fileOf(command,args,options)) => {
    if (!files.has(file)) files.set(file,Object.create(null))
    files.get(file)![key(command,args,options)] = value
  }

  const code = new Map<string,unknown>()
  for (const {address,kind} of w.entries.values()) if (!inside.includes(kind)) {
    let page:Page
    try { page = views.page(address) }
    catch (error) { left.push({what:address,why:message(error)}); continue }
    const file = fileOf("page",[address])
    put("page",[address],slim(page))
    if (kind === "dossier") for (const tab of ["evidence"]) put("page",[address],slim(views.page(address,tab)),{tab})
    if (!flags["without-code"]) for (const place of kind === "reading" ? [] : placesOf(page)) {
      if (!code.has(place)) {
        try { code.set(place,passage(w,place)) }
        catch (error) { code.set(place,undefined); left.push({what:place,why:message(error)}) }
      }
      if (code.get(place)) put("code",[place],code.get(place),{},file)
    }
  }

  // Questions about people need the whole reading. Answer the ones that a page of the site can ask.
  const latest = views.chain.find(r => r.kind === "observed")?.address ?? views.chain[0]?.address
  put("directory",[],views.directory(),{})
  for (const {address:reading,base} of views.chain) {
    put("directory",[],views.directory(reading),{reading})
    for (const args of base && w.readings.has(base) ? [["setup",reading],["diff",base,reading]] : [["setup",reading]]) {
      // These two run the tests of the project's requirements.
      try { put("ask",args,await ask(w,args,{})) }
      catch (error) { left.push({what:args.join(" "),why:message(error)}) }
    }
  }
  if (latest) {
    const d:Directory = views.directory(latest), known = new Set(d.accounts.map(a => a.id))
    const wanted = new Set([...d.people.flatMap(p => [...p.accounts,...p.right ? [p.right] : []]),
      ...[...files.values()].flatMap(f => Object.values(f)).flatMap(v => (v as Page).answer?.rows.flatMap(r => r.account ?? []) ?? [])])
    for (const id of wanted) if (known.has(id) || w.entries.has(id)) for (const question of ["what","stop","people"]) {
      try { put("ask",[question,id],await ask(w,[question,id],{reading:latest}),{reading:latest}) }
      catch (error) { left.push({what:question+" "+id,why:message(error)}) }
    }
  }

  // A published page must not tell where the project stands on this computer.
  const clean = (text:string) => [w.root+"/",resolve(w.root)+"/"].reduce((t,path) => t.replaceAll(path,""),text).replaceAll(homedir(),"~")
  const next = site+"-"+randomUUID()
  try {
    const write = (name:string,text:string) => { mkdirSync(dirname(join(next,name)),{recursive:true}); writeFileSync(join(next,name),text) }
    for (const name of ["app.js","style.css","inter.woff2","inter-LICENSE"]) { mkdirSync(next,{recursive:true}); copyFileSync(join(plugin,"explorer",name),join(next,name)) }
    const page = readFileSync(join(plugin,"explorer/index.html"),"utf8"), escaped = rows.title.replace(/[&<>"]/g,c => "&#"+c.charCodeAt(0)+";")
    write("index.html",page.replace(/<title>.*?<\/title>/,() => "<title>"+escaped+"</title>").replace(/( *)<script/,(all,space) => space+'<script defer src="./data/catalog.js"></script>\n'+all))
    // Scripts load from a folder on disk too. A page that fetches data would need a server.
    write(made,clean("globalThis.dossierSite="+JSON.stringify({catalog:rows,files:[...files.keys()].sort()})+";\n"))
    for (const [name,data] of files) write("data/"+name+".js",clean("dossierSite.add("+JSON.stringify(name)+","+JSON.stringify(data)+");\n"))
    if (existsSync(site)) rmSync(site,{recursive:true})
    renameSync(next,site)
  } finally { rmSync(next,{recursive:true,force:true}) }

  const count = (state:Part["state"]) => parts.filter(p => p.state === state).length
  const list = join(folder,"parts.json"), waiting = parts.filter(p => p.state !== "filled")
  writeFileSync(list,pretty({
    next:!waiting.length ? "Every part is written and fits its records." : "Ask for one part with dossier build --part <id>. It gives the records behind it and what to write."+
      (parts.find(p => p.kind === "outline")!.state === "empty" ? " To change the order of the site, begin with outline, because the other parts follow it." : ""),
    ...unplaced.length && {unplaced},
    parts:parts.map(({behaviors,...p}) => ({...p,behaviors:behaviors.length}))
  }))
  return {folder,open:join(site,"index.html"),list,title:rows.title,systems:rows.systems.length,behaviors:rows.behaviors.length,
    parts:{total:parts.length,filled:count("filled"),empty:count("empty"),check:count("check"),broken:count("broken")},
    attention:parts.filter(p => p.reasons.length).map(({file,state,reasons}) => ({file,state,reasons})),
    problems:w.mistakes.length,left}
}

// Answer for one part without writing anything. The same call checks the file after an edit.
function part(w:Workspace,wanted:string,folder:string) {
  const answers = new Answers(w), judge = (id:string) => answers.judgments.get(id), base = catalog(w,answers,[])
  const {parts} = assemble(base,w,judge,folder), word = wanted.toLowerCase()
  const exact = parts.filter(p => p.id === wanted || p.file === wanted), owned = parts.filter(p => p.kind === "topic" && p.dossiers.includes(wanted))
  const found = exact.length ? exact : owned.length ? owned : parts.filter(p => (p.id+" "+p.title).toLowerCase().includes(word))
  requireThat(found.length,"No part matches "+wanted+". See parts.json in "+folder+" for the list.")
  if (found.length > 1) return {matches:found.map(({id,title,state,behaviors}) => ({id,title,state,behaviors:behaviors.length}))}
  const [p] = found, sample = () => { try { return JSON.parse(readFileSync(join(example,guidance[p.kind].example),"utf8")) } catch { return null } }
  return {...brief(p,base,w,judge,folder),example:sample()}
}
