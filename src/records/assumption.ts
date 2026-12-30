import { check } from "../schema.ts"

export type Assumption = {
  title: string
  statement: string
}

export function assumption(value: unknown, file: string) {
  return check<Assumption>("assumption", value, file)
}
