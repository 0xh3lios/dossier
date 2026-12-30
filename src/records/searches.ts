import { check, unique, requireThat } from "../schema.ts"

export type Searches = {
  searches: Search[]
}

export type Search = {
  id: string
  title: string
  question: string
  looks_for: Target[]
  spec: string
  extension?: string
  model: string
  bounds: string
  maximum_states?: number
  start: Start
  steps: Step[]
  replays: Replay[]
}

export type Target = {
  id: string
  predicate: string
  event: string
  value: boolean
  expect: "never" | "possible"
}

export type Start = {
  kind: "made-up" | "recorded" | "reading"
  description: string
  reading?: string
  files?: string[]
  init?: string
  bind?: Record<string, string>
  trace?: string
  assumptions?: string[]
  unknowns?: string[]
  requirements?: string[]
}

export type Step = {
  action: string
  kind: "call" | "setup" | "time"
  does: string
  calls?: Call[]
  operation?: string
  omits: string[]
}

export type Replay = {
  path: string
  run: string
  test: string
  calls: string[]
  outcome: string
}

export type Call = {
  function: string
  claim: string
}

export function searches(value: unknown, file: string) {
  const data = check<Searches>("searches", value, file)
  unique(data.searches.map(s => s.id), file)
  for (const s of data.searches) {
    const where = file + " " + s.id
    unique(s.looks_for.map(t => t.id), where)
    unique(s.steps.map(t => t.action), where)
    unique(s.replays.map(r => r.path), where)
    requireThat(s.spec !== s.extension, where + ". Use a distinct extension")
  }
  return data
}
