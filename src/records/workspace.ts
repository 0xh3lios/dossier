import { version } from "../files.ts"
import { check, requireThat, unique } from "../schema.ts"

export type Workspace = {
  version: "0.6.2"
  collections: string[]
  groups: Group[]
  properties: Topic[]
  assumptions: Topic[]
  readings?: string
  names?: string
}

export type Group = {
  title: string
  groups?: Group[]
  dossiers?: string[]
}

export type Topic = {
  id: string
  title: string
  summary: string
  children: string[]
}

export function workspace(value: unknown, file: string) {
  // A project of an earlier release would fail at its first missing field. Its owner has to know that the whole format changed.
  const written = (value as { version?: unknown } | null)?.version
  requireThat(written === undefined || written === version, file + " It was written for " +
    (written === 1 ? "Dossier 0.5 or earlier" : "Dossier " + written) + ". Dossier " + version + " reads its own format only. See docs/how-to/install.md.")
  const data = check<Workspace>("workspace", value, file)
  for (const outline of [data.properties, data.assumptions]) {
    unique(outline.map(g => g.id), file)
    unique(outline.flatMap(g => g.children), file)
  }
  return data
}

// An index such as a token or the key of a limit can name the unit of the amounts behind it.
export type Unit = {unit: string, decimals?: number}
export const names = (value: unknown, file: string) => check<Record<string, string | {name: string} & Unit>>("names", value, file)
