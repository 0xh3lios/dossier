import { check } from "../schema.ts"

export type Guidance = {
  kind: "term" | "unit" | "authority" | "time" | "evidence" | "modeling" | "convention"
  title: string
  summary: string
  owner: string
  scope: string
  guidance: string[]
  limits: string[]
  review_when: string[]
  sources: string[]
  references: string[]
}

export function guidance(value: unknown, file: string) {
  return check<Guidance>("guidance", value, file)
}
