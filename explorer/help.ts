import type { CheckView } from "../src/types.ts";
import type { Page } from "./reader.ts";
import { hasBranchingPrefix } from "./evidence.ts";

type Topic = [heading: string, detail: string];
type Help = { title: string; topics: Topic[] };

const filters: Topic = ["Sidebar filters", "Filters narrow this collection. Select Reset to clear them. Search still covers all records in this reader."];
const guidance: Topic = ["Use of guidance", "Guidance helps interpret evidence. Checks can share a model. Review the evidence for each proposition and its starting conditions."];
const coverage: Topic = ["Coverage gaps", "Empty inventories, missing propositions and explicit gaps appear separately from the review count. Open a gap to inspect the record. A behavior with checks can still contain a claim those checks leave open."];
const review: Topic = ["Current results", "A refuted proposition can still be a current result. A counterexample alone leaves the review count unchanged."];

const applicability = {
  linked: "Reviewed means the saved assessment still matches its inputs. Read the author’s basis for applying this result to the implementation, starting conditions or reasoning.",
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
    topics.push(["Model result", "Read the property with its assumptions and bounds. One path can establish a possibility. Ruling it out requires accounting for every permitted path."]);
    if (hasBranchingPrefix(check.result)) {
      topics.push(["Search and trace", "The trace ends where the branching property fails. That can be the starting state. The result depends on which continuations are possible from there. The distinct state count covers the search, including states outside the trace when present."]);
    } else if (check.result?.status === "violated" && Array.isArray(check.result.report.trace) && check.result.report.trace.length) {
      topics.push(["Counterexample", "The first step shows the starting values. Select a later step to see what changed. A loop shows which state the path returns to."]);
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
  if (page?.kind === "dossier" || page?.kind === "section" || page?.kind === "behavior") {
    const scope:Topic = ["Selection", "Follow an evidence label under a statement to inspect its basis. The numbered link returns to that sentence. Choose All propositions to see the evidence for the whole behavior."];
    if (view === "implementation") return {title:"Code & verification",topics:[
      ["Scope", "A dossier lists the sources and verification attached to the implementation. A module narrows the list to its behaviors. A behavior opens the cited code. A citation opens the claim and puts the selected evidence first."],
      ["Source", "Pick a cited range or a declaration to start reading. Show context includes adjacent lines. Full file opens the original source. Names in the list are reading aids. The cited lines can omit operations and include declarations outside the claim."],
      ["Revision", "Start with the source revision and the operations in scope. A result for one build still needs evidence of a match before it applies to a deployment."],
      ["Saved verification", "A Certora rule describes a class of calls under its assumptions. A verified invariant also needs a base case and preservation. Read the named CVL lines and prerequisites. Explorer checks saved inputs and results without running the Prover."],
      ["Execution tests", "Executed describes the recorded run. A named test can illustrate one outcome. Model comparison explains how an execution was used to assess a Spock check. Other inputs and call orders can remain open."],
      ["Correspondence", "Check how the author compared the model with the implementation. A proof about code and a model result can each hold while describing different cases."],
      scope,
    ]};
    if (view === "models") return {title:"Models & proofs",topics:[
      ["Executable model", "Components describe reusable operations. The map follows direct calls between their Spock definitions. A static call can lie on a branch that the selected inputs never reach. Open an operation to see the inputs, effect, refusal and source."],
      ["Execution environments", "Compare the starting state, choices and stopping conditions. The same operations can serve different environments. Numbered steps explain an authored order. Separate branches compare alternatives. Only a recorded witness or counterexample shows an actual run."],
      ["Retained state", "A single transition can perform several calculations and keep only flags. The search counts distinct states. A trace may show only some of them or revisit a state. The count alone tells you little about how many calls or intermediate balances the model examined."],
      ["Possible and guaranteed", "A witness establishes one possible sequence. A guarantee also has to account for other admitted choices, including inaction where allowed."],
      ["Theorems", "Lean checks a declaration in its own definitions. Inspect its assumptions and how the author relates them to the implementation or a model reduction."],scope,
    ]};
    if (view === "operations") return {title:"Operations",topics:[
      ["Checkpoint", "Read the installation, network and time together. Recorded inputs describe a measurement. Illustrative inputs describe a scenario. Each subsequent call is hypothetical unless separately observed."],
      ["Exact values", "Check units, rounding and reservations before using a calculated amount. Inspect unknowns and assumptions alongside the measured fields."],
      bindings,startReplay,scope,
    ]};
  }
  if (page?.kind === "check" && view === "model") return {title:"Spock model", topics:[
    ["Run scope","The table uses the selected model after Spock resolves inherited settings. The generated dossier_snapshot model supplies the bound constants for a checkpoint."],
    bindings,
    ["Related checks", "Follow other checks that use the same specification, extension and model. Their bindings, trace or search limits may differ. Other models in the same file can also use different transitions."],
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
    ["Links","The author connects conditions to behaviors. One check can evaluate several properties. The lines show associations and imply no execution order."],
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
          ["Finding a behavior", "Filter by folder name, dossier type or behavior coverage. Expand a module to find its behaviors. Each lists the authored propositions or the existing Spock checks. The Evidence folder holds proofs, calculations and execution tests."],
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
          ["Changed inputs", "Several records can depend on the same file. A changed balance can withdraw a finding while the mathematical proof and model results remain current. Inspect the affected uses before carrying an amount forward."],
          ["Review count", "This feed covers changed inputs and verification, unresolved checks, affected claims and investigations, and guidance awaiting review. Each record counts once."],
          review,
          ["Recent changes", "Switch to Recent changes to see saved work and changes detected in this tab, including records that need no review."],
          coverage,
        ]};
      }
    case "dossier":
    case "section": return {title: page.kind === "dossier" ? "Dossier" : "Module", topics: [
      ["Behavior inventory", "Select a behavior for the whole mechanism or a proposition to go to that sentence. The totals count authored propositions and Spock checks separately. One check can inform several propositions."],
      ["Dossier views", "Code & verification follows cited source, saved Certora results and execution tests. Models & proofs covers possible executions and mathematical results. Operations explains which measurements and assumptions constrain the starting state. A narrower selection shows only the relevant views."],
      ["Coverage goals", "Authors describe what the dossier or module should explain and what they still need to establish. An empty list means no further work is listed. Inspect the propositions and their limits independently."],
      ["Coverage", "“Open” finds behaviors with missing evidence or unresolved uses. “With limits” shows behaviors with an explicit limit or exception. A current counterexample can be a settled result."],
      filters,
    ]};
    case "behavior": return {title: "Behavior", topics: [
      ["Reading a behavior", "The tabs cover the whole behavior. To focus on a single statement, follow the evidence label or checkpoint beneath it. Numbers under an example lead to the statements it illustrates."],
      ["Relationships", "Follow either participant to see incoming and outgoing links. Direction depends on the kind. An accounting effect can reach a beneficiary without a call. A check verdict applies to the selected model and its properties."],
      ["Rule and limits", "Look for when the operation can fail, what stays unchanged and where the rule stops applying."],
      ["Propositions", "A proposition is one claim a reader could dispute. Read its conditions, exception and the reason for each citation. A check can inform several claims. A claim can also rely on an implementation rule, a calculation or a theorem."],
      ["Challenged or open", "A challenge points to contrary evidence. An open claim needs further evidence. A review warning means the saved basis cannot carry the original interpretation yet."],
      ["Evidence", "Each outcome belongs to the cited result. A proved bound can count against a claim about what a payment can achieve. Show references adds identifiers, links to results and source lines."],
    ]};
    case "check": return checkHelp(page.check);
    case "investigation": return {title: "Investigation", topics: [
      ["Comparison", "Read the change at the head of each column. Compare assumptions, checkpoints and selected properties before choosing “Differences only”. Open a column heading for the check and its evidence."],
      ["Shared inputs", "Some groups require matching snapshots, bindings and declared initializers. Compare actual initializers and assumptions as well. Even identical settings can describe different behavior in different specifications."],
      ["Alternatives", "The author groups alternatives by shared premises and outcomes. Compare opens a pair. Check the actual constants, actions and properties to see what changed. Open Spock checks for both referenced and local checks."],
      ["Finding", "The finding covers the full saved comparison, even when you select a different pair of checks. A change can invalidate the finding while individual checks remain current."],
    ]};
    case "evidence": return {title: "Evidence", topics: [
      ["Theorem", "A proved receipt records Lean’s inspection of a named declaration. Check its type, assumptions and reported axioms. A stale receipt belongs to earlier inputs."],
      ["Calculation and execution", "A host reviewer records the output and method. Repeat the calculation or test before applying it to a new input or implementation."],
      ["Reasoning", "A reasoning review records how this evidence applies to a check. A changed proof can reopen that assessment while the Spock result stays current."],
    ]};
    case "guidance": return {title: "Guidance entry", topics: [
      guidance,
      ["Scope and review", "Check the owner, sources and last review. The review conditions identify changes that could invalidate this interpretation."],
      ["Records citing this guidance", "These links show direct citations. Open a record to see how it uses the entry and assess any downstream effects."],
    ]};
  }
}
