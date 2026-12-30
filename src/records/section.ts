import { check, stem, unique, requireThat } from "../schema.ts"

export type Section = {
  id: string
  title: string
  scope?: string
  open?: string[]
  behaviors: Behavior[]
}

export type Behavior = {
  id: string
  title: string
  description: string
  claims: Claim[]
  sources: string[]
  refusal?: string
  limits?: string[]
  links?: Link[]
  example?: Example
  guidance?: string[]
}

export type Claim = {
  id: string
  statement: string
  when?: string
  exception?: string
  consequence?: string
  gap?: string
  evidence: Use[]
}

export type Link = {
  from: string
  to: string
  kind: "call" | "accounting" | "dependency" | "message"
  title: string
  when?: string
}

export type Example = {
  kind: "sequence" | "comparison" | "branches"
  title: string
  origin: string
  start?: string
  columns: string[]
  rows: string[][]
  claims: string[]
}

export type Use = {
  from: string
  role: "supports" | "challenges" | "illustrates" | "assumes"
  shows: string
  at?: string
}

export function section(value: unknown, file: string) {
  const data = check<Section>("section", value, file)
  stem(data.id, file)
  unique(data.behaviors.map(b => b.id), file)
  for (const b of data.behaviors) {
    const where = file + " " + b.id
    unique(b.claims.map(c => c.id), where)
    for (const c of b.claims) unique(c.evidence.map(e => JSON.stringify([e.from, e.at])), where + "/" + c.id)
    if (b.example) {
      requireThat(b.example.rows.every(row => row.length === b.example!.columns.length), where + ". Match rows to columns")
      for (const id of b.example.claims) requireThat(b.claims.some(c => c.id === id), where + ". Cite a claim on this behavior for " + id)
    }
  }
  return data
}
