import { isUtf8 } from "node:buffer"
import { closeSync, constants, existsSync, fstatSync, lstatSync, openSync, readFileSync, readdirSync, type Dirent, type Stats } from "node:fs"
import { dirname, join } from "node:path"
import { bytes, json, local, order } from "./files.ts"

type Input = {
  stat?: Stats
  entries?: Dirent[]
  parse?: (value:unknown,file:string) => unknown
  record?: unknown
  hash?: string
  lines?: number
}

function same(a?:Stats,b?:Stats) {
  return a?.ino === b?.ino && a?.dev === b?.dev && a?.size === b?.size &&
    a?.mtimeMs === b?.mtimeMs && a?.ctimeMs === b?.ctimeMs && a?.mode === b?.mode
}

// Track actual inputs, including absent files and directories where new records
// can appear. Poll before a request so an atomic save is visible immediately.
export class Inputs {
  root:string
  paths = new Map<string,Input>()
  prior?:Map<string,Input>
  // A copy for readers can leave out large inputs. `left-out.json` at its root
  // keeps their hashes, so every standing stays the same.
  leftOut:Record<string,{hash:string,size:number,lines?:number}>
  constructor(root:string, previous?:Inputs) {
    this.root = root
    const list = join(root,"left-out.json")
    this.leftOut = existsSync(list) ? JSON.parse(readFileSync(list,"utf8")) : {}
    if (previous?.root === root) this.prior = previous.paths
  }
  changed() {
    for (const [file,input] of this.paths)
      if (!same(input.stat,lstatSync(file,{throwIfNoEntry:false}))) return true
    return false
  }
  private entry(path:string):Input {
    const file = join(this.root,path)
    const known = this.paths.get(file)
    if (known) return known
    const parent = dirname(path)
    if (parent !== "." && !this.get(parent).stat) return {}
    const stat = lstatSync(file,{throwIfNoEntry:false})
    const old = this.prior?.get(file)
    const input = old && same(stat,old.stat) ? old : {stat}
    this.paths.set(file,input)
    return input
  }
  private get(path:string):Input {
    const input = this.entry(path && local(path))
    if (input.stat?.isSymbolicLink()) throw Error("Replace the link with a local file at "+path)
    return input
  }
  has(path:string) { return !!this.get(path).stat || Object.hasOwn(this.leftOut,path) }
  isFile(path:string) { return this.get(path).stat?.isFile() || Object.hasOwn(this.leftOut,path) }
  list(path:string) {
    const input = this.get(path)
    if (!input.stat) return []
    return input.entries ??= readdirSync(join(this.root,path),{withFileTypes:true})
      .filter(d => !d.name.startsWith(".")).sort((a,b) => order(a.name,b.name))
  }
  // get already checked every parent. Match the opened file to the snapshot
  // instead of walking the same directories again for each read.
  private read(file:string,input:Input) {
    if (!input.stat?.isFile()) throw Error("Supply the file "+file)
    const fd = openSync(join(this.root,file),constants.O_RDONLY | constants.O_NOFOLLOW)
    try {
      if (!same(input.stat,fstatSync(fd))) throw Error("The file changed. Read "+file+" again.")
      return readFileSync(fd)
    } finally { closeSync(fd) }
  }
  record<T>(file:string,parse:(value:unknown,file:string) => T):T {
    const input = this.get(file)
    if (input.parse !== parse) {
      const data = this.read(file,input)
      if (!isUtf8(data)) throw Error("Use UTF-8 in "+file)
      input.record = parse(json(data.toString(),file,true),file)
      input.parse = parse
    }
    return input.record as T
  }
  digest(file:string, lines:boolean) {
    const input = this.get(file)
    if (!input.stat && Object.hasOwn(this.leftOut,file)) return this.leftOut[file]
    if (!input.hash || lines && input.lines === undefined) {
      const data = this.read(file,input)
      if (lines) {
        let count = data.at(-1) === 10 || !data.length ? 0 : 1
        for (let i = data.indexOf(10); i >= 0; i = data.indexOf(10,i+1)) count++
        input.lines = count
      }
      input.hash = bytes(data)
    }
    return {hash:input.hash,lines:input.lines}
  }
}
