import { existsSync } from "node:fs"
import { dirname } from "node:path"
import { pretty, json, read, replace, resolveFile, version, write } from "./files.ts"
import { check, requireThat } from "./schema.ts"
import * as records from "./records.ts"
import { load } from "./workspace.ts"
import { forms } from "./handbook.ts"

// The function behind a requirement. It answers "not read" until somebody lists the cases.
const question = (name:string,item:string) => `export const ${name} = {
  // Which cases have to be asked? Take them from the records, before looking at any holder.
  // Each case has the account \`on\`, the right or setting \`item\` and, if it has an index, \`per\`.
  cases({authority,deployments}) {
    const expected = Object.values(deployments).flat().filter(d => d.contract === "${item.split(".")[0]}")
      .map(d => ({on:d.network + ":" + d.address,item:"${item}"}))
    return {expected,complete:false,missing:["Choose the cases in requirements.mjs and set complete to true"]}
  },
  // What does the reading say about one case? The result is "holds", "fails" or "not read". The note gives the reason.
  // The third argument asks a question, as in ask("who","${item}",{on}).
  test({on,item,per},reading,ask) {
    const found = reading.values.find(v => v.setting === item && v.on === on && v.per === per)
    if (!found) return {result:"not read",note:"Read this value."}
    return {result:found.value === "0" ? "fails" : "holds",note:"The value is " + found.value + "."}
  }
}
`

export function create(root:string,kind:string,address:string,flags:Record<string,string>) {
  const writes:{file:string,record?:any,text?:string,exists:boolean}[] = []
  const has = (file:string) => existsSync(resolveFile(root,file))
  const loadJson = (path:string) => json(read(root,path),path,true) as any
  const add = (file:string,record:any,update=false) => {
    const exists = has(file)
    requireThat(!exists || update,"Choose a new file. Already present at "+file)
    writes.push({file,record,exists})
  }
  const workspace = "dossiers/workspace.json"
  const save = () => {
    if (flags.save) for (const item of writes) (item.exists ? replace : write)(root,item.file,item.text ?? pretty(item.record))
    return {address,writes,saved:!!flags.save}
  }
  const lay = () => writes.push(...forms(root).map(f => ({...f,exists:false})))
  if (kind === "handbook") {
    lay()
    requireThat(writes.length,"All six workflows exist. Answer what dossier guide lists as open")
    return save()
  }
  const w = has(workspace) ? load(root) : undefined
  const config = w?.get("workspace").record ?? {version,collections:["dossiers"],groups:[],properties:[],assumptions:[]}
  const input = flags.input && loadJson(flags.input)
  const id = address.split("/").at(-1)!
  check("address",address,"New "+kind)
  requireThat(!w?.entries.has(address),"Choose a new address for "+address)
  if (input && ["behavior","search","requirement"].includes(kind))
    requireThat(input.id === id,"Match the input id to "+id)
  const first = {id:"first",title:flags.title ?? "Describe what changes",description:"Explain the caller and the effect.",
    claims:[{id:"effect",statement:"Specify the effect of this call.",gap:"Identify the implementation and add evidence.",evidence:[]}],
    sources:[flags.source ?? "src/Contract.sol"]}
  if (kind === "dossier") {
    check("owner",address,address)
    const folder = flags.collection ?? config.collections.find((p:string) => !p.includes("*"))
    requireThat(folder && config.collections.some((p:string) => {
      const parts = folder.split("/")
      return p.split("/").length === parts.length && p.split("/").every((v,i) => v === "*" || v === parts[i])
    }),"Select a declared collection with --collection")
    const path = folder+"/"+address
    const dossier = records.dossier(input?.dossier ?? {kind:"codebase",title:flags.title ?? address,summary:"Describe the main effect.",
      revision:flags.revision ?? "Identify the source revision.",scope:flags.scope ?? "Identify the calls covered.",sections:["overview"]},path+"/dossier.json")
    add(path+"/dossier.json",dossier)
    for (const section of dossier.sections) {
      const file = path+"/behaviors/"+section+".json"
      add(file,records.section(input?.sections?.[section] ?? {id:section,title:"First behavior",behaviors:[first]},file))
    }
    const all = (groups:any[]):any[] => groups.flatMap(g => [g,...all(g.groups ?? [])])
    const group = flags.group && all(config.groups).find(g => g.title === flags.group)
    if (group) (group.dossiers ??= []).push(address)
    else config.groups.push({title:flags.group ?? dossier.title,dossiers:[address]})
    add(workspace,records.workspace(config,workspace),true)
    if (!has("dossiers/sources.json")) add("dossiers/sources.json",{sources:{}})
    if (!w) lay()
  } else {
    requireThat(w,"Start with a dossier")
    if (kind === "behavior") {
      check("behaviorAddress",address,address)
      const section = w.get(dirname(address))
      section.record.behaviors.push(input ?? {...first,id})
      add(section.file,records.section(section.record,section.file),true)
    } else if (kind === "property") {
      check("propertyAddress",address,address)
      const file = "dossiers/"+address+".json"
      const p = records.property(input ?? {title:flags.title ?? id,statement:"Describe what someone can expect.",standing:"conjecture",
        scope:"Name the people and cases covered.",origin:{source:"Identify the source.",relation:"unknown",basis:"Check the origin."}},file)
      add(file,p)
      const group = flags.group ?? "questions"
      let topic = config.properties.find((t:any) => t.id === group)
      if (!topic) config.properties.push(topic = {id:group,title:"Open questions",summary:"Expectations to examine.",children:[]})
      topic.children.push(id)
      add(workspace,records.workspace(config,workspace),true)
    } else if (kind === "search") {
      check("searchAddress",address,address)
      const owner = w.get(address.split("/")[0])
      const file = owner.dir+"/searches.json"
      const searches = has(file) ? loadJson(file) : {searches:[]}
      searches.searches.push(input ?? {id,title:flags.title ?? id,question:"Can the selected event occur?",bounds:"Describe the finite choices.",
        spec:flags.source ?? owner.dir+"/spock/"+id+".spock",model:id.replaceAll("-","_"),
        looks_for:[{id:"goal",predicate:"World::done",event:"The operation completes.",value:true,expect:"possible"}],
        start:{kind:"made-up",description:"Describe the starting state."},steps:[{action:"World::choose",kind:"setup",does:"Choose the setup.",omits:[]}],
        replays:[]})
      add(file,records.searches(searches,file),true)
    } else if (kind === "requirement") {
      check("requirementAddress",address,address)
      const file = "dossiers/"+address+".json"
      if (input && flags.property) requireThat(input.property === flags.property,"Match the input property to --property")
      const property = flags.property ?? input?.property
      requireThat(property && w.get(property).kind === "property","Choose a property with --property")
      const made = records.requirement(input ?? {id,property,says:"State the required setup.",protects:"Name who relies on it.",
        ask:"requirements.mjs#"+id.replaceAll("-","_"),for:"List the expected cases."},file)
      add(file,made)
      const code = "dossiers/requirements.mjs", name = made.ask.split("#")[1], old = has(code) ? read(root,code) : ""
      if (!new RegExp("export (?:const|(?:async )?function) "+name+"\\b").test(old))
        writes.push({file:code,text:(old && old.trimEnd()+"\n\n")+question(name,[...w.index.settings.keys()][0] ?? "pool/Pool.limit"),exists:!!old})
    } else throw Error("Choose handbook, dossier, behavior, property, requirement or search")
  }
  return save()
}
