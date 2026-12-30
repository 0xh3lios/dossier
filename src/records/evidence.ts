import { check, unique, requireThat } from "../schema.ts"

export type Evidence = {
  evidence: EvidenceItem[]
}

export type EvidenceItem = {
  id: string
  kind: "run" | "calculation" | "proof"
  title: string
  shows: string
  assumptions: string[]
  limits: string[]
  files: string[]
  tools?: string[]
  command: string[]
  output: string
  readings?: string[]
  project?: string
  module?: string
  declaration?: string
}

export function evidence(value: unknown, file: string) {
  const data = check<Evidence>("evidence", value, file)
  unique(data.evidence.map(e => e.kind + "/" + e.id), file)
  for (const e of data.evidence) {
    const inputs = [...e.files,...e.tools ?? []]
    unique(inputs,file + " " + e.id)
    requireThat(!inputs.includes(e.output),file + " " + e.id + ". Choose a separate output")
  }
  return data
}
