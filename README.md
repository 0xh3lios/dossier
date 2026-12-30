# Dossier

Dossier answers three questions about smart contracts and shows why you can believe each answer.

- **What happens?** A **behavior** is one page about what the contracts do. Each **claim** on it answers one part and names its evidence, such as a test, a proof or a search.
- **What can people rely on?** A **property** says what somebody expects. **Arguments** show where it holds and where it breaks, step by step.
- **Who can change that?** **Authority** says what the code allows. A **reading** says who holds each right on the chain, and what a planned change would do to it.

The records stand beside the contracts they describe. When code, a test or the chain changes, Dossier names the answers that have to be checked again.

## What Can I Collect After a Refused Withdrawal?

The example that comes with Dossier is a pool that owes you two units. It releases the only unit it has available, then refuses your request for both. Can you still take the one?

**Yes.** The refusal leaves both units due. Take one now and the pool still owes you the other. Changing the order of requests cannot make up the shortfall. If someone adds one unit before you withdraw, the pool can pay both. Nobody has promised to contribute.

| What stands behind the answer? | What it tells you |
| --- | --- |
| [A test of the pool](docs/reference/reader.md) | Refusal leaves two due. The smaller payment leaves one due. |
| [A calculation and a proof](methods/mathematics.md) | One unit remains after reservations. Moving it between balances never adds funds. |
| [A search](methods/open-search.md) | Allow one contribution and a path to full payment appears in the model. |
| [A property and its argument](methods/properties.md) | Can the saver collect both units alone? The shortfall survives every release and payment. |

## How Do I Start?

1. [Install](docs/how-to/install.md) Dossier. `dossier --help` lists the commands. Open the plugin's `examples/pool` directory for steps 2 to 4. If another copy answers, put this plugin's `bin` folder first on the path.
2. [Find](docs/reference/find.md) the answer with `dossier find payment`.
3. [Read](docs/reference/read.md) the dossier with `dossier read pool`. Follow a claim to its evidence.
4. For a visual tour, run [`dossier explore`](docs/reference/explore.md).
5. In your project, [start a workspace](docs/reference/new.md). It brings a short [handbook](methods/handbook.md) for you to fill in, so that others can repeat your work. Then [write one claim](docs/how-to/write.md).
6. Use [`dossier guide evidence`](docs/reference/guide.md) to choose how to test it. One example leads [from a Forge test to a claim](docs/how-to/test.md).
7. [Run](docs/reference/run.md) the evidence and inspect what the program found.
8. [Ask](docs/reference/ask.md) who can change a condition at a chosen block.
9. [Verify](docs/reference/verify.md) what still applies. [Sign](docs/reference/sign.md) only what you reviewed.
10. Ask an agent to [read](skills/read/SKILL.md), [author](skills/author/SKILL.md), [observe](skills/observe/SKILL.md) or [review](skills/review/SKILL.md). To share the pages as a website, [build](docs/reference/build.md) one. That is optional.
