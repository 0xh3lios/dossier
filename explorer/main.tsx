import { Component, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { Button, Dialog, Menu, MenuItem, MenuTrigger, Modal, ModalOverlay, Popover } from "react-aria-components"
import { Check, ChevronRight, CircleHelp, Menu as Bars, Monitor, Moon, Search, Sun } from "lucide-react"
import type { Catalog } from "../src/model.ts"
import { Account, Authority } from "./authority.tsx"
import { Assumptions, Bench, Properties } from "./bench.tsx"
import { live, useData, watch } from "./data.ts"
import { Finder } from "./finder.tsx"
import { Guide, Outline, Overview, whereIs } from "./guide.tsx"
import { index, pageOf } from "./logic.ts"
import { RecordPage } from "./record.tsx"
import { record, url, useRoute, type Route } from "./route.ts"
import { Head, IconButton, Popup, Site, useSite, Wait } from "./ui.tsx"

// A reader starts with the guide. Somebody at work starts with the tables. Both have every page.
const reading = [["overview","Overview"],["behaviors","Behaviors"],["properties","Properties"],["assumptions","Assumptions"],["authority","Authority"]] as const
const tables = [["claims","Claims"],["evidence","Evidence"]] as const
const views = live ? [...tables,...reading] : [...reading,...tables]
const home = live ? "claims" : "overview"
const benches = ["claims","evidence","properties","assumptions","authority"]

const themes = {system:Monitor,light:Sun,dark:Moon}
type Theme = keyof typeof themes
function saved():Theme {
  try { const v = localStorage.getItem("dossier-theme")?.toLowerCase(); return v === "light" || v === "dark" ? v : "system" } catch { return "system" }
}
function ThemePicker() {
  const [theme,set] = useState<Theme>(saved), Icon = themes[theme]
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem("dossier-theme",theme) } catch { /* The choice lasts for this page. */ }
  },[theme])
  return <MenuTrigger><Button className="icon-button" aria-label="Appearance"><Icon size={17}/></Button><Popover className="popover" placement="bottom end">
    <Menu aria-label="Appearance" selectionMode="single" selectedKeys={[theme]} onAction={k => set(k as Theme)}>{Object.entries(themes).map(([k,I]) =>
      <MenuItem id={k} key={k} textValue={k}><I size={15}/>{k[0].toUpperCase()+k.slice(1)}{theme === k && <Check size={14}/>}</MenuItem>)}</Menu></Popover></MenuTrigger>
}

function current(route:Route) {
  if (route.view === "account") return "authority"
  if (route.view !== "read") return route.view || home
  const first = route.rest.split("/")
  if (first[0] === "properties" || first[0] === "assumptions") return first[0]
  if (first[0] === "requirements" || first[0] === "readings" || first[1] === "authority" || first[1] === "deployments") return "authority"
  return ["run","rule","proof","calculation","search","project"].includes(first[1]) ? "evidence" : "behaviors"
}

function Topbar({route,find,help,menu}:{route:Route,find:() => void,help:() => void,menu?:() => void}) {
  const site = useSite(), now = current(route)
  return <header className="topbar">
    {menu && <IconButton title="Open navigation" icon={Bars} onPress={menu} className="menu-button"/>}
    <a className="brand" href={url(home)}><svg viewBox="0 0 32 32" aria-hidden width="21" height="21" fill="currentColor"><path d="M2 2h13a14 14 0 1 1 0 28H2v-5h13a9 9 0 1 0 0-18H2z"/><path d="M2 10h13a6 6 0 1 1 0 12H2v-4h13a2 2 0 1 0 0-4H2z"/></svg><span>{site.title}</span></a>
    <nav aria-label="Main">{views.map(([id,title],i) => <a key={id} href={url(id)} aria-current={now === id ? "page" : undefined} className={i === (live ? tables : reading).length ? "apart" : undefined}>{title}</a>)}</nav>
    <div className="top-actions"><Button className="search-button" aria-label="Search" onPress={find}><Search size={15} aria-hidden/><span>Search</span><kbd>{/Mac/.test(navigator.platform) ? "⌘ K" : "Ctrl K"}</kbd></Button>
      <ThemePicker/><IconButton title="What the words mean" icon={CircleHelp} onPress={help}/></div>
  </header>
}

function Crumbs({route}:{route:Route}) {
  const site = useSite(), {system,topic} = whereIs(site,route), id = route.view === "read" ? pageOf(route.rest) : "", now = current(route)
  const owner = id.split("/")[0], steps:[string,string][] = []
  if (now === "behaviors") {
    steps.push([url("behaviors"),"Behaviors"])
    if (system) steps.push([url("behaviors",system.id),system.title])
    if (topic) steps.push([url("behaviors",system!.id+"/"+topic.id),topic.title])
    if (id && !topic && id !== owner && site.dossierOf.has(owner)) steps.push([record(owner),site.dossierOf.get(owner)!.title])
  } else if (now !== "overview") {
    steps.push([url(now),views.find(([v]) => v === now)?.[1] ?? "Start"])
    if (site.dossierOf.has(owner)) steps.push([record(owner),site.dossierOf.get(owner)!.title])
  }
  const last = steps.length && steps.at(-1)![0] === "#/"+route.view+(route.rest ? "/"+route.rest : "") ? steps.slice(0,-1) : steps
  return last.length ? <nav className="crumbs" aria-label="Location">{last.map(([href,title]) => <span key={href}><a href={href}>{title}</a><ChevronRight size={13} aria-hidden/></span>)}</nav> : <div className="crumbs"/>
}

function Help({open,close}:{open:boolean,close:() => void}) {
  const terms:[string,string][] = [["Claim","One sentence about the contracts that could be wrong. It names what shows it."],["Test","The contracts were run. It shows what happened in the cases that were tried."],
    ["Prover rule","A prover checked every call that the rule covers."],["Search","A model was searched for an order of steps that reaches an event. It speaks about the model until the steps are repeated on the contracts."],
    ["Calculation","A program worked out an exact number from saved inputs."],["Proof","A theorem holds for every value it allows."]]
  const marks:[string,string][] = [["Stands","The evidence is there and still fits the files."],["Open","Something is missing or has changed. The reasons say what."],["Holds","An accepted argument covers the whole property."],["Does not hold","An accepted argument shows how the property fails."],
    ["Read","Somebody who did not write the words compared them with what they rest on and accepted them. This can be a person or an agent."],["Changed since","The words or the evidence are no longer the ones that the second reader saw."],["Objected","The second reader disagreed, and nobody has answered yet."]]
  const list = (rows:[string,string][]) => <dl className="terms">{rows.map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  return <Popup title="What the words mean" open={open} close={close}><div className="help"><h3>What can show a claim</h3>{list(terms)}<h3>How far to trust it</h3>{list(marks)}
    <h3>Tables</h3><p>Press a column title to sort. Press it again to turn the order round, and once more to go back to the reading order. The address keeps your filters, so you can share what you see.</p></div></Popup>
}

class Boundary extends Component<{children:ReactNode},{failed?:string}> {
  state:{failed?:string} = {}
  static getDerivedStateFromError(error:unknown) { return {failed:error instanceof Error ? error.message : String(error)} }
  render() {
    return this.state.failed === undefined ? this.props.children : <><Head title="This page cannot be shown"><p>{this.state.failed}</p></Head><p><a className="link" href={url(home)}>Go back to the start</a></p></>
  }
}

function View({route}:{route:Route}) {
  switch (route.view || home) {
    case "overview": return <Overview/>
    case "behaviors": return <Guide route={route}/>
    case "properties": return <Properties/>
    case "assumptions": return <Assumptions/>
    case "authority": return <Authority/>
    case "claims": case "evidence": return <Bench/>
    case "account": return <Account id={route.rest}/>
    case "read": return <RecordPage address={route.rest}/>
    default: return <Head title="Not found"><p>There is no page at this address. <a className="link" href={url(home)}>Go to the start</a>.</p></Head>
  }
}

function Layout() {
  const site = useSite(), route = useRoute(), [open,show] = useState<"find" | "help" | "menu" | null>(null), main = useRef<HTMLElement>(null)
  const now = current(route), bench = benches.includes(route.view || home), guide = ["overview","behaviors"].includes(now), page = route.view === "read" ? pageOf(route.rest) : route.view+"/"+route.rest
  useLayoutEffect(() => {
    main.current?.scrollTo(0,0)
    show(null)
    const {system,topic} = whereIs(site,route)
    const title = route.view === "read" ? site.titleOf(pageOf(route.rest)) : route.view === "behaviors" && system ? (topic ?? system).title : route.view === "account" ? "Account" : views.find(([v]) => v === (route.view || home))?.[1]
    document.title = (title ? title+" · " : "")+site.title
  },[page])
  useEffect(() => {
    const key = (e:KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.matches("input,select,textarea")
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" || e.key === "/" && !typing) { e.preventDefault(); show("find") }
    }
    window.addEventListener("keydown",key)
    return () => window.removeEventListener("keydown",key)
  },[])
  return <><a className="skip" href="#main" onClick={e => { e.preventDefault(); main.current?.focus() }}>Skip to the page</a>
    <Topbar route={route} find={() => show("find")} help={() => show("help")} menu={() => show("menu")}/>
    <div className="body">{guide && <aside className="side"><Outline route={route}/></aside>}
      <main id="main" ref={main} tabIndex={-1} className={bench ? "wide" : undefined}><Boundary key={page}>{bench ? <View route={route}/> : <div className="page"><Crumbs route={route}/><View route={route}/></div>}</Boundary></main></div>
    <Finder open={open === "find"} close={() => show(null)}/><Help open={open === "help"} close={() => show(null)}/>
    <ModalOverlay className="overlay drawer-overlay" isOpen={open === "menu"} isDismissable onOpenChange={v => { if (!v) show(null) }}><Modal className="drawer"><Dialog aria-label="Navigation">
      <nav className="drawer-nav" aria-label="Main">{views.map(([id,title]) => <a key={id} href={url(id)} onClick={() => show(null)} aria-current={now === id ? "page" : undefined}>{title}</a>)}</nav><Outline route={route}/></Dialog></Modal></ModalOverlay>
  </>
}

function App() {
  const {value,error} = useData<Catalog>("catalog"), site = useMemo(() => value && index(value),[value])
  useEffect(watch,[])
  return site ? <Site.Provider value={site}><Layout/></Site.Provider> : <div className="page"><Wait error={error}/></div>
}
createRoot(document.getElementById("root")!).render(<App/>)
