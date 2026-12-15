# Dossier

Dossier lets protocol developers **maintain a body of knowledge about how a system behaves, with an executable way to challenge that knowledge.**

Your team records the rules of the protocol, the state of its deployments and the decisions that depend on both. Your agents can find what’s already been checked, see which assumptions the answer depends on and test the next open question.

[Documentation](docs/README.md) · [Evidence and limits](docs/explanation/evidence.md) · [Codex and Claude Code](docs/how-to/workspace.md#install-the-plugin-locally)

## Knowledge that stays with the protocol

A **dossier** follows a codebase or an interaction across several components. Its table of contents is an inventory of behaviors. Readers can see which rules have checks, inspect the evidence behind them and find the gaps.

An **investigation** examines a decision. It can reuse existing results, compare interventions from the same starting state and preserve the reasoning behind a finding.

**Guidance** records shared conventions about units, permissions and timing so that different contributors interpret the same evidence consistently.

The records live in your repository alongside the code and observations they cite. **Dossier Explorer** presents them as searchable documentation. When an implementation, measurement or assumption changes, Dossier traces the declared dependencies and flags conclusions that need another look.

## Example

A withdrawal queue defines when a claim becomes eligible. At a particular block, the queue holds enough assets to cover only some of the eligible claims. Suppose governance funds the entire shortfall.

Your team models the queue and the keeper’s choices in [Spock](https://github.com/leostera/spock). If payment requires a keeper transaction, the checker can find a path where every claim is payable and nobody gets paid. A model that assumes the keeper always acts has already decided that question for you.

When a single unit decides whether a claim is payable, an agent can calculate the exact balance, exercise the implementation and [use a Lean theorem](docs/explanation/lean.md) to explain why changing the payment order cannot cover a shortfall. The theorem has its own assumptions. A fee or a competing debit can take you outside them.

Dossier saves the result alongside your review of how the model matches the code and the observed starting state. Another engineer can [reuse the queue model](docs/explanation/reuse.md) to challenge the funding assumption, compare withdrawal orders or [test a different intervention](docs/how-to/investigate.md).

## Ask an agent

The six skills for Codex and Claude Code use the same catalog you read in Explorer. Ask for a [full dossier](docs/how-to/commission.md) and the agent builds the rules that later questions can use together. Ask a focused question and it can try a new sequence without changing the shared record.

| Skill | Example request |
| --- | --- |
| [Workspace](skills/workspace/SKILL.md) | Set up the project and record our accounting conventions. |
| [Explore](skills/explore/SKILL.md) | Explain which withdrawal guarantees we have checked and what remains open. |
| [Author](skills/author/SKILL.md) | Develop a full dossier for the withdrawal queue. |
| [Observe](skills/observe/SKILL.md) | Reconstruct pending claims and available liquidity at the same block. |
| [Investigate](skills/investigate/SKILL.md) | Compare funding the queue now with waiting one epoch. |
| [Review](skills/review/SKILL.md) | Identify which findings still apply after the queue upgrade. |

## Get started

[Explore an oracle case study](docs/how-to/explore.md), [follow a payment proof](docs/tutorials/capacity.md), [build your first check](docs/tutorials/first-check.md), or [set up your repository](docs/how-to/workspace.md). For existing workspaces, review the [workspace migration notes](docs/how-to/workspace.md#move-a-standalone-workspace) first.

[CC0 1.0](LICENSE) covers Dossier’s own material. The included [OSM source](examples/osm/src/osm.sol) retains its original notices and [AGPL license](examples/osm/src/LICENSE).
