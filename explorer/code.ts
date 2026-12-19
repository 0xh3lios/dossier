import type { BehaviorView, CertoraView, Support } from "../src/types.ts";
import type { RuleEntry } from "./evidenceLists.ts";
import type { areaSelection } from "./reading.ts";

export type Span = {first:number;last:number};
export type SourceFile = {path:string; ranges:Span[]};
export type Declaration = {line:number;name:string};
export const fileName = (path:string) => path.split("/").at(-1)!;
export const lineName = ({first,last}:Span) => first === last ? "L" + first : "L" + first + "–" + last;

// Keep the path, including its pin, as the identity. A run can name a file
// without narrowing any of the citations recorded on the behaviors.
export function sourceInventory(rows: BehaviorView[], runs: CertoraView[]) {
  const files = new Map<string,SourceFile>();
  const records = new Set<string>();
  for (const ref of [...rows.flatMap(b => b.sources ?? []), ...runs.map(r => r.source)]) {
    const [path,fragment] = ref.split("#");
    const range = fragment?.match(/^L(\d+)(?:-L(\d+))?$/);
    if (/\.(?:json|jsonl|csv|md|txt|toml|ya?ml|rst|pdf)$/i.test(path) || (fragment && !range)) {
      records.add(ref);
      continue;
    }
    const item = files.get(path) ?? {path,ranges:[] as Span[]};
    if (range) item.ranges.push({first:Number(range[1]),last:Number(range[2] ?? range[1])});
    files.set(path,item);
  }
  for (const item of files.values()) {
    const ranges:Span[] = [];
    for (const r of item.ranges.sort((a,b) => a.first-b.first)) {
      const tail = ranges.at(-1);
      if (tail && tail.last >= r.first) tail.last = Math.max(tail.last,r.last);
      else ranges.push(r);
    }
    item.ranges = ranges;
  }
  return {files:[...files.values()],records:[...records]};
}

// Navigation hints only. Match declaration headers inside the cited lines,
// ignoring comments and quoted text. Never infer calls, effects or coverage.
const words = /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*|"(?:\\[^\n]|[^"\\\n])*"|'(?:\\[^\n]|[^'\\\n])*'|[a-zA-Z_$][\w$]*|\b(?:0x[\da-fA-F]+|\d[\d_]*)\b/g;
const keywords = /^(?:contract|interface|library|is|using|function|modifier|event|error|constructor|fallback|receive|public|private|internal|external|constant|immutable|payable|virtual|override|memory|storage|calldata|view|pure|returns|return|if|else|require|assert|emit|revert|unchecked|assembly|for|while|do|new|this|delete|true|false|mapping|u?int\d*|bytes\d*|bool|string|address|import|export|class|const|let|throw|async|await|invariant|rule|env|mathint|requireInvariant|preserved|asserting|ghost)$/;
export type Token = {text:string;kind?:"word"|"comment"|"value"};
export function sourceText(rows:string[], file:SourceFile) {
  const text = rows.join("\n");
  const tokens:Token[][] = [[]];
  let offset = 0;
  const emit = (chunk:string,kind?:Token["kind"]) => {
    chunk.split("\n").forEach((piece,i) => {
      if (i) tokens.push([]);
      if (piece) tokens.at(-1)!.push({text:piece,kind});
    });
  };
  const masked = text.replace(words,(part:string,index:number) => {
    emit(text.slice(offset,index));
    offset = index + part.length;
    const quoted = /^['"]/.test(part);
    const comment = part.startsWith("/");
    emit(part,comment ? "comment" : quoted || /^\d/.test(part) ? "value" : keywords.test(part) ? "word" : undefined);
    return comment || quoted ? part.replace(/[^\n]/g," ") : part;
  });
  emit(text.slice(offset));
  const declarations:Declaration[] = [];
  if (/\.(sol|[cm]?[jt]sx?)$/i.test(file.path)) {
    const header = /\b(?:(?:function|modifier)\s+([\w$]+)\s*(?=\()|(constructor|fallback|receive)\s*(?=\())/g;
    let line = 1, at = 0;
    for (const match of masked.matchAll(header)) {
      line += masked.slice(at,match.index).split("\n").length - 1;
      at = match.index;
      if (!file.ranges.length || file.ranges.some(r => r.first <= line && line <= r.last))
        declarations.push({name:match[1] ?? match[2],line});
    }
  }
  return {tokens,declarations};
}

// A declaration is a place to start reading within the cited range. A
// neighboring function can still be in that same range.
export function excerpt(size:number, range:Span, start:number, context:boolean) {
  if (range.first < 1 || range.last < range.first || range.last > size ||
      start < range.first || start > range.last) return;
  const first = context ? Math.max(1,start-5) : start;
  const last = Math.min(context ? Math.min(size,range.last+5) : range.last, start+13);
  return {first,last};
}

export function methodLabel(rule:CertoraView["rules"][number]) {
  const label = rule.kind === "invariant" ? "Constructor and preservation" : "Methods";
  const extra = rule.detail?.methods?.filter(m => !m.selected).length ?? 0;
  return label + " · " + (rule.methods?.length ?? 0) + " selected" + (extra ? " · " + extra + " unexpected" : "");
}

// A prerequisite can itself be a directly cited result. Count its direct
// use once and keep prerequisite-only declarations separate.
export function verificationLabel(entries:RuleEntry[]) {
  const rules = entries.filter(e => !e.prerequisite && e.rule.kind === "rule").length;
  const invariants = entries.filter(e => !e.prerequisite && e.rule.kind === "invariant").length;
  const count = (n:number,label:string) => n ? n + " " + label + (n === 1 ? "" : "s") : "";
  return [count(rules,"rule"),count(invariants,"invariant"),count(entries.length-rules-invariants,"prerequisite")]
    .filter(Boolean).join(" · ");
}

// A check inherits its behavior's supporting records. Preserve that indirect
// comparison without promoting it into a citation by the proposition.
export function executionUses({d,rows,uses,level}:ReturnType<typeof areaSelection>, address:string) {
  const linked = uses.filter(({use}) => "fact" in use && "evidence/" + d.id + "/" + use.fact === address);
  const comparisons = new Map<string,{titles:Set<string>;support:Support;reviewed:boolean}>();
  for (const b of rows) {
    const owners = b.checks.length ? b.checks : [b];
    for (const owner of owners) for (const support of owner.support ?? []) {
      if (support.record !== address) continue;
      const reviewed = !("applicability" in owner) || owner.applicability.reasoning?.status === "linked";
      const key = JSON.stringify([b.address,support.relation,support.basis,reviewed]);
      const group = comparisons.get(key) ?? {titles:new Set<string>(),support,reviewed};
      if ("applicability" in owner || level !== "behavior") group.titles.add(owner.title);
      comparisons.set(key,group);
    }
  }
  return {linked,comparisons:[...comparisons.values()]};
}

export function passedTests(text:string) {
  let obj;
  try { obj = JSON.parse(text); } catch { return []; }
  const passed = obj?.passed;
  if (!passed || typeof passed !== "object" || Array.isArray(passed)) return [];
  const reports = [];
  for (const [suite,tests] of Object.entries(passed)) {
    if (!Array.isArray(tests) || !tests.every(name => typeof name === "string" && name.trim())) return [];
    for (const name of tests) reports.push({suite,name:name as string});
  }
  return reports;
}

// The receipt hashes the file as a JSON string. Only show extra test names
// from the exact saved output, even if a file changed after the catalog loaded.
export async function recordedTests(text:string,digest:string) {
  if (!globalThis.crypto?.subtle) return [];
  const bytes = new TextEncoder().encode(JSON.stringify(text));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
  if (Array.from(hash,n => n.toString(16).padStart(2,"0")).join("") !== digest) return;
  return passedTests(text);
}
