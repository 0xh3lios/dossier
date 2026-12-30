import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Button } from "react-aria-components"
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronsUpDown } from "lucide-react"
import { count, press, select, sorted, type Facet } from "./logic.ts"
import { change, useRoute } from "./route.ts"
import { Choice, Empty, Filter } from "./ui.tsx"

export type Column<T> = {
  id:string, title:string, cell:(row:T) => ReactNode, by?:(row:T) => string | number, first?:"up" | "down", width?:string, number?:boolean
}
const chunk = 80
// On a phone the whole page scrolls. Elsewhere only the rows do.
const scrolls = (pane:HTMLElement) => getComputedStyle(pane).overflowY !== "visible"

// One table for every list. Its filters, order and open row stand in the address. Rows are added while somebody scrolls.
export function Table<T>({rows,columns,facets = [],text,id,name,noun,search,detail,href,above}:{
  rows:T[], columns:Column<T>[], facets?:Facet<T>[], text:(row:T) => (string | undefined)[], id:(row:T) => string,
  name:string, noun:[string,string], search?:string, detail?:(row:T) => ReactNode, href?:(row:T) => string, above?:ReactNode
}) {
  const route = useRoute(), {params} = route, query = params.toString()
  const order = params.get("sort") ?? "", open = detail ? params.get("row") ?? "" : ""
  const {rows:found,choices} = useMemo(() => select(rows,facets,k => params.get(k) ?? "",text),[rows,query])
  const list = useMemo(() => sorted(found,Object.fromEntries(columns.flatMap(c => c.by ? [[c.id,c.by]] : [])),order),[found,order])
  const at = open ? list.findIndex(r => id(r) === open) : -1
  const [limit,more] = useState(chunk), pane = useRef<HTMLDivElement>(null), end = useRef<HTMLDivElement>(null)
  const filters = JSON.stringify([route.view,route.rest,params.get("q"),...facets.map(f => params.get(f.id)),order])
  useEffect(() => { more(Math.max(chunk,at+20)); if (at < 0) pane.current?.scrollTo(0,0) },[filters])
  const shown = list.slice(0,Math.max(limit,at+1))
  useEffect(() => {
    if (!end.current || shown.length >= list.length) return
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) more(n => n+chunk) },{root:pane.current && scrolls(pane.current) ? pane.current : null,rootMargin:"600px"})
    watch.observe(end.current)
    return () => watch.disconnect()
  },[shown.length,list.length])
  useEffect(() => {
    // A link can lead to a row far down. A row that was just pressed stays where it is.
    const row = pane.current?.querySelector("tr.open"), box = pane.current?.getBoundingClientRect()
    if (!row || !box) return
    if (!scrolls(pane.current!)) {
      const {top} = row.getBoundingClientRect()
      if (top < 0 || top > innerHeight-120) row.scrollIntoView({block:"start"})
      return
    }
    const top = row.getBoundingClientRect().top-box.top
    if (top < 30 || top > box.height-120) pane.current!.scrollTop += top-60
  },[open])
  const set = (key:string) => (value:string) => change(route,{[key]:value,row:""},true)
  const active = facets.some(f => params.get(f.id)) || !!params.get("q")
  return <>
    <div className="filters">
      <Filter value={params.get("q") ?? ""} set={set("q")} label={search ?? "Filter "+noun[1]}/>
      {choices.filter(c => c.items.length > 1 || params.get(c.facet.id)).map(({facet:f,items}) => <Choice key={f.id} title={f.title} all={f.all} value={params.get(f.id) ?? ""} set={set(f.id)}
        items={items.map(i => ({value:i.value,label:i.label+" ("+count(i.count)+")",group:i.group}))}/>)}
      <span className="found" role="status">{found.length === rows.length ? count(rows.length)+" "+(rows.length === 1 ? noun[0] : noun[1]) : count(found.length)+" of "+count(rows.length)}</span>
      {active && <Button className="text-button" onPress={() => change(route,{q:"",row:"",...Object.fromEntries(facets.map(f => [f.id,""]))},true)}>Clear filters</Button>}
    </div>
    {above}
    <div className="table-pane" ref={pane}>
      {!list.length ? <Empty>{rows.length ? undefined : "No "+noun[1]+" recorded yet."}</Empty> : <table className="table" aria-label={name}>
        <colgroup>{columns.map(c => <col key={c.id} style={{width:c.width}}/>)}</colgroup>
        <thead><tr>{columns.map(c => {
          const up = order === c.id, down = order === "-"+c.id, Icon = up ? ArrowUp : down ? ArrowDown : ChevronsUpDown
          return <th key={c.id} scope="col" className={c.number ? "right" : undefined} aria-sort={up ? "ascending" : down ? "descending" : undefined}>
            {c.by ? <Button className={up || down ? "sort on" : "sort"} onPress={() => change(route,{sort:press(order,c.id,c.first ?? "up")},true)}>{c.title}<Icon size={12} aria-hidden/></Button> : c.title}</th>
        })}</tr></thead>
        <tbody>{shown.map(row => {
          const key = id(row), now = key === open, [first,...rest] = columns
          return <Fragment key={key}>
            <tr className={now ? "open" : undefined} onClick={e => {
              // The whole row reacts to a pointer. The button inside it serves the keyboard.
              if ((e.target as HTMLElement).closest("a,button") || getSelection()?.toString()) return
              if (detail) change(route,{row:now ? "" : key})
              else if (href) location.hash = href(row)
            }}>
              <td className="main-cell">{detail ? <Button className="row-toggle" aria-expanded={now} onPress={() => change(route,{row:now ? "" : key})}>
                {now ? <ChevronDown size={15} aria-hidden/> : <ChevronRight size={15} aria-hidden/>}<span>{first.cell(row)}</span></Button> :
                href ? <a className="row-toggle" href={href(row)}><span>{first.cell(row)}</span></a> : first.cell(row)}</td>
              {rest.map(c => <td key={c.id} data-label={c.title} className={c.number ? "right" : undefined}>{c.cell(row)}</td>)}
            </tr>
            {now && <tr className="detail"><td colSpan={columns.length}>{detail!(row)}</td></tr>}
          </Fragment>
        })}</tbody>
      </table>}
      <div ref={end} className="table-end">{shown.length < list.length && "Loading more…"}</div>
    </div>
  </>
}
