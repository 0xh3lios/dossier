# Dossier

Dossier lets protocol developers **maintain a body of knowledge about how a system behaves, with an executable way to challenge that knowledge.**

Your team can trace a promise back to the code that enforces it, explore what could happen across several calls and see which conclusions depend on a particular deployment. When the next question comes up, an agent can start with the rules and evidence you already have.

[Documentation](docs/README.md) · [Evidence and limits](docs/explanation/evidence.md) · [Codex and Claude Code](docs/how-to/workspace.md#install-the-plugin-locally)

## Knowledge that stays with the protocol

A dossier can describe a single implementation or an interaction across contracts. Its **behaviors** explain who can act, what changes and when a call can fail. Under each behavior, **propositions** separate the conclusions a reader might rely on or dispute.

**Dossier Explorer** keeps a proposition in view as you follow it to the code, a sequence of calls or measurements from a deployment. Each piece of evidence answers a particular question. When an input changes, Dossier flags the conclusions that depend on it.

The records live alongside your project. An **investigation** preserves the alternatives you considered and the reasoning behind a decision. **Guidance** gives the team a place to record conventions that apply across dossiers.

## Example

A pool owes two units and can release one. When the full withdrawal fails, the pool still owes two. A smaller request succeeds. Could a different order of calls have paid the whole amount?

[Follow the withdrawal in Explorer](docs/tutorials/read-a-dossier.md). The recorded calls show what happened on one attempt. A search of the possible orders explains why the pool needs another unit. Even with an offer to cover the shortfall, payment still depends on someone supplying the funds and someone making the call.

For a deployed pool, the same reasoning requires evidence of how much was available and what was already promised at the relevant block.

## Ask an agent

The six skills for Codex and Claude Code use the same catalog you read in Explorer. Ask for a [full dossier](docs/how-to/commission.md) and the agent builds the rules that later questions can use together. Ask a focused question and it can try a new sequence without changing the shared record.

| Skill | Example request |
| --- | --- |
| [Workspace](skills/workspace/SKILL.md) | Organize our dossiers and save a [technique for comparing fees](docs/how-to/methods.md). |
| [Explore](skills/explore/SKILL.md) | Explain which withdrawal guarantees we have checked and what remains open. |
| [Author](skills/author/SKILL.md) | Develop a full dossier for the withdrawal queue. |
| [Observe](skills/observe/SKILL.md) | Reconstruct pending claims and available liquidity at the same block. |
| [Investigate](skills/investigate/SKILL.md) | Compare funding the queue now with waiting one epoch. |
| [Review](skills/review/SKILL.md) | Identify which findings still apply after the queue upgrade. |

## Get started

Start with [a refused withdrawal](docs/tutorials/read-a-dossier.md) or [set up a repository](docs/how-to/workspace.md). The [documentation](docs/README.md) covers implementation verification with Certora, state-space exploration with Spock and mathematical proofs in Lean. For an existing workspace, see the [migration notes](docs/how-to/workspace.md#move-a-standalone-workspace).

[CC0 1.0](LICENSE) covers Dossier’s own material. The included [OSM source](examples/osm/src/osm.sol) retains its original notices and [AGPL license](examples/osm/src/LICENSE).
