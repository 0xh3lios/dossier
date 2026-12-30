// Two sources, one question. A server answers while somebody works. A built site keeps the same answers in files next to it.
import { useEffect, useSyncExternalStore } from "react"
import { fileOf, key } from "../src/places.ts"
import type { Catalog } from "../src/model.ts"

type Site = {catalog:Catalog, files:string[], add?:(name:string,data:Record<string,unknown>) => void}
const site = (globalThis as {dossierSite?:Site}).dossierSite
export const live = !site

const answers = new Map<string,unknown>(), files = new Map<string,Promise<void>>()
if (site) site.add = (_name,data) => { for (const [id,value] of Object.entries(data)) answers.set(id,value) }

// A script loads from a folder on disk as well. Fetching a file there would fail.
function file(name:string) {
  if (!site!.files.includes(name)) return Promise.resolve()
  if (!files.has(name)) files.set(name,new Promise((done,fail) => {
    const el = document.createElement("script")
    el.src = "./data/"+name+".js"
    el.onload = () => { el.remove(); done() }
    el.onerror = () => { el.remove(); files.delete(name); fail(Error("This part of the site did not load.")) }
    document.head.append(el)
  }))
  return files.get(name)!
}

async function get(id:string,command:string,args:string[],options:Record<string,string | undefined>) {
  if (site) {
    if (command === "catalog") return site.catalog
    if (command !== "code" && !answers.has(id)) await file(fileOf(command,args,options))
    if (!answers.has(id)) throw Error(command === "code" ? "This site leaves this code out." : "This site does not include that answer.")
    return answers.get(id)
  }
  const reply = await fetch("./api/"+id), data = await reply.json()
  if (!reply.ok || data.error) throw Error(data.error ?? "This answer is unavailable.")
  return data
}

type State = {epoch:number, value?:unknown, error?:string}
const store = new Map<string,State>(), listeners = new Set<() => void>()
let epoch = 0
const tell = () => { for (const f of listeners) f() }
const subscribe = (f:() => void) => { listeners.add(f); return () => { listeners.delete(f) } }

export function useData<T>(command:string,args:string[] = [],options:Record<string,string | undefined> = {}):{value?:T, error?:string} {
  const id = key(command,args,options)
  const at = () => epoch, saved = () => store.get(id)
  const now = useSyncExternalStore(subscribe,at,at), state = useSyncExternalStore(subscribe,saved,saved)
  useEffect(() => {
    if (store.get(id)?.epoch === now) return
    let current = true
    // The old answer stays on the page until the new one is here.
    get(id,command,args,options).then(value => ({value}),error => ({error:error instanceof Error ? error.message : String(error)})).then(result => {
      if (!current) return
      store.set(id,{epoch:now,...result})
      tell()
    })
    return () => { current = false }
  },[id,now])
  return (state ?? {}) as {value?:T, error?:string}
}

// Code in a site comes with the page that cites it. The server can read every listed file.
export const available = (place:string) => live || answers.has(key("code",[place]))

export function watch() {
  if (!live) return
  let version = ""
  const look = async () => {
    if (document.hidden) return
    try {
      const {version:next} = await (await fetch("./api/version")).json()
      if (version && next && next !== version) { epoch++; tell() }
      version = next || version
    } catch { /* The server has stopped. What is on the page stays. */ }
  }
  void look()
  const timer = setInterval(look,3000)
  document.addEventListener("visibilitychange",look)
  return () => { clearInterval(timer); document.removeEventListener("visibilitychange",look) }
}
