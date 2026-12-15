import type { CheckView } from "../src/types.ts";
import type { Page } from "./reader.ts";

type Topic = [heading: string, detail: string];
type Help = { title: string; topics: Topic[] };

const filters: Topic = ["Sidebar filters", "Filters narrow this collection. Select Reset to clear them. Workspace search still covers every collection."];
const guidance: Topic = ["Use of guidance", "Guidance helps interpret evidence. Checks can share a model. Review the evidence for each proposition and its starting conditions."];
const coverage: Topic = ["Coverage gaps", "Unchecked behaviors and empty inventories appear separately from the review count. Open a gap to inspect the record. A behavior with checks can still contain a claim those checks leave open."];
const review: Topic = ["Current results", "A refuted proposition can still be a current result. A counterexample alone leaves the review count unchanged."];

const applicability = {
  linked: "Read the author’s basis for connecting the model to the evidence. Implementation, Operation and Reasoning each have their own review when relevant.",
  review: "A dependency changed or went missing. Reassess the affected evidence. Rerunning Spock alone cannot renew that assessment.",
  "model-only": "The result applies to the model alone. Extending it to code or a deployment requires a separate assessment.",
  unassessed: "At least one required review is missing. Check the links to the implementation, starting conditions and supporting evidence.",
};

const startReplay: Topic = ["Start replay", "A match means at least one initial state fits the supplied fields. Other starts may remain possible. Check the operational assessment and any unknowns before applying the result."];
const bindings: Topic = ["Bindings", "A binding sets a model constant. The initializer can still assign other values to state fields. Unbound constants come from the specification and may have no effect on the proposition."];

function checkHelp(check: CheckView): Help {
  const trace = check.mode === "trace";
  const topics: Topic[] = [];
  if (trace) {
    topics.push(["Trace coverage", "A match means at least one execution fits the observations. Spock can supply missing fields and actions. Other histories may fit too."]);
    if (check.result?.status === "diverges") {
      topics.push(["Divergence", "At the reported line, no modeled execution fits the observations so far. Compare the trace input with the model at that step."]);
    }
  } else if (check.mode === "prove") {
    topics.push(["Induction", "Proved means Spock discharged the proof obligations. Whether the states of interest are reachable is a separate question."]);
  } else {
    topics.push(["Model result", "Read the proposition with its assumptions and bounds. A possibility can hold on a single path. A violation shows a counterexample in the model."]);
    if (check.result?.status === "violated") {
      topics.push(["Counterexample", "Select a step to see what changed since the previous state. The first step shows the starting values."]);
    }
  }
  if (check.start?.usage === "trace-only") {
    topics.push(["Provenance only", "The snapshot describes the source of the trace. It sets no model constants. Inspect the supplied fields in the trace itself."]);
  } else if (check.observation?.kind === "recorded" && !trace) {
    topics.push(["Recorded checkpoint", "Selected readings supply model constants. Check the initializer and the operational assessment before applying the result at that checkpoint. Subsequent actions are hypothetical."]);
  } else if (check.observation?.kind === "illustrative") {
    topics.push(["Illustrative snapshot", "These values describe a scenario. They provide no evidence of a deployment’s state."]);
  }
  if (check.result && (trace || Array.isArray(check.result.report.witnesses) || check.result.report.back_to != null)) {
    topics.push(["Execution paths","Choose a state to inspect changes. Select a field name to follow its values. A loop link returns to the repeated state. Each path shows one possible execution."]);
  }
  if (check.startTrace) topics.push(startReplay);
  if (check.support?.length) topics.push(["Supporting evidence", "Reasoning reviews the use of a result here. An assumed link keeps the conclusion conditional. Implementation records a separate comparison with the code."]);
  if (check.address.startsWith("investigations/")) {
    topics.push(["Investigation", "Compare this local check with the baseline and references to see which inputs, rules or propositions changed."]);
  }
  topics.push(["Freshness", check.freshness === "unrun" ? "No saved result is available. Refreshing the catalog reads saved work without running Spock." :
    "A current run uses the tracked inputs on file. A stale run describes earlier inputs. Compare Run inputs with Current inputs."],
    ["Applicability", applicability[check.applicability.status]]);
  return {title: trace ? "Trace check" : check.mode === "prove" ? "Proof" : "Model check", topics};
}

export function helpFor(page: Page | undefined, recent: boolean, view?: string | null): Help {
  if (page && page.kind !== "collection" && view === "connections") return {title: "Connections", topics: [
    ["Direction","Outgoing links lead to records or files the selection cites or contains. Incoming links show its owners and consumers. Select a file to see its other consumers."],
    ["Following a link","Open a title to read the record. The network icon follows its connections. Each view covers one step."],
    ["Impact","A citation can remain valid after an edit. Look for Needs attention on individual records and inspect their changed inputs before deciding what to renew."],
  ]};
  if (page?.kind === "check" && view === "model") return {title:"Spock model", topics:[
    ["Run scope","The table uses the selected model after Spock resolves inherited settings. The generated dossier_snapshot model supplies the bound constants for a checkpoint."],
    bindings,
    ["Related propositions", "Follow other propositions that use the same specification, extension and model. Their bindings, trace or search limits may differ. Other models in the same file can also use different transitions."],
    ["Properties and predicates","The selected properties share one run verdict. Inspect the named failure before drawing conclusions about the other properties. Named predicates help identify the states a temporal property refers to."],
    ["Actions and guards","The model view follows the selected next action and its calls. Guard text comes from the corresponding source. A listed branch still needs a witness to establish reachability."],
    ["Saved details","Older runs can have only the specification and model name. Refresh catalog reads files without executing a new check."],
  ]};
  if (page?.kind === "check" && view === "snapshot") return {title:"Snapshot", topics:[
    ["Starting evidence","Review the deployment, time and source. Recorded snapshots cite measurements. Illustrative snapshots supply example values."],
    bindings, startReplay,
    ["Provenance only", "A trace can cite a snapshot without binding any constants. Only the trace constrains the reconstructed path."],
  ]};
  if (page?.kind === "dossier" && view === "conditions") return {title:"Conditions", topics:[
    ["Meaning","Each condition names a distinction that matters to a decision. Several can hold at once. Select a name to see the behaviors it affects."],
    ["Links","The author connects conditions to behaviors. Each check evaluates its own proposition. The lines show associations and imply no execution order."],
    ["Spock references","A name links to a current model when its saved details identify the predicate or property. Inspect the specification for its definition."],
  ]};
  if (!page) return {title: "Record unavailable", topics: [
    ["Find a record", "Search the workspace for its name or address. If the files have changed, refresh the catalog and try again."],
  ]};
  switch (page.kind) {
    case "collection":
      switch (page.collection) {
        case "Dossiers": return {title: "Dossiers", topics: [
          ["Scope", "A codebase dossier describes one implementation. A system dossier brings together behaviors that span components."],
          ["Reading order", "Dossiers follow dossiers/navigation.json when present. The default follows collection folders. Unfiled holds new or omitted IDs. Run dossier navigation --check to review placement. Moving a dossier in the outline preserves all links."],
          ["Finding a behavior", "Filter by folder name, dossier type or behavior coverage. Expand a dossier for its behavior sections and propositions. Evidence follows the sections and contains the supporting proofs, calculations and executions."],
          filters,
        ]};
        case "Investigations": return {title: "Investigations", topics: [
          ["Decision records", "Open an investigation to compare alternatives, the evidence behind them and the author’s finding."],
          ["Finding status", "Open investigations have no saved finding. A retained finding belongs to the saved comparison. A withdrawn finding needs a fresh review."],
          filters,
        ]};
        case "Guidance": return {title: page.parent ? "Guidance folders" : "Guidance", topics: [
          ["Subjects", "Open a folder to browse its entries and subfolders. An entry keeps its address when it moves between folders."],
          ["Review status", "Filter by kind and review status. Open an entry to check its scope, owner, sources and reasons to revisit it."],
          guidance, filters,
        ]};
        case "Changes": return recent ? {title: "Recent changes", topics: [
          ["Activity window", "By default the feed shows the latest activity per record in the past 30 days. Choose “Include older records” to go further back when available."],
          ["Saved dates", "Dates come from model runs, evidence assessments and guidance reviews. Use version control for the full edit history."],
          ["Detected changes", "“Detected” marks a difference between catalog reads in this tab. Select “Refresh catalog” to compare again. Reloading the page clears these comparisons."],
          review,
        ]} : {title: "Needs attention", topics: [
          ["Review count", "This feed covers stale inputs, open checks, affected investigations and guidance awaiting review. Each record counts once."],
          review,
          ["Recent changes", "Switch to Recent changes to see saved work and changes detected in this tab, including records that need no review."],
          coverage,
        ]};
      }
    case "dossier":
    case "section": return {title: page.kind === "dossier" ? "Dossier" : "Section", topics: [
      ["Behavior inventory", "Select a behavior to read its rule or a result to inspect its proposition. Conditions, when present, connect operating circumstances to the relevant behaviors."],
      ["Inputs", "Model inputs come from the specification. Snapshot inputs can include measured or illustrative values. A trace can cite a snapshot solely for provenance. Open a proposition to inspect initialization and the operational assessment."],
      ["Coverage goals", "Authors describe what the dossier or section should explain and what they still need to establish. An empty list means no further work is listed. Inspect the propositions and their limits independently."],
      ["Coverage", "“Unchecked” lists behaviors with no propositions. A dash means the column has no proposition. “With limits” shows the author’s stated limitations."],
      filters,
    ]};
    case "behavior": return {title: "Behavior", topics: [
      ["Relationships", "Follow either participant to see incoming and outgoing links. Direction depends on the kind. An accounting effect can reach a beneficiary without a call. A verdict applies to the named proposition alone."],
      ["Rule and limits", "Look for when the operation can fail, what stays unchanged and where the rule stops applying."],
      ["Propositions", "Each proposition states a claim about this behavior. A Spock check evaluates it under specific conditions. Several model properties can support one verdict. Open the proposition to inspect the result, limits and evidence."],
      ["Evidence", "Follow source links to the cited lines. For operational claims, check the deployment, checkpoint and assumptions."],
    ]};
    case "check": return checkHelp(page.check);
    case "investigation": return {title: "Investigation", topics: [
      ["Comparison", "Compare propositions, assumptions and checkpoints before selecting “Differences only”. Select a proposition to inspect its run and evidence."],
      ["Shared inputs", "Some groups require matching snapshots, bindings and declared initializers. Compare actual initializers and assumptions as well. Even identical settings can describe different behavior in different specifications."],
      ["Alternatives", "The author groups alternatives by shared premises and outcomes. Compare opens a pair. Check the actual constants, actions and properties to see what changed. The Propositions tab includes both references and local propositions."],
      ["Authored finding", "The finding covers the full saved comparison, even when you select a different pair of propositions. A change can invalidate the finding while individual checks remain current."],
    ]};
    case "evidence": return {title: "Evidence", topics: [
      ["Theorem", "A proved receipt records Lean’s inspection of a named declaration. Check its type, assumptions and reported axioms. A stale receipt belongs to earlier inputs."],
      ["Calculation and execution", "A host reviewer records the output and method. Reproduce the exercise before relying on a new input or implementation."],
      ["Reasoning", "A linked check has a separate assessment of how this evidence applies. A changed proof can reopen that assessment while the Spock result stays current."],
    ]};
    case "guidance": return {title: "Guidance entry", topics: [
      guidance,
      ["Scope and review", "Check the owner, sources and last review. The review conditions identify changes that could invalidate this interpretation."],
      ["Records citing this guidance", "These links show direct citations. Open a record to see how it uses the entry and assess any downstream effects."],
    ]};
  }
}
