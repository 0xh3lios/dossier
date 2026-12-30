// Plain words for amounts, times and names. Nothing here knows a protocol.
import type { Setting } from "./records/authority.ts"

type Raw = string | number | boolean
export const count = (n:number) => ["zero","one","two","three","four","five","six","seven","eight","nine","ten"][n] ?? n.toLocaleString("en-US")
export const capital = (s:string) => s.slice(0,1).toUpperCase()+s.slice(1)
export const lower = (s:string) => s.replace(/^[A-Z](?=[a-z])/,c => c.toLowerCase())
export const or = (xs:string[]) => new Intl.ListFormat("en-GB",{type:"disjunction"}).format(xs)
export const and = (xs:string[]) => new Intl.ListFormat("en-GB").format(xs)
export const plural = (n:number,one:string,many = one+"s") => count(n)+" "+(n === 1 ? one : many)
const unique = <T>(xs:T[]) => [...new Set(xs)]
const clean = (s:string) => s.replace(/\s+/g," ").replace(/\s*[;—]\s*/g,". ").trim()
export function sentences(...parts:string[]) {
  return unique(parts.filter(Boolean).map(s => capital(clean(s)).replace(/([^.!?])$/,"$1."))).join(" ")
}
// Keep a long list short. The reader can open the rest.
export const some = (xs:string[],max = 3) => xs.length > max+1 ? and([...xs.slice(0,max),count(xs.length-max)+" more"]) : and(xs)

const native = (id:string) => id.slice(id.indexOf(":")+1)
export function brief(id:string) {
  const s = native(id)
  return /^0x[\da-f]{12,}$/i.test(s) ? s.slice(0,6)+"…"+s.slice(-4) : s
}
// An account whose id is a word needs no other name.
export const alias = (id:string) => /^0x|^[a-z\d]{24,}$/i.test(native(id)) ? undefined : capital(native(id).replace(/[._-]+/g," "))
// "The Night crew" and "the second key of the crew", but "Alex", "Clock" and "Members".
export function the(name:string) {
  const [first,next,...more] = name.replace(/ \([^()]*\)$/,"").split(" "), last = more.at(-1) ?? next
  if (!next || /^(the|a|an)$/i.test(first)) return name
  if (/^(of|for|to|from|in|on|that|with)$/.test(next)) return "the "+lower(name)
  if (!/^[a-z]/.test(last)) return name
  return "the "+(/^(first|second|third|fourth|fifth|old|older|new|newer)$/i.test(first) ? lower(name) : name)
}

const span:Record<string,number> = {second:1,minute:60,hour:3600,day:86400}
const single = (unit:string) => unit.toLowerCase().replace(/s$/,"")
// Undefined for blocks and everything else that has no fixed length.
export const seconds = (value:Raw,unit = "") => Object.hasOwn(span,single(unit)) ? Number(value)*span[single(unit)] : undefined
export function duration(total:number) {
  const unit = total >= 259200 && total%86400 === 0 ? "day" : total === 3600 || total >= 7200 ? "hour" : total >= 120 ? "minute" : "second"
  const n = Number((total/span[unit]).toFixed(1))
  return n.toLocaleString("en-US")+" "+unit+(n === 1 ? "" : "s")
}
// "Between 0% and 10% a year" needs its unit once.
export const once = (s:string) => s.replace(/(\d[\d,.]*)(%?)((?: [A-Za-z]+)+) (and|or|to) (?=\d[\d,.]*\2\3(?![\w%]))/g,"$1$2 $4 ")
// Two amounts, or the range of several.
export const range = (told:string[]) => told.length < 2 ? told[0] : once(told[0]+(told.length === 2 ? " or " : " to ")+told.at(-1))
export const blocks = (n:number) => n.toLocaleString("en-US")+(n === 1 ? " block" : " blocks")
const date = (unix:number) => new Date(unix*1000).toLocaleString("en-GB",{day:"numeric",month:"long",year:"numeric",
  hour:"2-digit",minute:"2-digit",timeZone:"UTC"}).replace(" at",",")+" UTC"

export const largest = (1n << 256n)-1n
const number = (v:Raw) => typeof v !== "boolean" && /^(?:-?\d+|0x[\da-f]{1,64})$/i.test(String(v)) ? BigInt(v) : undefined
export const zero = (v?:Raw) => v === undefined || v === false || v === "false" || number(v) === 0n ||
  typeof v === "string" && /^(?:[a-z][\w-]*:)?0x0*$/i.test(v)
export const atLeast = (a?:Raw,b?:Raw) => {
  const x = a === undefined ? undefined : number(a), y = b === undefined ? undefined : number(b)
  return x === undefined || y === undefined ? undefined : x >= y
}
function scaled(v:bigint,decimals:number):string {
  if (v < 0n) return "−"+scaled(-v,decimals)
  const base = 10n**BigInt(decimals), whole = v/base, rest = Number(v%base)/Number(base)
  return whole >= 1000n ? ((v+base/2n)/base).toLocaleString("en-US") :
    (Number(whole)+rest).toLocaleString("en-US",whole ? {maximumFractionDigits:2} : {maximumSignificantDigits:3})
}
// One number inside a raw answer that holds several.
export function part(d:Setting,value:Raw,field?:string):Raw {
  const i = field ? (d.fields ?? []).findIndex(f => f.replace(/ \(.+\)$/,"") === field) : -1, word = String(value).slice(2).match(/.{64}/g)?.[i]
  return i < 0 ? value : word ? "0x"+word : ""
}
function one(d:Setting,value:Raw,field:string,name:(id:string) => string) {
  const raw = part(d,value,field), unit = / \((.+)\)$/.exec(d.fields!.find(f => f.replace(/ \(.+\)$/,"") === field) ?? "")?.[1] ?? d.unit
  if (raw === "") return "not read"
  // A part without a unit is a small number or a code.
  if (!unit && number(raw)! < 1n << 64n) return number(raw)!.toLocaleString("en-US")
  // The decimals belong to the amounts. A date or a duration beside them is a whole number.
  return amount({...d,kind:"record",fields:undefined,unit,decimals:/^(?:time|seconds?|blocks?|days?)$/.test(unit ?? "") ? undefined : d.decimals},raw,name)
}
// Letters in one word or in a longer answer, which first gives its start and its length.
const digits = (value:Raw) => /^0x/i.test(String(value)) ? String(value).slice(2) : number(value)?.toString(16).padStart(64,"0") ?? ""
function letters(value:Raw) {
  const hex = digits(value), text = hex.length > 64 ? hex.slice(128,128+2*Number("0x"+hex.slice(64,128))) : hex
  return new TextDecoder().decode(Uint8Array.from(text.match(/../g) ?? [],b => parseInt(b,16))).replace(/\0+$/,"")
}
// What a raw answer means. A record without a unit shows the raw number.
export function amount(d:Setting,value:Raw,name:(id:string) => string,field?:string):string {
  if (d.kind === "address") return zero(value) ? "nobody" : name(String(value))
  if (d.kind === "code" && number(value) !== undefined) return brief("0x"+number(value)!.toString(16).padStart(40,"0").slice(-40))
  if (d.fields) return field ? one(d,value,field,name) : d.fields.map(f => { const label = f.replace(/ \(.+\)$/,""); return label+" "+one(d,value,label,name) }).join(", ")
  const word = d.words?.[Number(value === "true" ? 1 : value === "false" ? 0 : value)]
  if (word) return word
  const unit = d.unit ?? "", kind = single(unit)
  if (unit === "yes or no") return zero(value) ? "no" : "yes"
  if (kind === "text") return letters(value) || "empty"
  if (kind === "account") return zero(value) ? "none" : String(value).includes(":") ? name(String(value)) : brief("0x"+digits(value).slice(-40))
  const read = number(value)
  if (read === undefined || /^0x/i.test(String(value)) && !unit) return brief(String(value))
  // The upper half of the number range holds the negative numbers.
  const n = read !== largest && read > largest/2n ? read-largest-1n : read
  if (n === largest) return d.top ?? "the largest number there is"
  if (kind === "time") return n ? date(Number(n)) : "never"
  if (kind === "growth per second") return !n ? "not set" : scaled(BigInt(Math.round((Math.exp(31536000*Math.log1p(Number(n-10n**BigInt(d.decimals ?? 0))/10**(d.decimals ?? 0)))-1)*1e4)),2)+"% a year"
  const length = d.decimals ? undefined : seconds(Number(n),unit)
  if (length !== undefined) return duration(length)
  // Nobody reads twenty zeros. A raw number without a unit keeps its size.
  const [,first,more] = /^([1-9])(\d{0,3}?)0{12,}$/.exec(String(n)) ?? []
  if (first && !unit && !d.decimals) return first+(more && "."+more)+" × 10"+String(String(n).length-1).replace(/\d/g,c => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)])
  // One dollar, but still one USDS.
  const shown = scaled(n,d.decimals ?? 0)
  // Nobody can judge an amount per second. The day says how much it is.
  if (n && unit.endsWith("per second")) return shown+" "+unit+", "+scaled(n*86400n,d.decimals ?? 0)+" a day"
  return shown+(unit ? (/^\W/.test(unit) ? "" : " ")+(shown === "1" ? unit.replace(/^([a-z ]*?[a-z])s(?= per | of |$)/,"$1") : unit) : "")
}

// Texts in the records say "Sets any ceiling, then adds …". An answer says
// that somebody "can set any ceiling, then add …". The verbs come from the
// first words of the same records.
const base = (verb:string) => ({has:"have",is:"be",does:"do"})[verb] ??
  verb.replace(/(ss|sh|ch|x|o)es$/,"$1").replace(/([^aeiou])ies$/,"$1y").replace(/([^s])s$/,"$1")
const nouns = /^(?:account|block|book|burn|call|change|charge|check|claim|control|cover|credit|cut|debit|deposit|draw|exchange|limit|link|list|lock|mint|move|offer|order|place|post|price|queue|rate|record|report|request|reset|right|share|stake|start|step|stop|swap|term|trade|transfer|use|withdrawal)s$/
export function verbs(texts:string[]) {
  const known = new Set(texts.flatMap(s => /^([A-Z][a-z]+s)\b/.exec(s)?.[1].toLowerCase() ?? []))
  for (const word of ["always","its","this","unless","across"]) known.delete(word)
  for (const word of ["seizes","shortens","upgrades","completes","recovers","converts","rounds","nominates","initializes","lets","takes"]) known.add(word)
  return known
}
// Undefined for a text that starts with anything else, such as its subject.
export function can(text:string,known:Set<string>):string | undefined {
  const plain = lower(text.trim().replace(/\.$/,"")), [,first,comma,rest] = /^([a-z]+)(,?)(.*)$/s.exec(plain) ?? []
  if (/^(?:can|may)$/.test(first)) return rest.trim()
  if (/ly$/.test(first ?? "")) { const then = can(rest,known); return then && first+" "+then }
  if (!known.has(first)) return
  // A word that can also be a noun is a verb only in front of its object.
  const acts = (word:string,next?:string) => /[a-z]s$/.test(word) && (known.has(word) ?
    !nouns.test(word) || !!next && !/^(?:of|for|to|on|in|at|from|by|with|and|or|under|per)$/.test(next) :
    !nouns.test(word) && /^(?:the|a|an|its|it|any|each|every|all|that|those|[A-Z][\w’]+)$/.test(next ?? ""))
  return base(first)+(comma+rest).replace(/(,? (?:and|or|then|but) (?:then |[a-z]+ly )?|, )([a-z]+)(?=(?: ([\w’]+))?)/g,
    (all,link,word,next) => acts(word,next) ? link+base(word) : all)
    // “Sets the fee and can stop loans” needs its “can” only once.
    .replace(/(,? (?:and|or|but) |, )can (?=[a-z])/g,"$1")
}
export const firstSentence = (s:string) => /^.*?[.!?](?=\s+[A-Z“]|$)/s.exec(s.trim())?.[0] ?? s
// The first sentence of a summary, also when a number with a point stands in it.
export const sentence = (text:string) => text.match(/^.*?[.!?](?=\s|$)/s)?.[0] ?? text
