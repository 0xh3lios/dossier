# Dossier documentation

Use [Dossier](../README.md) with a coding agent that can read your repository and run the plugin, such as Codex or Claude Code. You can start with a question about existing code, a decision at a particular block or a change you want to test. The agent can show you the evidence it found, the model it ran and the cases that remain open.

[First conversation](#first-conversation) · [Tutorials](#tutorials) · [How-to guides](#how-to-guides) · [Explanation](#explanation) · [Reference](#reference)

## First conversation

[Install the plugin](how-to/workspace.md#install-the-plugin-locally) and ask **Explore** to read the bundled Oracle Security Module (OSM) example. Node.js is enough to read the saved evidence offline.

> Use Dossier Explore on the bundled OSM example. If an operator stops updates, can a permitted reader still get a valid price? Show me the decisive step and the contract code. Separate what was measured from what was simulated. Use saved results only.

Look for the distinction between stopping updates and invalidating a quote. The saved counterexample shows a stopped oracle with a valid price. The checkpoint establishes the starting conditions. It gives no evidence that an operator actually stopped the oracle.

[Follow the answer in Explorer](how-to/explore.md) or [read the underlying Spock model](reference/spock.md#one-property-two-actions). For your own project, give the agent a revision, a behavior or a decision. Say whether to read existing work, try a change in isolation or update the shared record.

## Tutorials

Each exercise pairs a conversation with the evidence you should see. Expand the replay sections to inspect the files and commands. The first exercise uses the bundled evidence. The authoring and investigation exercises need [Spock](how-to/workspace.md#prepare-the-cli). The pool exercise includes a saved Lean proof that you can inspect with Node.js alone.

| Tutorial | What you will learn |
| --- | --- |
| [A quote withdrawal decision at a recorded block](tutorials/operational-review.md) | Reconstruct a historical observation, compare two interventions and see why one inconsistent reading can withdraw a finding. |
| [One unit changes the funding decision](tutorials/capacity.md) | Follow a theorem, exact calculation, behavioral search and actual calls through a change in the starting balance. |
| [The first eligible withdrawal epoch](tutorials/first-check.md) | Build a behavior and a check from scratch. Change the implementation, then the model, and follow the difference. |
| [A possible update and a guaranteed update](tutorials/investigation.md) | Use a temporary trial to challenge a stronger property. Compare a witness and a counterexample from the same start. |

## How-to guides

For a full module, ask **Author** to [develop a codebase dossier](how-to/commission.md). The guide follows the work from shared executable rules to a new question in a fresh session. For a specific job, choose the skill that owns it.

| Skill | Guide | Useful when |
| --- | --- | --- |
| Workspace | [Set up a project](how-to/workspace.md) | Records live beside several modules and a central collection. |
| Workspace | [Manage source references](how-to/sources.md) | A behavior depends on local code or a pinned external revision. |
| Workspace | [Maintain shared guidance](how-to/guidance.md) | Several contributors need the same interpretation of units, roles or time. |
| Explore | [Read a saved answer](how-to/explore.md) | You need the decisive path, its assumptions and any gaps in scope. |
| Author | [Document a behavior](how-to/author.md) | A rule deserves an executable check or an explicit place in the inventory. |
| Author | [Run two operations against the same balance](how-to/compose.md) | A new question needs the state left by an earlier operation. |
| Author and Review | [Check a Lean theorem and review its use](how-to/prove.md) | A decision depends on an accounting identity or a reduction that the finite search leaves open. |
| Author | [Write for a protocol reader](how-to/write.md) | Another engineer will need to understand the result without the original chat. |
| Observe | [Establish an operational starting state](how-to/observe.md) | An answer depends on a deployment, exact amounts or a sequence of events. |
| Investigate | [Compare alternatives](how-to/investigate.md) | You want to change one assumption, keep a finding or export a comparison for replay. |
| Review | [Reassess an answer](how-to/review.md) | Code, measurements or assumptions have changed and a decision needs another look. |

## Explanation

These essays explore the judgments behind the records. The cases use the models, measurements and tests shipped with Dossier.

- [The unit of documentation](explanation/knowledge.md) follows one withdrawal obligation through codebase and system dossiers, investigations and guidance.
- [Lean proofs and the limits of a search](explanation/lean.md) explains when a theorem helps, what remains to be checked against the code and why a new fee changes the argument.
- [The scope of a result](explanation/evidence.md) distinguishes the model, the evidence for the starting conditions and the decision a check supports.
- [Reusing a model and its results](explanation/reuse.md) shows how two searches can pass the same property with identical bound values while only one admits the recorded prices.
- [From observations to operational state](explanation/operational-state.md) examines two views of a price, a one-unit difference and a missing ledger entry.
- [State that survives a transaction](explanation/systems.md) follows debt settlement across three contracts and a governance instruction across two chains.
- [Possibility, control and progress](explanation/decisions.md) explores five claims about a single repayment, including a path where the option to pay survives forever.
- [Coverage and the next useful check](explanation/coverage.md) explains how a successful search can coexist with substantial gaps in what the team knows.

## Reference

Use the reference to audit an agent’s work, reproduce a result or automate a workflow. Shell examples use the plugin directory as the working directory and `"$workspace"` for the project’s absolute path.

| Reference | Look up |
| --- | --- |
| [Evidence records](reference/evidence.md) | Theorem declarations, host calculations, implementation exercises, support links and review status |
| [Spock in Dossier](reference/spock.md) | Models, properties, starting values and the evidence behind a verdict |
| [Read-only MCP](reference/mcp.md) | Connect an agent to one workspace, inspect a Lean declaration and trace a change to its consumers |
| [CLI and Explorer](reference/cli.md) | Discovery, arguments, write effects, exit status, navigation and local HTTP interface |
| [Records and addresses](reference/records.md) | Project layout, identifiers, manifests, source citations, snapshots and references |
| [Execution and results](reference/results.md) | Search limits, native reports, freshness, applicability and retained findings |
