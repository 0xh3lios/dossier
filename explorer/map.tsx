import { useState } from "react"
import type { System } from "../src/model.ts"
import { layers } from "./logic.ts"
import { record } from "./route.ts"
import { State, useSite } from "./ui.tsx"

const wide = 158, high = 50, across = 236, down = 78, most = 18

// Who asks whom. The same number stands on the line and beside its sentence, and the sentence leads to the behavior.
export function ContractMap({map}:{map:NonNullable<System["map"]>}) {
  const [on,set] = useState(-1), {maps} = useSite()
  // Several sentences about the same two contracts share one line.
  const pairs = [...Map.groupBy(map.connections,c => c.from+"\n"+c.to).values()], numbers = new Map(map.connections.map((c,i) => [c,i]))
  const columns = map.nodes.length <= most ? layers(map.nodes.map(n => n.id),map.connections) : [], tallest = Math.max(0,...columns.map(c => c.length))
  const at = new Map(columns.flatMap((c,x) => c.map((id,y) => [id,{x:x*across+4,y:(y+(tallest-c.length)/2)*down+4}] as const)))
  const width = columns.length*across-(across-wide)+8, height = tallest*down-(down-high)+8
  return <div className="map">
    {!!columns.length && <div className="map-pane"><svg viewBox={`0 0 ${width} ${height+18}`} style={{width,maxWidth:"100%"}} role="img" aria-label={"How "+map.nodes.map(n => n.label).join(", ")+" work together"}>
      <defs><marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1l6 3-6 3" fill="none" stroke="context-stroke" strokeWidth="1.4"/></marker></defs>
      {pairs.map(list => {
        const {from,to} = list[0], a = at.get(from)!, b = at.get(to)!, forward = b.x > a.x, same = a.x === b.x, active = list.some(c => numbers.get(c) === on)
        const [x1,y1] = same ? [a.x+wide/2,a.y+(b.y > a.y ? high : 0)] : [a.x+(forward ? wide : 0),a.y+high/2+(forward ? 0 : 9)]
        const [x2,y2] = same ? [b.x+wide/2,b.y+(b.y > a.y ? 0 : high)] : [b.x+(forward ? 0 : wide),b.y+high/2+(forward ? 0 : 9)], bend = same ? 0 : (x2-x1)/2
        const text = list.map(c => numbers.get(c)!+1).join(", "), mx = (x1+x2)/2, my = (y1+y2)/2, half = 5+text.length*3.4
        if (from === to) return null
        return <g key={from+to} className={active ? "edge on" : "edge"}><path d={`M${x1} ${y1}C${x1+bend} ${y1} ${x2-bend} ${y2} ${x2} ${y2}`} markerEnd="url(#arrow)"/>
          <rect x={mx-half} y={my-9} width={half*2} height="18" rx="9"/><text x={mx} y={my+4}>{text}</text></g>
      })}
      {map.nodes.map(n => { const p = at.get(n.id)!; return <g key={n.id} className="node"><rect x={p.x} y={p.y} width={wide} height={high} rx="7"/>
        <text x={p.x+wide/2} y={p.y+(n.role ? 22 : 30)}>{n.label.length > 23 ? n.label.slice(0,22)+"…" : n.label}<title>{n.label}</title></text>
        {n.role && <text className="role" x={p.x+wide/2} y={p.y+38}>{n.role}</text>}</g> })}
    </svg></div>}
    <ol className="connections">{map.connections.map((c,i) => {
      const label = (id:string) => map.nodes.find(n => n.id === id)?.label ?? id
      return <li key={i} onPointerEnter={() => set(i)} onPointerLeave={() => set(-1)} className={i === on ? "on" : undefined}>
        <span className="number">{i+1}</span><div><p><strong>{label(c.from)} → {label(c.to)}</strong> {c.title}</p>{c.when && <p className="soft">{c.when}</p>}
          {c.behavior && <a className="link" href={record(c.behavior)} onFocus={() => set(i)} onBlur={() => set(-1)}>Read the behavior</a>}{c.behavior && !!maps.behaviors.get(c.behavior)?.open && <> <State value="open"/></>}</div></li>
    })}</ol>
  </div>
}
