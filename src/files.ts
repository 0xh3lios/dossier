import { isUtf8 } from "node:buffer"
import { createHash, randomUUID } from "node:crypto"
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

export const version: string = JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version
export const bytes = (s: string | Buffer) => createHash("sha256").update(s).digest("hex")
export const order = (a: string, b: string) => Buffer.compare(Buffer.from(a), Buffer.from(b))
export const pretty = (v: unknown) => JSON.stringify(v, null, 2) + "\n"

// RFC 8785 sorts by UTF-16 code unit, including keys that look like integers.
export function canonical(v: any): string {
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]"
  if (v && typeof v === "object") return "{" + Object.keys(v).sort()
    .map(k => JSON.stringify(k) + ":" + canonical(v[k])).join(",") + "}"
  if (v === undefined || typeof v === "number" && !Number.isFinite(v)) throw Error("Expected a JSON value")
  return JSON.stringify(v)
}
export const digest = (v: unknown) => bytes(canonical(v))

export function json(raw: string, file: string, integers: boolean | string = false): unknown {
  try {
    // Parse once for syntax. Check exact numeric tokens before rounding can hide
    // a fraction, and decode escaped keys before looking for duplicates.
    const parsed = JSON.parse(raw)
    const stack: Set<string>[] = []
    let field = ""
    for (const [token] of raw.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}\[\]]|-?[0-9][0-9.eE+\-]*/g)) {
      if (token.endsWith(":")) {
        field = token.includes("\\") ? JSON.parse(token.slice(0,-1)) : token.slice(1,token.lastIndexOf('"'))
        if (!field.isWellFormed() || stack.at(-1)!.has(field)) throw Error("Use one valid key for " + field)
        stack.at(-1)!.add(field)
        continue
      }
      if (token === "{") stack.push(new Set())
      else if (token === "}") stack.pop()
      else if (token.startsWith('"')) {
        if (!token.isWellFormed() || /\\u[dD][89a-fA-F]/.test(token) && !JSON.parse(token).isWellFormed())
          throw Error("Use valid Unicode for " + field)
      } else if ((integers === true || integers === field) && token !== "[" && token !== "]" &&
          (!Number.isSafeInteger(Number(token)) || !/^-?\d+$/.test(token))) throw Error("Use a safe integer for " + field)
      field = ""
    }
    return parsed
  } catch (e) { throw Error(file + " has invalid JSON. " + String(e)) }
}

export function local(name: string) {
  if (!name || /^[A-Za-z]:|[\\#\x00-\x1f]/.test(name) || name.split("/").some(p => !p || p === "." || p === ".."))
    throw Error("Use a path inside the workspace. Check " + name)
  return name
}
export function resolveFile(root: string, path: string) {
  let file = root
  for (const part of local(path).split("/")) {
    file = join(file, part)
    if (lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error("Replace the link with a local file at " + path)
  }
  return file
}
export function raw(root: string, path: string) {
  const file = resolveFile(root, path)
  if (!lstatSync(file, { throwIfNoEntry: false })?.isFile()) throw Error("Supply the file " + path)
  return readFileSync(file)
}
export function read(root: string, path: string) {
  const b = raw(root, path)
  if (!isUtf8(b)) throw Error("Use UTF-8 in " + path)
  return b.toString()
}
export function write(root: string, path: string, data: string | Buffer) {
  const file = resolveFile(root, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, data, { flag: "wx" })
}
export function replace(root: string, path: string, data: string | Buffer) {
  const file = resolveFile(root, path)
  mkdirSync(dirname(file), {recursive:true})
  const temp = file + "-" + randomUUID()
  try {
    writeFileSync(temp, data, { flag: "wx" })
    renameSync(temp, file)
  } finally { if (existsSync(temp)) rmSync(temp) }
}
