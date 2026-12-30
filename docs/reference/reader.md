# How Do I Tell What the Reader's Answer Covers?

[Open the reader](explore.md) in `examples/pool`. A saver sees two units due. Can they collect both without help? Follow the question from the short answer to the evidence and back after a change.

## Properties

Open **Properties** and choose **The saver can collect both units**. The title names an expectation. Read the statement and scope before taking it as an answer. Here the saver acts alone. Look for the argument about the shortfall and check whether it has a current review. Only an accepted argument for the whole statement can decide it. A qualifying example leaves it open. An unanswered challenge blocks `holds`.

Use search if you know the words “payment” or “reservation”. For a first visit, open **Behaviors** and follow the systems in their reading order.

## Behaviors

Open **The withdrawal pool** and **Release alone leaves one unit unpaid**. A release makes locked funds available. It adds nothing to the pool. Look at the starting amounts and the claim about a refusal.

| Step in the test | Locked | Free to pay | Still due |
| --- | ---: | ---: | ---: |
| Start | 1 | 0 | 2 |
| Release one | 0 | 1 | 2 |
| Ask for two, refused | 0 | 1 | 2 |
| Take one | 0 | 0 | 1 |

The failed request leaves the saver free to try a smaller one. A later retry for the remaining unit fails in this test. Follow the individual claims for their evidence, exceptions and gaps.

## Evidence

Open the table **Evidence** and find the test `pool/run/exercise`. Its other sequence starts afresh. The pool releases one, someone contributes one and the saver takes two. The test compares return values and balances. It says nothing about whether someone will contribute.

Open `pool/proof/capacity` for what survives every allowed order in the ledger. Compare `pool/search/short` with `pool/search/funded`. The second allows the contribution. Look for the event, bounds and actual path. A state count cannot tell you which calls someone made. Without a matching replay, a path describes only the model.

## Authority

Without a reading, the table gives the rights and waits in the code. The holder can impose a further wait. Open a setting for the functions and their conditions.

The page starts with `readings/today`, the latest observation. The list has one line for each setting with its value now, who decides and how fast. The withdrawal limit is 20 units. The operator and the council decide, and the fastest of them at once. Open the setting for the full answer. There the council’s 48 hours have a row of their own.

Under **People**, open the freezer. Then open **Changes** to compare `requirements/two-keys` before and after the [simulated plan](ask.md#compare-a-plan-with-its-base). The owners stay the same but the number of signatures drops. A right to change a limit cannot supply the missing unit.

## Second Reader

The tables show who has read the words. Choose **Not read** or **Changed since** to see what waits. Use [packets](packet.md) for changed words, claims behind a property and a sample of earlier readings. Give each file to a fresh reader. Keep the key private. Have someone else check objections against the cited lines. On the property page, read the scope under the statement and expand the review after the case.

Suppose the reservation rises by one. Look for what used the changed input. The calculation now leaves zero available. A proof about arbitrary starting amounts can still apply, but the example with one available unit no longer answers for this start.

Start with the record mistakes, then the evidence to repeat, then the words to read. A helper edit calls for a new test run and review of that test. If its words still fit, the comparison of the claim survives. A change to what the test says it shows calls for a fresh look at each citing claim.

A result that `stands` has current support. A result marked `read` also has an independent reader's acceptance. Follow the reason for each `open` answer. Is the work missing, did a dependency change, or does a reviewer object? Return to the property after checking the affected [records](read.md). Say what the saver can collect, under which conditions and what remains unresolved.
