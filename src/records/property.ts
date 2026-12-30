import { check } from "../schema.ts"

export type Property = {
  title: string
  statement: string
  standing: "description" | "conjecture" | "expectation" | "proposal" | "requirement"
  scope: string
  origin: Origin
  adopted?: Adoption
  see?: LinkTo[]
}

export type Origin = {
  source: string
  relation: "independent" | "implementation" | "unknown"
  basis: string
}

export type Adoption = {
  name: string
  source: string
}

export type LinkTo = {
  address: string
  label: string
}

export function property(value: unknown, file: string) {
  return check<Property>("property", value, file)
}
