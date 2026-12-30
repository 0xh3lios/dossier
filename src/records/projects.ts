import { check, unique, requireThat } from "../schema.ts"

export type Projects = {
  projects: Project[]
}

export type Project = {
  id: string
  title: string
  provenance: string
  version: string
  compiler: string
  source: string
  spec: string
  config: string
  dependencies?: string[]
  places?: Record<string,string>
  assumptions: string[]
  limits: string[]
  rules: Rule[]
  sanity: string[]
  origin?: ProjectOrigin
}

export type Rule = {
  name: string
  title: string
  kind: "rule" | "invariant"
  lines: string
  methods?: string[]
  requires?: string[]
  origin?: RuleOrigin
}

export type ProjectOrigin = {
  file: string
  blob: string
}

export type RuleOrigin = {
  name: string
  kind: string
  line: number
  file?: string
  blob?: string
  use_line?: number
  note?: string
}

export function projects(value: unknown, file: string) {
  const data = check<Projects>("projects", value, file)
  unique(data.projects.map(p => p.id), file)
  for (const p of data.projects) {
    unique(p.rules.map(r => r.name), file + " " + p.id)
    for (const from of Object.keys(p.places ?? {}))
      requireThat([p.source,...p.dependencies ?? []].some(x => x.startsWith(from+"/")), file + " " + p.id + ". No file of this project comes from " + from)
    const done = new Set<string>()
    function visit(id: string, trail: string[]) {
      if (done.has(id)) return
      const rule = p.rules.find(r => r.name === id)
      requireThat(rule, file + " " + p.id + ". Name a rule of this project instead of " + id)
      if (trail.includes(id)) {
        // Invariants may rest on each other. The prover assumes each one only before the call, so one induction covers them all.
        const circle = trail.slice(trail.indexOf(id))
        requireThat(circle.every(name => p.rules.find(r => r.name === name)?.kind === "invariant"),
          file + " " + p.id + ". Only invariants may rest on each other. Check " + circle.join(", "))
        return
      }
      for (const dep of rule.requires ?? []) visit(dep, [...trail, id])
      done.add(id)
    }
    for (const r of p.rules) visit(r.name, [])
  }
  return data
}
