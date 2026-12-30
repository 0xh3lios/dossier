import { useSyncExternalStore } from "react"

export type Options = Record<string,string | undefined>
export type Route = {view:string, rest:string, params:URLSearchParams}

export function url(view = "",rest = "",options:Options = {}) {
  const query = new URLSearchParams()
  for (const [k,v] of Object.entries(options)) if (v) query.set(k,v)
  const path = rest ? "/"+rest.split("/").map(encodeURIComponent).join("/") : ""
  return "#/"+view+path+(query.size ? "?"+query.toString().replaceAll("%2F","/") : "")
}
export const record = (address:string,options:Options = {}) => url("read",address,options)

export function parse(hash:string):Route {
  const [path,query] = hash.replace(/^#\/?/,"").split("?"), [view,...parts] = path.split("/")
  try { return {view,rest:parts.map(decodeURIComponent).join("/"),params:new URLSearchParams(query)} }
  catch { return {view:"invalid",rest:"",params:new URLSearchParams()} }
}
// A filter keeps its place in the address, so a table can be shared as it stands.
export function changed(route:Route,options:Options) {
  return url(route.view,route.rest,{...Object.fromEntries(route.params),...options})
}

const listen = (update:() => void) => {
  window.addEventListener("hashchange",update)
  return () => window.removeEventListener("hashchange",update)
}
let last = "", route = parse("")
function read() {
  const hash = globalThis.location?.hash ?? ""
  if (hash !== last) { last = hash; route = parse(hash) }
  return route
}
export const useRoute = () => useSyncExternalStore(listen,read,read)
// Typing in a filter must not fill the history with one entry for each letter.
export function change(route:Route,options:Options,replace = false) {
  const next = changed(route,options)
  if (!replace) { location.hash = next; return }
  history.replaceState(history.state,"",next)
  window.dispatchEvent(new HashChangeEvent("hashchange"))
}
