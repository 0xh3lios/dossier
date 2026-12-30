import type { ReactNode } from "react"
import { record } from "./route.ts"
import { Outside, useSite } from "./ui.tsx"

// A text can outlive the evidence behind it. The mark beside the link always tells what stands now.
function RecordLink({id,label}:{id:string,label:string}) {
  const {maps} = useSite(), open = (maps.claims.get(id) ?? maps.properties.get(id) ?? maps.evidence.get(id))?.is === "open"
  return <><a className="link" href={record(id)}>{label}</a>{open && <span className="open-mark" title="Something is still missing behind this">open</span>}</>
}

// Written text can name a record or a page on the web, and mark a word. It never becomes HTML.
export function inline(text:string):ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/).map((s,i) => {
    if (s.startsWith("`") && s.length > 2) return <code key={i}>{s.slice(1,-1)}</code>
    if (s.startsWith("**") && s.length > 4) return <strong key={i}>{s.slice(2,-2)}</strong>
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(s)
    if (!link) return s
    const [,label,target] = link
    if (/^https:\/\//.test(target)) return <Outside key={i} href={target}>{label}</Outside>
    if (/^#\/behaviors\/[\w/-]+$/.test(target)) return <a className="link" key={i} href={target}>{label}</a>
    return /^[\w@./-]+$/.test(target) ? <RecordLink key={i} id={target} label={label}/> : label
  })
}
export function Prose({text}:{text:string}) {
  return <>{text.split(/\n\s*\n/).map((p,i) => <p key={i}>{inline(p)}</p>)}</>
}
// Inside a link another link has no place. Keep the words.
export const plain = (text:string) => text.replace(/\[([^\]]+)\]\([^)\s]+\)/g,"$1").replace(/`([^`]+)`|\*\*([^*]+)\*\*/g,"$1$2")
