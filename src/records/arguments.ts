import { check, unique, requireThat } from "../schema.ts"

export type Arguments = {
  arguments: Argument[]
}

export type Argument = {
  id: string
  conclusion: string
  role: "supports" | "challenges" | "qualifies"
  evidence: string[]
  assumptions: LocalAssumption[]
  reasoning: string
  limit: string
  result?: "holds" | "violated" | "open"
  scenario?: Scenario
}

export type LocalAssumption = {
  id: string
  kind: "restriction" | "external" | "provider" | "measurement" | "open"
  statement: string
  shared?: string
  source?: string
  basis?: string
}

export type Scenario = {
  title: string
  outcome: "breaks" | "blocked" | "conditional"
  steps: string[]
  result: string
  remedy?: string
}

export function argumentFile(value: unknown, file: string) {
  const data = check<Arguments>("arguments", value, file)
  for (const a of data.arguments) {
    unique(a.assumptions.map(s => s.id), file + " " + a.id)
    if (a.conclusion.startsWith("properties/")) requireThat(a.evidence.every(e => e.includes("/claims/")), file + " " + a.id + ". Cite claims for a property")
  }
  return data
}
