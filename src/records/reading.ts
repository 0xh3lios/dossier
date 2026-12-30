import { check, stem, instant, unique, requireThat } from "../schema.ts"

export type Reading = {
  id: string
  kind: "observed" | "simulated"
  networks: Record<string, Block>
  files: string[]
  contracts: Record<string, string>
  holders: Holding[]
  complete: Completeness[]
  no: Holding[]
  values: Value[]
  accounts: Record<string, AccountDetail>
  base?: string
  plan?: string
  calls?: PlannedCall[]
  receipts?: string[]
  omissions?: string[]
}

export type Block = {
  block: number
  hash: string
  time: string
}

export type Holding = {
  right: string
  on: string
  per?: string
  who: string
}

export type Completeness = {
  right: string
  on: string
  per?: string
  how: string
}

export type Value = {
  setting: string
  on: string
  per?: string
  value: string | boolean | number
}

export type AccountDetail = {
  kind: "key" | "safe" | "contract" | "outside"
  needs?: number
  owners?: string[]
  modules?: string[]
  guard?: string
}

export type PlannedCall = {
  from: string
  to: string
  data: string
  value: string
}

export function reading(value: unknown, path?: string) {
  const file = path ?? "Reading"
  const data = check<Reading>("reading", value, file)
  if (path !== undefined) stem(data.id, file)
  for (const n of Object.values(data.networks)) instant(n.time, file)
  if (data.calls) requireThat(data.calls.length === data.receipts?.length, file + ". Keep one receipt per call")
  for (const [id, a] of Object.entries(data.accounts)) if (a.owners)
    requireThat(a.needs! <= a.owners.length, file + ". Check the threshold of " + id)
  const key = (row: Holding | Completeness | Value) => JSON.stringify([row.on, "right" in row ? row.right : row.setting, row.per, "who" in row ? row.who : null])
  unique([...data.holders, ...data.no].map(key), file)
  unique(data.values.map(key), file)
  unique(data.complete.map(key), file)
  return data
}
