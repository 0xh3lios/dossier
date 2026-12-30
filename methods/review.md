# What Can I Sign After a Change?

Compare each subject with the material immediately below it. Start with the answer someone uses and the nearest case that would make it wrong. For an independent challenge to a search, keep the model out of sight until you have recorded your own tests.

## Attack the Conditions Before Reading the Model

Take the promised outcome, proposed conditions and pinned code. Write down what you have already seen. Work from the entry points and other contracts. Try a different caller, a wait, an omitted action or an already pending payment. Ask when each condition must hold and whether a weaker one would do.

Keep the tests and their results before opening the model. Then compare the search's choices with the cases you found. Record the [independent tests](../docs/reference/sign.md#record-independent-tests). The entry in `reviews.json` survives adding replays. If you already saw the model, your replay can still help. Leave the independent challenge to someone who has not seen it.

## Replay What the Result Actually Shows

- Match the selected revision, raw inputs and actual start. For every path used, match the retained trace hash to a contract run and exact test. Compare callers, arguments, order, timing, refused calls and the final assertion. Explain any synthetic change to the start.
- Inspect the test itself. In a disposable copy, change the deciding behavior and see that the intended assertion fails. Distinguish failure to reach it from a test that detects the change.
- A path without a matching replay describes only the model. Even with no harmful path to replay, check the calls, omissions, independent tests and chain requirements. A search never establishes contract behavior by itself.

## Worked Example · One More Unit Is Reserved

Someone asks if the pool can still pay two after receiving one. In the saved example, gross funds exceed the reservation by one. Now **increase the reservation by one** and keep gross funds fixed.

| Layer | Review decision |
| --- | --- |
| Code | The payment code and the arithmetic theorem have not changed. The theorem still describes its ledger. |
| Reading | The revised input leaves zero to release. A calculation or test that used the changed input needs repeating. The pool's figures are illustrative. They establish no chain balance. |
| Inference | One gift now leaves one unit short. A path starting with one available unit cannot answer for zero. |

Trace the result in both directions with `dossier read`. If the search still uses a fixed invented start, its result can remain correct **for that start**. Refresh the calculation and the actual starting state before applying a search to the changed balance. Recheck affected arguments, including any in another dossier. Leave unrelated evidence intact.

## Give Each Packet to a Fresh Reader

Give each reader one [packet](../docs/reference/packet.md) and keep the key private. Ask for one judgment per subject and the line behind each objection. [Check the answers](../docs/reference/sign.md#check-a-readers-answers) before acting on them.

## Choose a Judgment

Use `dossier verify <address> --unread`. Correct record mistakes, then repeat missing or stale evidence. Read changed words first, then the claims behind a property, then a sample. A result can stand before anyone reads it. Only a current comparison by someone other than the writer earns `read`.

- Compare a test with its files and latest receipt. Edit a helper and repeat the test. If the result still fits its description, the claims above it keep their reviews. Changing a shared runner in `tools` calls for another run. Its bytes stay out of the test review.
- Compare the claim with the words of every citation. Change `shows` and read each citing claim again. Check that every support and assumption stands. A search alone needs independent tests and matching replays.
- Compare an argument with its citations, assumptions and conclusion. It needs acceptance even when every citation stands. A property needs a standing argument for the whole statement. A qualifying example never decides it.

[Sign](../docs/reference/sign.md) as author or reader. Give the deciding observation and its limit. Object if the comparison fails. A later acceptance must answer the objection even if the subject has changed. Inspect every row before confirming a packet. Leave anything you have not compared unsigned.

## Mistakes the Sky Review Caught

- Reversing “refuses” to “accepts” left a valid reference. Reading the assertion against the sentence caught the reversal.
- A review packet omitted 892 stated limits. Comparing it with the actual behaviors showed that several supposed omissions were already disclosed.
- A reviewer accepted a refusal because the source showed it. The named test checked amounts alone. Asking which assertion would fail exposed the unsupported use.
