import { createContext, useContext, useState, type ReactNode } from "react"
import { Button, Dialog, Heading, Input, Label, Modal, ModalOverlay, SearchField, Tooltip, TooltipTrigger } from "react-aria-components"
import { ArrowUpRight, Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, CircleX, Copy, Search, X, type LucideIcon } from "lucide-react"
import type { Passage, Reader, Standing } from "../src/model.ts"
import { available, useData } from "./data.ts"
import { paint, readers, reasonLine, states, type Index } from "./logic.ts"
import { record, useRoute } from "./route.ts"

export const Site = createContext<Index | undefined>(undefined)
export const useSite = () => useContext(Site)!

export function date(value:string) {
  return new Date(value).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})
}
export function Time({value}:{value:string}) {
  return <time dateTime={value} title={value}>{date(value)}</time>
}

export function IconButton({title,icon:Icon,onPress,size = 17,className = ""}:{title:string,icon:LucideIcon,onPress:() => void,size?:number,className?:string}) {
  return <TooltipTrigger delay={450}>
    <Button aria-label={title} className={"icon-button "+className} onPress={onPress}><Icon size={size}/></Button>
    <Tooltip className="tooltip">{title}</Tooltip>
  </TooltipTrigger>
}

export function CopyButton({value,what}:{value:string,what:string}) {
  const [state,set] = useState("")
  return <Button className="icon-button copy" aria-label={state || "Copy "+what} onPress={async () => {
    try { await navigator.clipboard.writeText(value); set("Copied") } catch { set("Copying is not allowed here") }
    setTimeout(() => set(""),1700)
  }}>{state === "Copied" ? <Check size={13}/> : <Copy size={13}/>}<span className="sr-only" role="status">{state}</span></Button>
}
export function Command({text}:{text:string}) {
  return <div className="command"><code>{text}</code><CopyButton value={text} what="command"/></div>
}

export function Popup({title,open,close,children,className = ""}:{title:string,open:boolean,close:() => void,children:ReactNode,className?:string}) {
  return <ModalOverlay className="overlay" isOpen={open} isDismissable onOpenChange={v => { if (!v) close() }}>
    <Modal className={"modal "+className}><Dialog aria-label={title}>
      <div className="modal-head"><Heading slot="title">{title}</Heading><IconButton title="Close" icon={X} onPress={close}/></div>
      {children}
    </Dialog></Modal>
  </ModalOverlay>
}

export function Filter({value,set,label}:{value:string,set:(v:string) => void,label:string}) {
  return <SearchField className="filter" value={value} onChange={set}>
    <Search size={15} aria-hidden/><Label className="sr-only">{label}</Label><Input placeholder={label}/>
    {value && <Button className="icon-button" aria-label="Clear"><X size={14}/></Button>}
  </SearchField>
}
type Item = {value:string,label:string,group?:string}
export function Choice({title,all,items,value,set}:{title:string,all:string,items:Item[],value:string,set:(v:string) => void}) {
  const groups = [...Map.groupBy(items,i => i.group)]
  const option = (i:Item) => <option key={i.value} value={i.value}>{i.label}</option>
  return <span className={value ? "choice picked" : "choice"}>
    <select aria-label={title} title={title} value={value} onChange={e => set(e.target.value)}>
      <option value="">{all}</option>
      {groups.map(([name,list]) => name ? <optgroup key={name} label={name}>{list.map(option)}</optgroup> : list.map(option))}
    </select><ChevronDown size={14} aria-hidden/>
  </span>
}

export function State({value}:{value:string}) {
  const Icon = value === "violated" ? CircleX : value === "open" ? CircleAlert : CircleCheck
  return <span className={"state state-"+value}><Icon size={13} aria-hidden/>{states[value] ?? value}</span>
}
export const ReaderMark = ({value}:{value:Reader}) => <span className={"reader reader-"+value}>{readers[value]}</span>
export const Pill = ({children}:{children:ReactNode}) => <span className="pill">{children}</span>

export function Notes({items,title}:{items?:ReactNode[],title?:string}) {
  if (!items?.length) return null
  return <>{title && <h4>{title}</h4>}{items.length === 1 ? <p>{items[0]}</p> : <ul className="notes">{items.map((x,i) => <li key={i}>{x}</li>)}</ul>}</>
}
export function Facts({rows}:{rows:[string,ReactNode][]}) {
  const shown = rows.filter(([,v]) => v != null && v !== "" && v !== false)
  return shown.length ? <dl className="facts">{shown.map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : null
}
export function Fold({title,children,open = false,count}:{title:ReactNode,children:() => ReactNode,open?:boolean,count?:number}) {
  const [now,set] = useState(open)
  return <details className="fold" open={now} onToggle={e => { if (e.target === e.currentTarget) set(e.currentTarget.open) }}>
    <summary><ChevronRight size={14} aria-hidden/><span>{title}{count !== undefined && <span className="number">{count}</span>}</span></summary>
    {now && <div className="fold-body">{children()}</div>}
  </details>
}

// What a second person thinks, and why something is still open.
export function Judgment({standing:s,quiet = false}:{standing?:Standing,quiet?:boolean}) {
  if (!s) return null
  const r = s.review, line = reasonLine(s.reasons)
  return <>
    {!!s.reasons.length && <div className="notice">{s.reasons.length === 1 && line === s.reasons[0] ? line : <Fold title={line}>{() => <Notes items={s.reasons}/>}</Fold>}</div>}
    {r ? <p className="review">{r.as === "reader" ? "A second reader" : "The author"} {r.judgment === "object" ? "objected" : "accepted this"} on <Time value={r.time}/>.
      {!r.current && " Something has changed since."}{r.because && " "+r.because}</p> :
      !quiet && <p className="review">No second reader has compared these words with what they rest on.</p>}
  </>
}

export function Ref({id,children}:{id:string,children?:ReactNode}) {
  const site = useSite()
  return <a className="link" href={record(id)} title={id}>{children ?? site.titleOf(id) ?? id}</a>
}
export function Outside({href,children}:{href:string,children:ReactNode}) {
  return <a className="link" href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight size={12} aria-hidden/></a>
}

export const fileName = (place:string) => {
  const [path,range] = place.split(/#|::/)
  const name = path.split("/").at(-1)!, lines = range?.match(/^L(\d+)(?:-L(\d+))?$/)
  return name+(lines ? lines[2] && lines[2] !== lines[1] ? ", lines "+lines[1]+" to "+lines[2] : ", line "+lines[1] : range ? ", "+range : "")
}
// A pinned file is public at one commit. A file of the project has a path to copy.
function Origin({place,shown}:{place:string,shown?:Passage}) {
  // A citation can name a test by its first line. Once the code is here, say where it ends.
  const title = fileName(shown && /#L\d+$/.test(place) ? place.replace(/#.*/,"#L"+shown.start+"-L"+shown.end) : place), {pins} = useSite(), [path,range] = place.split(/#|::/), pin = path.startsWith("@") ? pins[path.slice(1,path.indexOf("/"))] : undefined
  if (pin && /^https:\/\/github\.com\//.test(pin.repository))
    return <Outside href={pin.repository.replace(/\.git$/,"")+"/blob/"+pin.commit+"/"+path.slice(path.indexOf("/")+1)+(/^L\d/.test(range ?? "") ? "#"+range : "")}>{title}</Outside>
  return <><span title={path}>{title}</span><CopyButton value={path} what="path"/></>
}
export function Code({place}:{place:string}) {
  const {value,error} = useData<Passage>("code",[place])
  return <figure className="code">
    <figcaption><Origin place={place} shown={value}/></figcaption>
    {error ? <p className="soft">{error}</p> : !value ? <p className="soft" role="status">Loading…</p> : <>
      <div className="code-lines" tabIndex={0} role="region" aria-label={fileName(place)}>
        <pre className="gutter" aria-hidden>{value.lines.map((_,i) => value.start+i).join("\n")}</pre>
        <pre>{paint(value.lines.join("\n"),place.split(/#|::/)[0]).map((t,i) => t.kind ? <span key={i} className={"t-"+t.kind}>{t.text}</span> : t.text)}</pre>
      </div>
      {value.end-value.start+1 > value.lines.length && <small>{value.end-value.start+1-value.lines.length} more lines in the file</small>}
    </>}
  </figure>
}
// A site brings only the code that its pages cite. Name the other files and leave it at that.
export function Files({items}:{items:(string | undefined)[]}) {
  const list = [...new Set(items)].filter(f => !!f) as string[]
  return <div className="files">{list.map(f => available(f) ? <Fold key={f} title={<span title={f}>{fileName(f)}</span>}>{() => <Code place={f}/>}</Fold> :
    <div className="file" key={f}><code>{f}</code><CopyButton value={f} what="path"/></div>)}</div>
}

export function Empty({children = "Nothing matches these filters."}:{children?:ReactNode}) {
  return <div className="empty">{children}</div>
}
export function Wait({error}:{error?:string}) {
  return error ? <div className="notice" role="alert">{error}</div> : <p className="soft" role="status">Loading…</p>
}
export function Head({title,children,count,action}:{title:ReactNode,children?:ReactNode,count?:string,action?:ReactNode}) {
  return <header className="head"><div className="head-line"><h1>{title}</h1>{count && <span className="number">{count}</span>}{action && <div className="push">{action}</div>}</div>
    {children && <div className="lead">{children}</div>}</header>
}
export function Tabs({items,label}:{items:{href:string,title:string,count?:string,current:boolean}[],label:string}) {
  return <nav className="tabs" aria-label={label}>{items.map(t => <a key={t.href} href={t.href} aria-current={t.current ? "page" : undefined}>{t.title}{t.count && <span className="number">{t.count}</span>}</a>)}</nav>
}
export function Row({href,title,text,tail,icon:Icon}:{href:string,title:ReactNode,text?:ReactNode,tail?:ReactNode,icon?:LucideIcon}) {
  return <a className="row" href={href}>{Icon && <Icon size={16} aria-hidden/>}<span className="row-text"><strong>{title}</strong>{text && <span>{text}</span>}</span>{tail}<ChevronRight size={15} aria-hidden/></a>
}
export function useParam(key:string) { return useRoute().params.get(key) ?? "" }
