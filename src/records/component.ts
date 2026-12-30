import { check, unique } from "../schema.ts"

export type Component = {
  title: string
  source: string
  type?: string
  purpose: string
  state?: Record<string, string>
  operations: Operation[]
  omits?: Omission[]
}

export type Operation = {
  name: string
  title: string
  condition?: string
  effect: string
  refusal?: string
  calls?: string[]
  claims?: string[]
  steps?: Substep[]
}

export type Omission = {
  calls: string[]
  reason: string
}

export type Substep = {
  title: string
  detail?: string
  via?: string
}

export function component(value: unknown, file: string) {
  const data = check<Component>("component", value, file)
  unique(data.operations.map(o => o.name), file)
  return data
}
