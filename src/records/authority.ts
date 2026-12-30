import { check, unique, requireThat } from "../schema.ts"

export type Authority = {
  contracts: Contract[]
  rights: Right[]
  settings: Setting[]
  acts: Act[]
}

export type Contract = {
  id: string
  title: string
  source: string
}

export type Right = {
  id: string
  title: string
  allows: string
  asked: string
  read?: string
  per?: string
  same_as?: Delegation
  outside?: string
  decider?: Decider
  given?: Change[]
  taken?: Change[]
}

export type Setting = {
  id: string
  kind: "limit" | "rate" | "price" | "delay" | "stop" | "address" | "list" | "code" | "record"
  title: string
  meaning: string
  if_wrong: string
  read: string
  unit?: string
  decimals?: number
  fields?: string[]
  words?: string[]
  top?: string
  per?: string
  default?: string
  set: Setter[]
  used_by: Consumer[]
}

export type Act = {
  id: string
  title: string
  by: (string | "self" | "anybody")[]
  at: string
  covers?: string[]
  sets?: Write[]
  effect?: string
  needs?: string
  while?: string[]
  waits?: Wait
  after?: string
  carries?: string
  only?: string
}

export type Delegation = {
  right?: string
  at: string
}

export type Decider = {
  who: string
  people: string
}

export type Change = {
  by: (string | "self" | "anybody")[]
  with: string
  at: string
  effect?: string
  needs?: string
  while?: string[]
  waits?: Wait
}

export type Setter = {
  by: (string | "self" | "anybody")[]
  with: string
  at: string
  effect: string
  needs?: string
  while?: string[]
  waits?: Wait
  after?: string
  to?: number | "top"
}

export type Consumer = {
  by: string
  at: string
  for: string
}

export type Write = {
  setting: string
  with: string
  effect: string
  needs?: string
  to?: number | "top"
}

export type Wait = {
  setting: string
  for: string
}

export function authority(value: unknown, file: string) {
  const data = check<Authority>("authority", value, file)
  const members = [...data.rights, ...data.settings, ...data.acts]
  unique([...data.contracts, ...members].map(x => x.id), file)
  for (const m of members) requireThat(data.contracts.some(c => c.id === m.id.split(".")[0]), file + ". Define the contract for " + m.id)
  return data
}
