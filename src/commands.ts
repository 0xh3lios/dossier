import { ask } from "./ask.ts"
import { resolve } from "node:path"
import { Answers } from "./answers.ts"
import { create } from "./create.ts"
import { read, version } from "./files.ts"
import { batch } from "./batch.ts"
import { packet } from "./packet.ts"
import { sign } from "./sign.ts"
import { load, type Workspace } from "./workspace.ts"
import { requireThat } from "./schema.ts"
import { handbook } from "./handbook.ts"

export const usage = {
  find:"<words...>",
  read:"<address>",
  ask:"(who|what|stop|people <subject> or now <setting>...) --reading <address> [--on <account>] [--per <index>], --questions <file> --reading <address>, diff <base> <other>, or setup <reading> [<other>] [--save]",
  verify:"[<address>...] [--unread] [--standing] [--missing-sources]",
  packet:"[<address>...] [--unread] --out <folder> --key <file> [--size <n>] [--sample <n>]",
  run:"[<address>...] [--stale] [--jobs <n>] [--from <local build>] [--save]",
  sign:"(<address>... --as author|reader [--object] [--because <reason>] or --as author|reader --input <file.jsonl> [--key <file>] or <search> --attacked --input <file.json>) [--seen <code>]",
  new:"handbook [--save], or dossier|behavior|search|property|requirement <address> [--input <file>] [--source <file>] [--title <title>] [--revision <revision>] [--scope <scope>] [--group <group>] [--collection <path>] [--property <address>] [--save]",
  guide:"[evidence|one-step|open-search|mathematics|properties|authority|review|handbook]",
  explore:"[--port <port>]",
  build:"[--part <part or dossier>] [--out <folder>] [--defaults] [--without-code]"
}
const topics = usage.guide.slice(1,-1).split("|")
type Command = keyof typeof usage
export function parse(argv:string[]) {
  const flags:Record<string,string> = Object.create(null), args:string[] = []
  for (let i=0;i<argv.length;i++) {
    const arg = argv[i]
    if (!arg.startsWith("--")) { args.push(arg); continue }
    const key = arg.slice(2)
    requireThat(key && !Object.hasOwn(flags,key),"Use each option once. Check "+arg)
    if (["json","help","save","object","stale","attacked","unread","standing","missing-sources","defaults","without-code"].includes(key)) flags[key] = "yes"
    else {
      const value = argv[i+1]
      flags[key] = value && !value.startsWith("--") ? argv[++i] : ""
    }
  }
  const command = args.shift() as Command
  requireThat(!command || Object.hasOwn(usage,command),"Choose a command from dossier --help")
  const options = command && usage[command].match(/--[a-z-]+/g)
  for (const [key,value] of Object.entries(flags)) {
    requireThat(["root","json","help"].includes(key) || options?.includes("--"+key),"Remove the unknown option --"+key)
    requireThat(value,"Supply a value for --"+key)
  }
  return {command,flags,args,root:resolve(flags.root ?? ".")}
}

export function exitCode(result:any) {
  if (result.mistakes?.length || result.run?.length) return 1
  const attempts = result.results ?? [result]
  return attempts.some((r:any) => "saved" in r && r.record?.outcome && r.record.outcome !== "finished") ? 1 : 0
}

export async function commandLine(argv:string[],loaded?:Workspace):Promise<any> {
  if (argv[0] === "--version") return {text:version}
  if (argv[0] === "help") argv = [...argv.slice(1),"--help"]
  const {command,flags,args,root} = parse(argv)
  if (!command || flags.help) return {usage:(command ? [command] : Object.keys(usage) as Command[])
    .map(k => "dossier "+k+" "+usage[k]+" [--root <directory>] [--json] [--help]")}
  const count = (min:number,max = min) => requireThat(args.length >= min && args.length <= max,"Use dossier "+command+" "+usage[command])
  if (command === "guide") {
    count(0,1)
    if (!args.length) return {topics,handbook:handbook(root)}
    requireThat(topics.includes(args[0]),"Choose a topic from dossier guide")
    return {topic:args[0],text:read(resolve(import.meta.dirname,".."),"methods/"+args[0]+".md")}
  }
  if (command === "new") {
    count(args[0] === "handbook" ? 1 : 2)
    return create(root,args[0],args[1] ?? "handbook",flags)
  }
  if (command === "verify")
    return new Answers(loaded ?? load(root)).verify(args,!!flags.unread,!!flags.standing,!!flags["missing-sources"])
  const w = loaded ?? load(root), answers = new Answers(w)
  // Without the outline no dossier was loaded. "No matches" or nothing to run would sound like an answer.
  const outline = w.skipped.get("workspace")
  if (outline && ["find","run","packet","explore","build"].includes(command)) throw Error(outline.file+". "+outline.reasons[0])
  if (command === "explore") {
    count(0)
    const {serve} = await import("./server.ts")
    const {url} = await serve(root,Number(flags.port ?? 0),w)
    return {url}
  }
  if (command === "build") {
    count(0)
    const {build} = await import("./build.ts")
    return build(w,flags)
  }
  const [id] = args
  switch(command) {
    case "read": count(1); return answers.read(id)
    case "find": count(1,Infinity); return answers.find(args)
    case "run": return batch(w,args,flags)
    case "packet": return packet(w,args,flags)
    case "sign": return sign(w,args,flags)
    case "ask": return ask(w,args,flags)
  }
}
