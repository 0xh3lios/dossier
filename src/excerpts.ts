import { sourceLines } from "./pages.ts"
import type { Entry, Workspace } from "./workspace.ts"
import type { Search } from "./records/searches.ts"
import type { Claim, Use } from "./records/section.ts"

// Read only declared inputs. A location in prose can narrow that set, never add to it.
type Lines = string[] | string
export function excerpts(w:Workspace) {
  const cache = new Map<string,Lines>()
  const shown = new Map<string,number>()
  const printed = new Map<string,Map<number,number>>()
  function lines(file:string):Lines {
    if (!cache.has(file)) {
      try { cache.set(file,sourceLines(w,file)) }
      catch (error) { cache.set(file,error instanceof Error ? error.message : String(error)) }
    }
    return cache.get(file)!
  }

  function show(ref:string) {
    const [file,range] = ref.split("#"), code = lines(file)
    const key = typeof code === "string" ? file : ref
    if (shown.has(key)) return "See excerpt "+shown.get(key)+(key === ref ? "." : " for `"+ref+"`.")
    const n = shown.size+1
    shown.set(key,n)
    const title = "**Excerpt "+n+"** · `"+ref+"`"
    if (typeof code === "string") return title+"\n\nUnavailable. "+code
    const [first,last=first] = range ? range.slice(1).split("-L").map(Number) : [1,code.length]
    if (!first || first > last || last > code.length) return title+"\n\nThe cited lines are outside the file."
    // Only a whole file with no named place gets a preview. Never truncate
    // a cited range, a named test, its assertion helper or a rule.
    const preview = !range && code.length > 40
    const seen = printed.get(file) ?? new Map<number,number>()
    printed.set(file,seen)
    const body:string[] = []
    for (let i=first;i<=last;i++) {
      if (preview && i === 13) {
        body.push("     … lines "+i+" to "+(last-8)+" omitted …")
        i = last-7
      }
      const earlier = seen.get(i)
      if (earlier) {
        const start = i
        while (i < last && seen.get(i+1) === earlier && !(preview && i === 12)) i++
        body.push("     "+start+(i === start ? "" : " to "+i)+" in excerpt "+earlier)
        continue
      }
      const line = code[i-1]
      if (!range && line.length > 360) {
        body.push(String(i).padStart(5)+"  "+line.slice(0,350)+" …")
        continue
      }
      seen.set(i,n)
      body.push(String(i).padStart(5)+"  "+line)
    }
    const cut = preview || !range && code.some(line => line.length > 360)
    return title+(cut ? " · Cut for length." : "")+"\n\n    "+body.join("\n    ")
  }

  // A page can cover many tests and many contracts. Keep its source list,
  // but quote only short background or code a selected claim points to.
  function context(sources:string[],claims:Claim[]) {
    const refs = sources.filter(s => s.includes("#"))
    const mentioned = claims.flatMap(c => [c.statement,c.when,c.exception,c.consequence,
      ...c.evidence.flatMap(u => [u.at,u.shows])]).join(" ")
    const quoteAll = refs.length === 1 || claims.some(c => !c.evidence.length) || refs.reduce((n,ref) => {
      const [first,last=first] = ref.split("#L")[1].split("-L").map(Number)
      return n+last-first+1
    },0) <= 30
    const more:string[] = [], text:string[] = []
    for (const ref of refs) {
      const [file,range] = ref.split("#")
      const code = lines(file)
      const [first,last=first] = range.slice(1).split("-L").map(Number)
      if (quoteAll || first === last || mentioned.includes(file.split("/").at(-1)!) ||
          typeof code === "string" || last > code.length) text.push(show(ref))
      else more.push("`"+ref+"`")
    }
    if (more.length) text.push("**Other page sources** "+more.join(", "))
    return text
  }

  function locate(e:Entry,use:Use,statement:string) {
    const r = e.record
    if (e.kind === "rule") return show(w.get(e.owner+"/project/"+e.address.split("/")[2]).record.spec+"#"+r.lines)
    const files:string[] = r.files ?? [...e.files]
    const at = use.at ?? "", refs = new Set<string>()
    const matchFile = (name:string) => files.filter(file => file === name || file.endsWith("/"+name))
    for (const m of (at+" "+use.shows).matchAll(/([\w@./-]+\.\w+)(?: lines? |#L|:| · L)(\d+)(?:(?: to |[-–]L?)(\d+))?/g)) {
      const found = matchFile(m[1])
      if (found.length === 1) refs.add(found[0]+"#L"+m[2]+(m[3] ? "-L"+m[3] : ""))
    }
    const named = at.match(/^(\S+\.\w+) · /)?.[1]
    // Some citations put the function name between the file and the lines.
    if (named && matchFile(named).length === 1) {
      for (const m of at.matchAll(/\blines? (\d+)(?:(?: to |[-–]L?)(\d+))?/g))
        refs.add(matchFile(named)[0]+"#L"+m[1]+(m[2] ? "-L"+m[2] : ""))
    }
    const tests = new Set((at+" "+use.shows).match(/\b(?:test|invariant|check)(?:[A-Z_0-9]\w*)\b/g))
    if (e.kind === "search") {
      const s:Search = e.record, code = lines(s.spec)
      if (typeof code !== "string" && code.length <= 100 && !s.extension) return show(s.spec+"#L1-L"+code.length)
      for (const ref of [s.start.init,...s.steps.map(step => step.action),...s.looks_for.map(t => t.predicate)])
        if (ref) tests.add(ref.split("::").at(-1)!)
    }
    const selected = named ? matchFile(named) : files
    if (named && !refs.size) {
      const members = at.split(" · ")[1].split(/,\s*(?:and )?| and /)
      for (const member of members) if (/^\w+(?:\(\))?$/.test(member)) tests.add(member.replace("()",""))
    }
    const declaration = r.declaration?.split(".").at(-1)
    const candidates = files.filter(f => f.endsWith(".t.sol"))
    const likely:{score:number,range:string}[] = []
    const terms = (s:string) => new Set(s.replace(/([a-z])([A-Z])/g,"$1 $2").toLowerCase().match(/[a-z]{4,}|\d+/g))
    const words = terms(statement+" "+use.shows)
    const matches = new Map<string,string[]>()
    for (const file of selected) {
      if (!(tests.size || declaration || r.model || candidates.includes(file)) || !/\.(?:sol|[cm]?js|ts|spock|lean)$/.test(file)) continue
      const code = lines(file)
      if (typeof code === "string") continue
      for (let i=0;i<code.length;i++) {
        const m = /^\s*(?:(?:export|private|async|public|noncomputable)\s+)*(function|theorem|lemma|model|action|fn)\s+([\w.]+)/.exec(code[i])
        if (!m) continue
        const name = m[2].split(".").at(-1)!
        const exact = tests.has(name) || name === declaration || m[1] === "model" && name === r.model
        if (!exact && (refs.size || tests.size || !/^(test|invariant)/.test(name))) continue
        const end = endOfBlock(code,i,file.endsWith(".lean")), range = file+"#L"+(i+1)+"-L"+end
        if (!exact) {
          const hits = (s:string) => [...terms(s)].filter(t => words.has(t)).length
          likely.push({range,score:3*hits(name)+hits(code.slice(i,end).join(" "))})
          continue
        }
        const ranges = matches.get(name) ?? []
        ranges.push(range)
        matches.set(name,ranges)
      }
    }
    const notes:string[] = []
    for (const name of tests) if (!matches.has(name)) notes.push("Could not locate `"+name+"` in the listed files.")
    for (const [name,ranges] of matches) {
      if (ranges.length > 1) notes.push("More than one declaration matches `"+name+"`.")
      else refs.add(ranges[0])
    }
    if (!refs.size && !tests.size && likely.length) {
      notes.push("No test was named. These tests share words with the citation.")
      for (const hit of likely.sort((a,b) => b.score-a.score).slice(0,2)) if (hit.score) refs.add(hit.range)
      if (!refs.size) notes.pop()
    }
    if (!refs.size) {
      const inputs = named && selected.length ? selected : candidates.length ? candidates :
        declaration ? files.filter(file => file.endsWith(".lean")) : r.model ? [r.spec] : files
      // Quote at most two files that a reader would open first. Name the others.
      const own = inputs.filter(file => !file.startsWith("tools/") && !file.endsWith(".json"))
      const first = (own.length ? own : inputs).slice(0,2), more = files.filter(file => !first.includes(file))
      if (inputs.length) notes.push("No exact range. Check the file excerpts.")
      if (more.length) notes.push("**Further files** "+more.map(file => "`"+file+"`").join(", "))
      for (const file of first) refs.add(file)
    }
    for (const ref of [...refs]) {
      const [file,range] = ref.split("#")
      if (!range || !file.endsWith(".t.sol")) continue
      const code = lines(file)
      if (typeof code === "string") continue
      const [first,last=first] = range.slice(1).split("-L").map(Number)
      const calls = new Set(code.slice(first-1,last).join("\n").match(/\b\w+(?=\s*\()/g))
      const helpers = new Map<string,string[]>()
      for (let i=0;i<code.length;i++) {
        const name = /^\s*function\s+(\w+)\s*\(/.exec(code[i])?.[1]
        if (!name || !calls.has(name) || /^(test|invariant)/.test(name) || i >= first-1 && i < last) continue
        const end = endOfBlock(code,i,false)
        if (!/\b(?:assert\w*|require|expectRevert|revert)\b/.test(code.slice(i,end).join(" "))) continue
        const found = helpers.get(name) ?? []
        found.push(file+"#L"+(i+1)+"-L"+end)
        helpers.set(name,found)
      }
      for (const list of helpers.values()) if (list.length === 1) refs.add(list[0])
    }
    return [...notes,...Array.from(refs,show)].join("\n\n")
  }
  return {show,locate,context}
}

// Keep a named function through its closing brace, including multiline signatures.
export function endOfBlock(lines:string[],start:number,lean:boolean) {
  let depth = 0, opened = false, comment = false
  for (let i=start;i<lines.length;i++) {
    if (lean) {
      if (i>start && /^\S/.test(lines[i])) return i
      continue
    }
    for (const [token] of lines[i].matchAll(/\/\*|\*\/|\/\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[{};]/g)) {
      if (comment) { if (token === "*/") comment = false; continue }
      if (token === "//") break
      if (token === "/*") comment = true
      if (token === "{") { depth++; opened = true }
      if (token === "}" && --depth === 0) return i+1
      if (!opened && token === ";") return i+1
    }
  }
  return lines.length
}
