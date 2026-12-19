import type { SpockResult } from "./spock.ts";

// Authored data. Only a native Spock specification defines executable rules.
export type GuidanceEntry = {
  kind: "term" | "unit" | "authority" | "time" | "evidence" | "modeling" | "convention";
  title: string;
  summary: string;
  owner: string;
  scope: string;
  guidance: string[];
  limitations: string[];
  reviewWhen: string[];
  sources: string[];
  references: string[];
};
export type GuidanceView = GuidanceEntry & {
  id: string;
  manifest?: string;
  status: "draft" | "ready" | "review";
  usedBy: string[];
  changed: string[];
  reviewedAt?: string;
};
export type Snapshot = {
  kind: "recorded" | "illustrative";
  asOf: string;
  source: string;
  deployment?: string;
  block?: {
    network: string;
    number: number;
    hash: string;
    address: string;
    peers?: Record<string, string>;
  };
  values: Record<string, boolean | number | string>;
};
export type Mapping = {
  init: string;
  bind: Record<string, string>;
  assumptions?: string[];
  unknowns?: string[];
};
export type Start = {
  basis: "model" | "recorded" | "illustrative" | "unavailable";
  usage: "model" | "bindings" | "trace-only";
  expectedInit?: string;
  assumptions: string[];
  unknowns: string[];
  defaults: string[];
  compatibility?: "matches" | "diverges" | "inconclusive" | "error";
  issues: string[];
};
export type Check = {
  support?: Support[];
  guidance?: string[];
  id: string;
  title: string;
  scope?: "design" | "operational" | "counterfactual";
  intent?: "safety" | "possibility" | "preservation" | "progress" | "policy" | "conformance";
  boundary?: string;
  spec: string;
  extension?: string;
  model: string;
  mode?: "check" | "trace" | "prove";
  trace?: string;
  snapshot?: string;
  mapping?: string;
  startTrace?: string;
  bind?: Record<string, string>;
  evidence?: string[];
  implementationEvidence?: string[];
  assumptions?: string[];
  maxStates?: number;
};
// Domain participants have stable, workspace-wide keys. They need no local
// dossier or deployed identity. A direction describes one authored meaning.
export const relationshipKinds = ["call", "authority", "configuration", "accounting", "dependency", "message"] as const;
export type Relationship = {
  id: string;
  title: string;
  from: string;
  to: string;
  kind: typeof relationshipKinds[number];
  when?: string;
  check?: string; // Optional local check id, never a verdict for the relationship.
};
export type Behavior = {
  propositions?: Proposition[];
  example?: Example;
  relationships?: Relationship[];
  support?: Support[];
  guidance?: string[];
  id: string;
  title: string;
  description: string;
  implications?: string[];
  participants?: string[];
  sources?: string[];
  assumptions?: string[];
  unchanged?: string[];
  refusal?: string;
  limitations?: string[];
  checks: Check[];
};
// Author-maintained expectations for this scope. Evidence comes from its behaviors.
export type CoverageGoal = { target: string; remaining: string[] };
export type Module = { id: string; title: string; coverageGoal?: CoverageGoal; behaviors: Behavior[] };
export type Deployment = { name: string; network: string; address: string; revision: string; description: string };
// Conditions name distinctions that matter to a behavior. Predicate names
// point readers to Spock. These descriptions cannot change model execution.
export type Condition = {
  id: string;
  title: string;
  meaning: string;
  behaviors: string[]; // Local section/behavior addresses
  predicates?: string[];
  limits?: string[];
};
export type Dossier = {
  facts?: EvidenceRecord[];
  guidance?: string[];
  kind: "codebase" | "system";
  title: string;
  summary: string;
  revision: string;
  scope?: string;
  actors?: Record<string, string>;
  state?: Record<string, string>;
  conditions?: Condition[];
  coverageGoal?: CoverageGoal;
  relationships?: string[];
  limitations?: string[];
  deployments?: Record<string, Deployment>;
  deploymentFiles?: Record<string, string>;
  modules: Module[];
};
export type ComparisonGroup = {
  id: string;
  title: string;
  premises: string[];
  sameBindings?: boolean;
  outcomes: string[];
  // Each check is a baseline/uses address or an id local to this investigation.
  alternatives: { check: string; change: string }[];
};
export type Investigation = {
  support?: Support[];
  guidance?: string[];
  title: string;
  objective: string;
  question?: string;
  baseline?: string;
  uses?: string[];
  groups?: ComparisonGroup[];
  assumptions?: string[];
  limitations?: string[];
  checks: Check[];
  conclusion?: { text: string; comparison: string };
};

// Read model shared by agents and the Explorer.
export type Result = SpockResult & {
  startReplay?: SpockResult & { digest: string };
  engine: string;
  checkedAt: string;
  digest: string;
  inputs: Record<string, string>;
};
export type Link = {
  status: "linked" | "review" | "unassessed" | "model-only";
  changed: string[];
  basis?: string;
  assessedAt?: string;
};
export type Layer = "implementation" | "operation" | "reasoning";
export type Applicability = Link & Partial<Record<Layer, Link>>;
export type CheckView = Check & {
  scope: NonNullable<Check["scope"]>;
  start?: Start;
  address: string;
  freshness: "current" | "stale" | "unrun";
  changed: string[];
  applicability: Applicability;
  observation?: Snapshot;
  deploymentOwners?: { id: string; dossier: string; manifest: string; revision?: string }[];
  result?: Result;
};
// These passages belong to the behavior. Authored explanations are separate
// from the receipts and assessments of the native checks they interpret.
export type Use = {
  role: "supports" | "challenges" | "illustrates" | "assumes";
  basis: string;
  location?: string;
} & ({check: string} | {fact: string} | {rule: string});
export type Proposition = {
  id: string;
  statement: string;
  when?: string;
  exception?: string;
  consequence?: string;
  gap?: string;
  uses: Use[];
};
export type Example = {
  kind: "sequence" | "comparison" | "branches";
  title: string;
  origin: string;
  start?: string;
  columns: string[];
  rows: string[][];
  propositions: string[];
};
export type CertoraRule = {
  name: string;
  title: string;
  lines: string;
  kind: "rule" | "invariant";
  methods?: string[];
  requires?: string[];
};
export type CertoraBuild = {
  selection: string;
  prover: string;
  compiler: string;
  optimizerRuns: number | null;
  viaIR: boolean;
  runtimeHash: string;
};
export type CertoraRun = {
  id: string;
  provenance: string;
  title: string;
  version: string;
  compiler: string;
  recorded?: string;
  dependencies?: string[];
  source: string;
  spec: string;
  config: string;
  report: string;
  reportHash?: string;
  inputs: string;
  inputsHash?: string;
  assumptions: string[];
  limits: string[];
  rules: CertoraRule[];
};
export type CertoraDetail = {
  base?: string;
  methods?: { method:string; selected:boolean; reported:string[] }[];
  reasons: string[];
};
export type CertoraView = Omit<CertoraRun, "rules"> & {
  build?: CertoraBuild;
  changed: string[];
  files: string[];
  revision?: string;
  rules: (CertoraRule & {
    outcome: "verified" | "violated" | "inconclusive" | "missing";
    detail?: CertoraDetail;
    issues: string[];
  })[];
};
export type BehaviorView = Omit<Behavior, "checks"> & {
  address: string; checks: CheckView[]; propositions?: Proposition[]; example?: Example;
};
export type ModuleView = Omit<Module, "behaviors"> & { manifest?: string; behaviors: BehaviorView[] };
export type DossierView = Omit<Dossier, "modules"> & { models?: import("./structure.ts").Structure; certora?: CertoraView[]; deploymentIssues?: Record<string, string>; id: string; manifest?: string; modules: ModuleView[] };
export type InvestigationView = Omit<Investigation, "checks" | "conclusion"> & {
  manifest?: string;
  comparison?: string;
  conclusion?: string;
  conclusionStale?: boolean;
  groupIssues?: string[];
  id: string;
  references: CheckView[];
  checks: CheckView[];
};
export type Catalog = { evidence?: EvidenceView[]; dossiers: DossierView[]; investigations: InvestigationView[]; guidance?: GuidanceView[] };

// A link describes a human argument for using evidence, never an automatic
// translation between a mathematical theorem, a search and an implementation.
export type Support = {
  record: string;
  relation: "reviewed" | "assumed" | "differential";
  basis: string;
};
type Fact = {
  id: string;
  title: string;
  statement: string;
  assumptions: string[];
  limits: string[];
  files: string[];
};
export type EvidenceRecord = Fact & (
  | { kind: "theorem"; project: string; module: string; declaration: string }
  | { kind: "calculation" | "execution"; method: string; output: string }
);
export type Proof = { toolchain: string; version: string; module: string; declaration: string; type: string; axioms: string[] };
export type EvidenceReceipt = {
  address: string;
  inputs: Record<string,string>;
  recordedAt: string;
  status: "proved" | "calculated" | "executed" | "failed" | "unavailable";
  basis: string;
  proof?: Proof;
};
export type EvidenceView = EvidenceRecord & {
  address: string;
  owner: string;
  manifest: string;
  status: EvidenceReceipt["status"] | "open" | "stale";
  changed: string[];
  usedBy: string[];
  receipt?: EvidenceReceipt;
};
