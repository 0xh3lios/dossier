// Where the code behind a page stands. The browser and the build ask for the same places, so a built site has what a reader opens.
import type { Page } from "./model.ts"

const range = /"(@?[^"\s#]+\.\w+#L\d+(?:-L\d+)?)"/g

// The code that a piece of evidence is about. A theorem is found by its name.
export function placeOf(p:Page):string | undefined {
  const r = p.record
  switch (p.kind) {
    case "rule": return p.project && p.project.spec+"#"+r.lines
    case "proof": {
      const file = p.files.find(name => name.endsWith("/"+r.module.replaceAll(".","/")+".lean")) ?? p.files.find(name => name.endsWith(".lean"))
      return file && file+"::"+r.declaration.split(".").at(-1)
    }
    case "search": return r.spec
    case "run": case "calculation": return r.files.find((name:string) => !/\.(json|jsonl|toml)$/.test(name)) ?? r.files[0]
  }
}

export function placesOf(p:Page):string[] {
  const main = placeOf(p), listed = [...JSON.stringify(p).matchAll(range)].map(m => m[1])
  return [...new Set([...main ? [main] : [],...listed])]
}

// One request has one name, whether a server answers it or a file of a built site does.
export function key(command:string,args:string[],options:Record<string,string | undefined> = {}) {
  const query = new URLSearchParams()
  for (const arg of args) query.append("arg",arg)
  for (const [k,v] of Object.entries(options)) if (v) query.set(k,v)
  return command+(query.size ? "?"+query : "")
}
// The file of a built site that holds an answer. Each dossier has one, so a visitor loads only what they open.
export function fileOf(command:string,args:string[],options:Record<string,string | undefined> = {}) {
  const last = (id?:string) => id?.split("/").at(-1) ?? "latest"
  if (command === "directory") return "authority/"+last(options.reading)
  if (command === "ask") return ["setup","diff"].includes(args[0]) ? "requirements/"+last(args.at(-1)) : "accounts"
  return "records/"+args[0].split("/")[0]
}
