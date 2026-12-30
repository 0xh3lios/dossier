import { check, unique } from "../schema.ts"

export type Dossier = {
  kind: "codebase" | "system"
  title: string
  summary: string
  scope: string
  revision: string
  sections: string[]
  terms?: Term[]
  limits?: string[]
  open?: string[]
  deployments?: Deployment[]
  guidance?: string[]
}

export type Term = {
  name: string
  meaning: string
}

export type Deployment = {
  id: string
  name: string
  network: string
  address: string
  revision: string
  description: string
  contract?: string
}

export function dossier(value: unknown, file: string) {
  const data = check<Dossier>("dossier", value, file)
  unique(data.terms?.map(t => t.name) ?? [], file)
  unique(data.deployments?.map(d => d.id) ?? [], file)
  return data
}
