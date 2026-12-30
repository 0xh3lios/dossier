import { order } from "../files.ts"
import { check, instant, unique, requireThat } from "../schema.ts"

export type Receipt = {
  subject: string
  time: string
  tools: Tool[]
  options: string[]
  inputs: Dependency[]
  outputs: Artifact[]
  outcome: "finished" | "unfinished" | "failed" | "unavailable"
  note: string
  proof?: ProofResult
  targets?: TargetResult[]
  rules?: RuleResult[]
  sanity?: TestResult[]
  setup?: SetupResult
}

export type Tool = {
  name: string
  version: string
}

export type Dependency = {
  kind: "record" | "file"
  name: string
  hash: string
}

export type Artifact = {
  path: string
  hash: string
}

export type ProofResult = {
  module: string
  declaration: string
  type: string
  axioms: string[]
}

export type TargetResult = {
  id: string
  states: number
  complete: boolean
  reached: boolean
  paths: Witness[]
}

export type RuleResult = {
  name: string
  result: "verified" | "violated" | "inconclusive" | "missing"
  methods: TestResult[]
}

export type TestResult = {
  name: string
  result: "passed" | "failed" | "inconclusive" | "missing"
}

export type SetupResult = {
  reading: string
  complete: boolean
  missing: string[]
  cases: CaseResult[]
}

export type Witness = {
  trace: Artifact
  steps: number
}

export type CaseResult = {
  key: CaseKey
  result: "holds" | "fails" | "not read"
  note: string
}

export type CaseKey = {
  on: string
  item: string
  per?: string
  subject?: string
}

export function receipt(value: unknown, file: string) {
  const data = check<Receipt>("receipt", value, file)
  instant(data.time, file)
  requireThat(data.inputs[0].kind === "record" && data.inputs[0].name === data.subject, file + ". Put the subject first")
  unique(data.inputs.map(i => i.kind + "/" + i.name), file)
  unique(data.outputs.map(o => o.path), file)
  unique(data.targets?.map(t => t.id) ?? [], file)
  unique(data.rules?.map(r => r.name) ?? [], file)
  unique(data.setup?.cases.map(({ key: k }) => JSON.stringify([k.on, k.item, k.per, k.subject])) ?? [], file)
  for (const list of [data.outputs.slice(1).map(o => o.path),data.proof?.axioms ?? [],data.setup?.missing ?? [],
    data.inputs.slice(1).map(i => i.kind+"/"+i.name)]) {
    requireThat(list.every((id,i) => !i || order(list[i-1],id) <= 0),file + ". Sort the inputs and results in byte order")
  }
  return data
}

export function receiptName(subject:string,reading?:string) {
  const [owner,kind,id] = subject.split("/")
  if (owner === "requirements") {
    requireThat(reading && reading.startsWith("readings/"),"Choose a reading for " + subject)
    return "requirement-"+kind+"@"+reading.slice(9)
  }
  return kind+"-"+id
}
