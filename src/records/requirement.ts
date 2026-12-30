import { check, stem } from "../schema.ts"

export type Requirement = {
  id: string
  says: string
  protects: string
  property: string
  ask: string
  for: string
}

export function requirement(value: unknown, file: string) {
  const data = check<Requirement>("requirement", value, file)
  stem(data.id, file)
  return data
}
