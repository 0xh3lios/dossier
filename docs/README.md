# Dossier

A dossier explains how a system behaves and preserves the evidence behind individual statements about it. A team can keep that account alongside the code, then use the same rules to investigate a question the original author never asked.

**[Read a first dossier](tutorials/read-a-dossier.md)**. A pool refuses a withdrawal of two units, then pays one. Follow the balances, then see whether another order of calls could have paid the full amount. You can inspect the saved results with Node.js alone.

## Reading a claim

Start with **Behaviors** in Dossier Explorer. A behavior describes a mechanism. Its [propositions](explanation/reading.md) separate conclusions that can change independently. For the pool, preserving the debt after a refusal is one proposition. Being able to pay it is another.

Follow an evidence label beneath a proposition to examine that part of the answer.

| Explorer view | What you can establish | What could change the answer |
| --- | --- | --- |
| **Code & verification** | What an execution did and what a verified rule covers in a particular build | A different caller, a changed guard or a call the rule excluded |
| **Models & proofs** | Which sequences the model admits and what a mathematical argument establishes | A different start, an additional action or a missing premise |
| **Operations** | Which conditions held together at a deployment and how they constrain the model | A new checkpoint, an unmeasured balance or a participant who may never act |

The [pool example](explanation/reading.md#one-behavior-four-propositions) shows why the same evidence can help answer several questions. To apply that distinction in another system, [follow an oracle price through a pause](how-to/explore.md). For an existing project, [open a workspace](reference/cli.md#explorer), [use the CLI](reference/cli.md) or [connect an MCP client](reference/mcp.md).

## Tutorials

Stay with the pool to study funding. Use the queue to learn how to author a check. The two oracle tutorials share a recorded starting point and ask different questions about what could happen next.

| Worked example | What you’ll be able to do |
| --- | --- |
| [A refused withdrawal](tutorials/read-a-dossier.md) | Distinguish a failed call from a search that rules out every way to pay in full with the existing funds. |
| [One unit changes the funding decision](tutorials/capacity.md) | Reconstruct the balance, follow a Lean proof and see which conclusions survive a larger reservation. |
| [The first eligible withdrawal epoch](tutorials/first-check.md) | Build an executable rule, compare it with code and catch a boundary change. |
| [An oracle decision at a recorded block](tutorials/operational-review.md) | Compare stopping and clearing from the same historical state. |
| [A possible update and a guaranteed update](tutorials/investigation.md) | Reuse the same rules to challenge a stronger proposition. |

## How-to guides

In Codex or Claude Code, describe the decision you need to make and whether the agent may change the project. The guides include prompts for the six skills and commands for checking their work.

| Task | Skill | Guide |
| --- | --- | --- |
| Locate an answer or a reusable operation | Explore | [Follow a claim](how-to/explore.md) · [Read implementation evidence](how-to/verification.md) |
| Organize a project | Workspace | [Workspace and collections](how-to/workspace.md) · [Source revisions](how-to/sources.md) · [Shared guidance](how-to/guidance.md) · [Methods and project tactics](how-to/methods.md) |
| Document an implementation | Author | [Commission a full dossier](how-to/commission.md) · [Write a behavior](how-to/author.md) · [Establish a CVL rule](how-to/verification.md#author-a-dossier-specification) · [Name claims and findings](how-to/write.md) |
| Extend the executable model | Author | [Share state across operations](how-to/compose.md) · [Check a mathematical obligation](how-to/prove.md) |
| Start from a deployment | Observe | [Bind and refresh a checkpoint](how-to/observe.md) |
| Change a premise | Investigate | [Run a trial or retain a comparison](how-to/investigate.md) |
| Decide what still applies | Review | [Review and renew evidence](how-to/review.md) |

## Explanation

- [Behaviors and propositions](explanation/reading.md) and [ownership of knowledge](explanation/knowledge.md) explain what belongs in a dossier, an investigation or guidance.
- [The scope of evidence](explanation/evidence.md), [model reuse](explanation/reuse.md) and [mathematical proofs](explanation/lean.md) distinguish a result from the argument for applying it.
- [Shared state across contracts](explanation/systems.md) and [operational state](explanation/operational-state.md) explain which interactions and measurements matter.
- [Reconciling an operational balance](explanation/reconciliation.md) explains how a ledger can balance with a missing row and when a single raw unit matters.
- [Possibility, control and progress](explanation/decisions.md) and [coverage](explanation/coverage.md) explain what a decision can rely on and what remains open.

## Reference

Use the reference when you know which record, field or command you need. A proposition identifies the statement under review. Each result identifies the particular rule, calculation or execution that bears on it.

| Subject | Look up |
| --- | --- |
| Project data | [Records and addresses](reference/records.md) · [Propositions](reference/propositions.md) · [Certora projects and outcomes](reference/certora.md) |
| Executable definitions | [Components and environments](reference/models.md) · [Spock](reference/spock.md) |
| Evidence | [Lean and host records](reference/evidence.md) · [Outcomes, freshness and applicability](reference/results.md) |
| Interfaces | [Explorer](reference/explorer.md) · [Commands and exit status](reference/cli.md) · [Read-only MCP](reference/mcp.md) |
