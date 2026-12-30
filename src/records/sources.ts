import { check } from "../schema.ts"

export type Sources = {
  sources: Record<string, Pin>
}

export type Pin = {
  repository: string
  commit: string
  checkout?: string
  files: Record<string, string>
}

export function sources(value: unknown, file: string) {
  return check<Sources>("sources", value, file)
}
