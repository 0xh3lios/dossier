import { useEffect, useId, useMemo, useRef, useState } from "react"
import { Search } from "lucide-react"
import { kinds, matches, type Index } from "./logic.ts"
import { record } from "./route.ts"
import { Popup, useSite } from "./ui.tsx"

type Hit = {address:string,title:string,kind:string,below?:string,href:string}
const names:Record<string,string> = {setting:"Setting",right:"Right",act:"Action",requirement:"Requirement"}

// Titles that hold the words come before addresses and descriptions that do.
export function hits(site:Index,query:string):Hit[] {
  if (!query.trim()) return []
  const dossier = (id:string) => site.dossierOf.get(id)?.title, all:(Hit & {rank:number})[] = []
  const add = (rank:number,kind:string,address:string,title:string,below?:string) => {
    const score = matches(query,title) ? 0 : matches(query,title,address,below) ? 1 : -1
    if (score >= 0) all.push({rank:rank+score*10+(title.toLowerCase().startsWith(query.toLowerCase().trim()) ? -5 : 0),kind,address,title,below,href:record(address)})
  }
  for (const d of site.dossiers) add(0,"Dossier",d.id,d.title,d.group)
  for (const p of site.properties) add(1,"Property",p.address,p.title,p.statement)
  for (const b of site.behaviors) add(2,"Behavior",b.address,b.title,dossier(b.dossier))
  for (const c of site.claims) add(3,"Claim",c.address,c.title,site.maps.behaviors.get(c.behavior)?.title)
  for (const a of site.assumptions) add(4,"Assumption",a.address,a.title,a.statement)
  for (const n of site.named) add(5,names[n.kind],n.address,n.title,dossier(n.dossier))
  for (const e of site.evidence) add(6,kinds[e.kind],e.address,e.title,dossier(e.dossier))
  return all.sort((a,b) => a.rank-b.rank).slice(0,60)
}

export function Finder({open,close}:{open:boolean,close:() => void}) {
  const site = useSite(), [query,set] = useState(""), [at,move] = useState(0), id = useId(), list = useRef<HTMLDivElement>(null)
  const found = useMemo(() => hits(site,query),[site,query])
  useEffect(() => move(0),[query])
  useEffect(() => { if (open) set("") },[open])
  useEffect(() => { list.current?.children[at]?.scrollIntoView({block:"nearest"}) },[at])
  const go = (h?:Hit) => { if (h) { location.hash = h.href; close() } }
  return <Popup title="Search" open={open} close={close} className="finder">
    <div className="finder-field"><Search size={17} aria-hidden/><input autoFocus value={query} placeholder="Behaviors, claims, properties, settings and evidence" role="combobox" aria-label="Search" aria-expanded={!!found.length}
      aria-controls={id} aria-activedescendant={found[at] && id+"-"+at} onChange={e => set(e.target.value)} onKeyDown={e => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); move(n => Math.max(0,Math.min(found.length-1,n+(e.key === "ArrowDown" ? 1 : -1)))) }
        if (e.key === "Enter") go(found[at])
      }}/></div>
    <div className="hits" role="listbox" id={id} ref={list} aria-label="Results">{found.map((h,i) => <a key={h.address} id={id+"-"+i} role="option" aria-selected={i === at} href={h.href} tabIndex={-1} onPointerMove={() => move(i)} onClick={close}>
      <span><strong>{h.title}</strong>{h.below && <small>{h.below}</small>}</span><span className="pill">{h.kind}</span></a>)}</div>
    {!!query.trim() && !found.length && <p className="soft pad">Nothing found for “{query}”.</p>}
  </Popup>
}
