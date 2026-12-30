import { endOfBlock } from "./excerpts.ts"
import type { Passage } from "./model.ts"
import { sourceLines } from "./pages.ts"
import type { Workspace } from "./workspace.ts"

const longest = 160
const escaped = (name:string) => name.replace(/[^\w']/g,"\\$&")

// The lines a reader should see for one citation. A named theorem or a test runs to its end. A whole file is cut and says so.
export function passage(w:Workspace,ref:string):Passage {
  const [place,name] = ref.split("::"), [file,range] = place.split("#")
  const code = sourceLines(w,file), match = range?.match(/^L(\d+)(?:-L(\d+))?$/)
  if (range && !match) throw Error("Use a line range such as #L4-L9.")
  let start = Number(match?.[1] ?? 1), end = Number(match?.[2] ?? code.length)
  if (name) {
    const at = code.findIndex(line => RegExp("^\\s*(?:\\w+\\s+)*(?:theorem|lemma|def|function)\\s+(?:\\S+\\.)?"+escaped(name)+"(?![\\w'])").test(line))
    if (at < 0) throw Error("Cannot find "+name+" in "+file+".")
    start = at+1
    end = endOfBlock(code,at,file.endsWith(".lean"))
    while (end > start && !code[end-1].trim()) end--
  } else if (match && !match[2]) end = /\bfunction\b/.test(code[start-1] ?? "") ? endOfBlock(code,start-1,false) : start
  if (start < 1 || end < start || end > code.length) throw Error("The cited lines are outside the file.")
  return {ref,start,end,total:code.length,lines:code.slice(start-1,Math.min(end,start-1+longest))}
}
