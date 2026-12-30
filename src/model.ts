// What the reader receives. The server, the build and the browser share these shapes.
import type { Answer, Decider } from "./authority.ts"
import type { Argument } from "./records/arguments.ts"
import type { Project } from "./records/projects.ts"
import type { Receipt, Witness } from "./records/receipt.ts"
import type { Replay } from "./records/searches.ts"
import type { Reading } from "./records/reading.ts"

export type Review = { current?: boolean, as: string, time: string, judgment: string, because?: string }
export type Standing = {
  is: "holds" | "violated" | "open" | "stands" | "read"
  reasons: string[]
  receipt?: string
  review?: Review
}
export type Item = {
  address: string, title: string, kind: string, standing?: Standing
  summary?: string, code?: string
}
export type Chain = Pick<Reading,"kind" | "networks" | "base"> & { address: string, time: string }
export type Outline = {title: string, rows: Item[]}
export type Section = {address: string, title: string, scope?: string, open?: string[],
  pages: (Item & {counts?: {total: number, stands: number, read: number}})[]}
export type Case = Item & {record: Argument}
export type Attack = { current?: boolean, time: string, prior: string, runs: string[], found: string }
export type Path = Witness & { matched?: boolean, replay?: Replay | null, problem?: string, actions?: string[] }
export type Page<T = any> = Item & {
  record: T, file: string, owner?: Item, missingSources?: string[], restsOn: string[], usedBy: string[], files: string[]
  refs: Record<string,Item>, arguments?: Case[], sections?: Section[], evidence?: Item[], kinds?: Record<string,number>
  properties?: Outline[], groups?: Outline[], latest?: Chain
  before?: Item[], after?: Item[], related?: string[]
  last?: Receipt, project?: Omit<Project,"rules">, output?: string
  search?: {scope: string, targets: Receipt["targets"], paths: Path[], attacked?: Attack | null}
  applications?: {reading:string, result:string, receipt?:string | null}[]
  answer?: Answer
  workflow?: {title:string, file:string}, handbook?: Workflow[]
}
export type Workflow = {id:string, title:string, file:string, written:boolean, open:string[]}
export type Control = Item & {category?: string, owner: string, meaning?:string, now?:string, places?:number, who?:string, when?:string,
  changes?:{who:string,wait:string,conditional:boolean}[]}
export type Directory = {
  readings: Chain[], selected?: string, settings: Control[], rights: Control[], acts: Control[]
  accounts: {id: string, kind: string, name?: string}[], people: Decider[], requirements: Item[]
}
export type Issue = { address?: string, file?: string, owner?: string, dossier?:string, addresses?:string[], reasons?: string[], count?: number }
export type Checks = { mistakes?: Issue[], run?: Issue[], unread?: Issue[], handbook?: Issue[] }
export type Source = { start:number, end:number, lines:string[], first:number, total:number }
export type Found = {answers: Item[], total?: number}

// One row for everything that a list, an outline or the search can show. Pages stay out until somebody opens them.
export type Reader = "read" | "changed" | "objected" | "unread"
type State = {is:Standing["is"], reader:Reader}
export type ClaimRow = State & {address:string, title:string, behavior:string, dossier:string, shown:Record<string,number>, cites:number, uses:number, gap?:boolean}
export type EvidenceRow = State & {address:string, title:string, kind:string, dossier:string, result:string, time?:string, uses:number}
export type BehaviorRow = {address:string, title:string, description:string, dossier:string, claims:number, open:number}
export type PropertyRow = {address:string, title:string, statement:string, topic:string, is:Standing["is"], standing:string, arguments:number}
export type AssumptionRow = {address:string, title:string, statement:string, topic:string, uses:number}
export type NamedRow = {address:string, title:string, kind:string, dossier:string}
export type DossierRow = {id:string, title:string, summary:string, group:string, sections:{address:string, title:string, behaviors:string[]}[]}
export type Subject = {id:string, title:string, summary:string}

// The reading order. It comes from the outline of the project or from the content of a built site.
export type Topic = {id:string, title:string, summary?:string, old?:boolean, related?:string[], groups:{title?:string, behaviors:string[]}[]}
export type Party = {id:string, label:string, role?:string}
export type Connection = {from:string, to:string, title:string, kind?:string, when?:string, behavior?:string}
export type Fact = {label:string, value:string, network:string, block:number, time:string, note?:string}
export type System = {id:string, title:string, group?:string, summary?:string, old?:boolean, topics:Topic[],
  map?:{nodes:Party[], connections:Connection[]}, facts?:Fact[]}

export type Catalog = {
  title:string, intro?:string, old?:boolean, systems:System[], dossiers:DossierRow[], behaviors:BehaviorRow[], claims:ClaimRow[], evidence:EvidenceRow[],
  propertyTopics:Subject[], properties:PropertyRow[], assumptionTopics:Subject[], assumptions:AssumptionRow[], named:NamedRow[], readings:Chain[]
  pins:Record<string,{repository:string, commit:string}>
  attention?:{mistakes:Issue[], run:Issue[], handbook:Issue[]}, version?:string
}
export type Passage = {ref:string, start:number, end:number, total:number, lines:string[]}
