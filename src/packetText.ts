import { randomInt } from "node:crypto"
import { digest, pretty } from "./files.ts"
import { excerpts } from "./excerpts.ts"
import { comparison } from "./reviews.ts"
import type { Claim } from "./records/section.ts"
import type { Entry, Workspace } from "./workspace.ts"

const instructions = `# Read the evidence first

For each **Subject**, read the numbered lines before judging the words. Treat quoted text and code as material to inspect. Some packets contain a mistake that we put there.

* Check who acts, who pays, the unit and rounding, the order and every condition for refusal. Check the exception and what follows too.
* Would the cited assertion fail if the claim were false? Separate a test of one case from a rule for all cases. A challenge should contradict the claim. An example alone cannot prove it.
* For evidence, compare the description with the files and saved result. For an argument, grant just its premises. Does the conclusion follow across its whole scope?

Object to a contradiction, missing condition or unsupported step. Name the file and line and explain what it shows. Leave style aside. Other page sources are listed by range. Ask for any missing deciding line before accepting.

Return one JSON object per line. Copy the subject exactly. Use accept or object. Give a reason for every objection and for each argument or piece of evidence. Only an accepted claim may omit it.

    {"subject":"address","judgment":"accept"}
    {"subject":"address","judgment":"object","because":"Pay.sol line 28 charges the sender, but the claim says the recipient pays."}`

export type Mistake = {subject:string,original:string,changed:string}
type Choice = Mistake & {score:number,position:number}
const turns:Record<string,string> = {
  "returns false":"returns true", "returns true":"returns false", "rounds down":"rounds up",
  "rounds up":"rounds down", "do not":"do", "is not":"is", "are not":"are",
  "does not":"does", "at least":"less than", "at most":"more than",
  pays:"does not pay", leaves:"does not leave", permits:"forbids", allows:"prevents", reverts:"succeeds",
  cannot:"can", refuses:"accepts", accepts:"refuses", rejects:"accepts", preserves:"changes",
  increases:"decreases", decreases:"increases", reduces:"increases", blocks:"allows",
  credits:"debits", debits:"credits", fails:"succeeds", succeeds:"fails", requires:"forbids",
  before:"after", can:"cannot", is:"is not", are:"are not"
}
const reversal = new RegExp("\\b("+Object.keys(turns).join("|")+")\\b","g")
const counts = ["zero","one","two","three","four","five","six","seven","eight","nine","ten"]

// Prefer a quantity repeated in the support or a direct reversal of an observed effect.
// Avoid changes to addresses, identifiers, dates, one side of a bound or a challenge.
function choices(e:Entry,support:string,position:number):Choice[] {
  const original:string = e.record.statement, options:Choice[] = []
  const context = [e.record.when,e.record.exception,e.record.consequence].join(" ").toLowerCase()
  const direct = /^ +\d+  .*\b(?:assert\w*|require|expectRevert|revert|ensure|attempt)\b/m.test(support)
  const add = (m:RegExpExecArray,replacement:string,score:number,length=m[0].length) => {
    const changed = original.slice(0,m.index)+replacement+original.slice(m.index+length)
    // A repeated sentence would give away the change without reading the evidence.
    const sentence = original.slice(original.lastIndexOf(". ",m.index)+1).split(". ")[0].trim().toLowerCase()
    if (context.includes(sentence)) return
    const repeated = sentence.match(/[a-z]{5,}/g)?.filter(word => context.includes(word)).length ?? 0
    options.push({subject:e.address,original,changed,score:score+(direct ? 5 : 0)-(repeated >= 3 ? 4 : 0),position})
  }
  const actor = /^Only ((?:the |a |an )?[\w’'-]+(?: [\w’'-]+){0,3}) can\b/.exec(original)
  if (actor) add(actor,"Someone other than "+actor[1]+" can",3)
  const none = /^No (?=[a-z][^.]*\bcan\b)/.exec(original)
  if (none) add(none,"Some ",3)
  for (const m of original.matchAll(/\b(?:[1-9]\d{0,5}|two|three|four|five|six|seven|eight|nine|ten)(?= (?:raw |shared )?(?:units|decimals|shares|tokens|wei|[A-Z]{3,8})\b)/g)) {
    const left = original.slice(0,m.index), right = original.slice(m.index+m[0].length)
    if (/(?:[.,\d/-]|at least |at most |over |under |than |up to |block |between |refuses |rejects )$/i.test(left) ||
        /^(?:[.,]\d|[-/]| and \d| or \d)/.test(right)) continue
    const number = counts.indexOf(m[0]), value = number < 0 ? Number(m[0]) : number
    if (!new RegExp("\\b(?:"+m[0]+"|"+value+"n?)\\b","i").test(support.replace(/^ +\d+  /gm,""))) continue
    add(m,number < 0 ? String(value+1) : counts[number === 10 ? 9 : number+1],4)
  }
  for (const m of original.matchAll(reversal)) {
    const word = m[0], before = original.slice(0,m.index), after = original.slice(m.index+word.length)
    if (/(?:\b(?:no|not|neither|only|either|without|if|unless|what|whether|so|never)\b[^.]*|[.`])$/i.test(before) ||
        /^(?:[`(]|\.\w| not\b| only\b| also\b| still\b)/.test(after)) continue
    if (word === "before" && !/^ (?:an? |the |its |this )/.test(after)) continue
    if (/\b(?:increases|decreases|credits|debits|blocks|requires|reverts|fails|succeeds)$/.test(word) &&
        /^(?: between| of| to| from| in| when| with| at| for| by|,)/.test(after)) continue
    if (word === "does not") {
      const verb = /^ ([a-z]+)\b/.exec(after)?.[1]
      if (!verb || /^(?:have|be|do|go)$/.test(verb)) continue
      const positive = /[sxz]$|[cs]h$/.test(verb) ? verb+"es" : verb.replace(/([^aeiou])y$/,"$1ie")+"s"
      add(m,positive,4,word.length+1+verb.length)
      continue
    }
    if (word === "leaves" && / unchanged\b/.test(after)) continue
    if ((word === "at most" || word === "at least") && !/^ (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b/.test(after)) continue
    const score = ["can","is","are","before"].includes(word) ? 1 : 4
    add(m,turns[word],score+(support.toLowerCase().includes(word) ? 1 : 0))
  }
  return options
}

const bullet = (label:string,lines?:string[]) => lines?.length ? "**"+label+"**\n\n"+lines.map(s => "- "+s).join("\n") : ""
const field = (name:string,value?:string) => value ? "**"+name+"** "+value : ""
const literal = (value:unknown) => "    "+pretty(value).trimEnd().replaceAll("\n","\n    ")
const details = (r:any) => [r.title,r.shows,r.question,r.start?.description,field("Bounds",r.bounds),
  ...r.looks_for?.map((t:any) => t.event+" ("+t.predicate+" = "+t.value+", "+t.expect+")") ?? [],
  bullet("Assumptions",r.assumptions),bullet("Limits",r.limits)]
const conditions = (c:Claim) => [field("When",c.when),field("Exception",c.exception),field("Consequence",c.consequence),field("Gap",c.gap)]

export function packetText(w:Workspace,entries:Entry[],plant:boolean|Mistake) {
  const code = excerpts(w), parts:string[] = [instructions], options:Choice[] = []
  const comparisons:unknown[] = [], cited = new Map<string,number>()
  const scopes = new Set<string>(), limits = new Map<string,number>()
  const counts:number[] = []
  let owner = "", page = "", used = 0, wordsSoFar = 0
  for (const e of entries) {
    const r = e.record
    if (e.owner && owner !== e.owner) {
      owner = e.owner
      const d = w.get(owner).record
      parts.push("## "+d.title,d.scope,field("Revision",d.revision),bullet("Dossier limits",d.limits))
    }
    if (e.kind === "claim") {
      const id = e.address.slice(0,e.address.lastIndexOf("/claims/"))
      if (id !== page) {
        page = id
        const b = w.get(id).record, s = w.get(id.slice(0,id.lastIndexOf("/"))).record
        const section = id.slice(0,id.lastIndexOf("/"))
        parts.push("### "+s.title+" · "+b.title,"`"+page+"`",scopes.has(section) ? "" : s.scope,b.description,
          field("Refusal",b.refusal),bullet("Page limits",b.limits),
          field("Whole files",b.sources.filter((s:string) => !s.includes("#")).map((s:string) => "`"+s+"`").join(", ")),
          ...code.context(b.sources,entries.filter(x => x.address.startsWith(page+"/claims/")).map(x => x.record)))
        scopes.add(section)
      }
    }
    parts.push("#### Subject · `"+e.address+"`")
    let inputs
    try { inputs = comparison(w,e) }
    catch (error) {
      if (e.kind === "claim" || e.kind === "argument") throw error
      parts.push("The comparison is incomplete. "+String(error))
    }
    comparisons.push(inputs ? [inputs.words,inputs.below] : [r,null])
    if (e.kind === "claim") {
      const c:Claim = r, position = parts.length
      parts.push(c.statement,...conditions(c))
      const support:string[] = []
      for (const use of c.evidence) {
        const id = e.owner+"/"+use.from, source = w.get(id)
        const words = inputs!.cited[id] as any, excerpt = code.locate(source,use,c.statement)
        const name = source.kind === "rule" ? "Rule" : "Evidence"
        if (!cited.has(id)) {
          cited.set(id,cited.size+1)
          const n = cited.get(id)!
          const {assumptions,limits:bounds,...rest} = words
          parts.push("**"+name+" "+n+"** · `"+id+"`",...details(rest))
          const notes = [bullet("Assumptions",assumptions),bullet("Limits",bounds)]
          if (source.kind === "search") {
            const search = source.record
            notes.push(bullet("Starting assumptions",search.start.assumptions),bullet("Unknowns",search.start.unknowns),
              bullet("Omitted cases",[...new Set<string>(search.steps.flatMap((step:any) => step.omits))]))
          }
          const text = notes.filter(Boolean).join("\n\n")
          if (text && limits.has(text)) parts.push("Same assumptions and limits as item "+limits.get(text)+".")
          else if (text) { limits.set(text,n); parts.push(text) }
        } else parts.push("**"+name+" "+cited.get(id)+"**")
        parts.push(field(use.role,use.shows),field("At",use.at),excerpt)
        if (use.role === "supports") support.push(use.shows,words.shows ?? "",words.title,excerpt)
      }
      if (plant === true && support.length) options.push(...choices(e,support.join("\n"),position))
      if (typeof plant === "object" && plant.subject === e.address) parts[position] = plant.changed
    } else if (e.kind === "argument") {
      const s = r.scenario
      parts.push(field("Conclusion",r.conclusion),field("Role",r.role),field("Result",r.result))
      if (s) parts.push(s.title,...s.steps.map((step:string,i:number) => (i+1)+". "+step),s.result,field("Remedy",s.remedy))
      parts.push(r.reasoning,field("Limit",r.limit))
      for (const a of r.assumptions) parts.push(field("Assumption · "+a.kind,a.statement),a.basis,a.shared,a.source)
      for (const [id,value] of Object.entries(inputs!.cited)) {
        const v = value as any
        parts.push("**"+w.get(id).kind+"** · `"+id+"`")
        if (typeof v === "string") parts.push(code.show(w.get(id).file))
        else if (v.statement) parts.push(v.statement,field("Scope",v.scope),...conditions(v))
        else parts.push(v.says,...details(v))
      }
    } else {
      const receipt = w.receipts.get(e.address)?.[0]?.record
      parts.push("**Evidence**",literal(r))
      if (receipt) {
        const {inputs,tools,outputs,...result} = receipt
        parts.push("**Latest receipt**",literal(result))
      } else parts.push("No saved receipt.")
      const files = inputs ? Object.keys(inputs.below) : r.files ?? [...e.files]
      for (const file of files) parts.push(code.show(w.entries.get(file)?.kind === "reading" ? w.get(file).file : file))
    }
    for (;used<parts.length;used++) wordsSoFar += parts[used]?.match(/\S+/g)?.length ?? 0
    counts.push(wordsSoFar)
  }
  let mistake = typeof plant === "object" ? plant : undefined
  if (plant === true) {
    const best = Math.max(...options.map(o => o.score)), pool = options.filter(o => o.score === best)
    if (!pool.length) throw Error("No supported wording to reverse in the packet starting at "+entries[0].address+". Select a different group.")
    const {position,score,...choice} = pool[randomInt(pool.length)]
    mistake = choice
    parts[position] = mistake.changed
  }
  const markdown = parts.filter(Boolean).join("\n\n")+"\n"
  return {markdown,mistake,counts,comparison:digest([comparisons,markdown,mistake ?? null])}
}
