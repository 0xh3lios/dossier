import { Ajv2020 } from "ajv/dist/2020.js"
import { readFileSync } from "node:fs"
import { basename } from "node:path"
import { forms } from "./forms.ts"

const schema = JSON.parse(readFileSync(new URL("../schema-0.6.json", import.meta.url), "utf8"))
// The error knows the pattern that a text missed. Say how such a text looks.
const form = (pattern: string) => Object.keys(forms).find(name => schema.$defs[name]?.pattern === pattern)
const ajv = new Ajv2020({ strict: false, ownProperties: true, inlineRefs: false, verbose: true })
ajv.addSchema(schema)
export function check<T>(name: string, value: unknown, file: string): T {
  const validate = ajv.getSchema(schema.$id + "#/$defs/" + name)!
  if (!validate(value)) {
    const e = validate.errors![0]
    const field = e.params.additionalProperty ?? e.params.missingProperty ?? ""
    const nameOfForm = e.keyword === "pattern" && form(e.params.pattern)
    const how = e.keyword === "additionalProperties" ? "Remove the unknown field" :
      e.keyword === "pattern" ? (typeof e.data === "string" && e.data.length < 80 ? "“" + e.data + "” does not fit. " : "") +
        (nameOfForm ? "Write " + forms[nameOfForm][0] + ", such as " + forms[nameOfForm][1] : "It must match " + e.params.pattern) :
      e.keyword === "not" && name === "reading" && e.instancePath.startsWith("/accounts/") ? "Use Safe fields only on a Safe" :
      e.keyword === "not" && name === "reading" ? "Remove simulation fields from an observed reading" :
      e.keyword === "enum" ? "Choose " + e.params.allowedValues.join(" or ") :
      "Correct the entry. It " + e.message
    throw Error(file + " " + (e.instancePath || name) + " " + field + ". " + how)
  }
  return value as T
}
export function requireThat(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message)
}
export function record(v: unknown, fields?: string, path = "object"): asserts v is Record<string, unknown> {
  requireThat(v && typeof v === "object" && !Array.isArray(v), "Supply a JSON object")
  if (fields) for (const key of Object.keys(v)) requireThat(fields.split(" ").includes(key),path + ". Remove unexpected field " + key)
}
export function unique(keys: string[], where: string) {
  const seen = new Set<string>()
  for (const id of keys) {
    requireThat(!seen.has(id), where + ". Remove the duplicate entry " + id)
    seen.add(id)
  }
}
export function stem(id: string, file: string) {
  requireThat(id === basename(file, ".json"), file + ". Match the file name to " + id)
}
export function instant(time: string, file: string) {
  const date = new Date(time)
  requireThat(Number.isFinite(+date) && date.toISOString().slice(0, 19) === time.slice(0, 19), file + ". Correct the date " + time)
}

export function text(v:unknown, name:string) {
  requireThat(typeof v === "string" && v.trim(), "Supply " + name)
  return v
}
