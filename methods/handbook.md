# How Do We Write Down Our Own Way of Working?

Everything a reader sees in the explorer has to come from somewhere. Commands make part of it again. For the rest a project needs its own short instructions, so that another person or agent arrives at a similar picture. They stand in `dossiers/handbook`, and this page helps you write them.

## What Can a Second Attempt Repeat?

| Kind | For example | A second attempt should give | Settled by |
| --- | --- | --- | --- |
| Computed | A reading, a requirement, a test result | The same answer at the same block and version | The command |
| Read from the code | Rights, claims, conditions, rules | The same facts in other words | The line of code or the chain |
| Judged | Which question matters, how many signers are enough | The same question, asked openly | The maintainer |

Do not try to make judgments repeatable. Write down who decides, what was decided and why.

## Lay Out the Six Workflows

Preview them with `dossier new handbook`, then repeat with `--save`. The first `dossier new dossier` in an empty project does this too.

The [handbook index](../handbook/README.md) links all six forms. Keep their file names so Explorer can link records to the right workflow. A workspace check lists missing pages and open questions for the work the project uses. Keep any extra instructions and scripts in the same folder.

## Fill Them In

1. Read how the project works today. Its documents for contributors, scripts, past reviews and the last few changes tell more than a plan.
2. Answer each line that starts with `> Open.` from what you found, and replace the line with the answer. Name files and commands exactly.
3. Ask the maintainer only what the project cannot tell. One question at a time, with your proposal and its reason. Leave the line if nobody has decided yet.
4. Change the general steps where this project works differently. Keep the order of work visible.
5. Point to one page of this project that shows what good looks like. An example teaches more than a rule.
6. Leave methods out. A workflow says when to write a prover rule and where it goes. [One step](one-step.md) says how to write a good one.

Two pages for a workflow are plenty. If two people use different halves, make two files and link them.

## Test Them by Making Something Again

Choose a small dossier about contracts that are not widely known. Give a fresh person or agent the handbook, the code and the chain, but none of the existing records. Let them make the dossier again. Then compare three lists.

- **Only in the old one.** The handbook did not lead there. Add the missing step or question.
- **Only in the new one.** The old dossier missed something. Add it there.
- **They disagree.** Open the line of code or read the chain. One of them is wrong.

Different words, another order and another number of pages are fine. Count facts, conditions and questions.

## Worked Example · The Pool

The [pool](../examples/pool/README.md) has two contracts and one saver. Its [handbook](../examples/pool/dossiers/handbook/README.md) fits on a few screens. Compare [its answer](../examples/pool/dossiers/handbook/protect.md) about signers with the question in the form. It names the number, the person who decided and the reason. A second attempt can now ask the same requirement without guessing.

## Mistakes the Sky Review Caught

- The instructions behind hundreds of pages existed only in the notes of one session. The pages stayed, and nobody could have repeated them.
- A long instruction was followed to the letter where one good example would have done. Later instructions named a page to copy.
- Decisions were made in a conversation and asked again a week later. They belong into the handbook on the day they are made.
