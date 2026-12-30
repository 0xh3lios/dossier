# How Do I Write a Claim Someone Can Use on Its Own?

Write the sentence you would want a reader to find in a hurry. Then remove the surrounding page. Can they still tell who acts, when it works and what they can do next?

## Give the Answer a Home

| Place | What belongs there | Example |
| --- | --- | --- |
| Dossier | What it covers and which code it describes | The withdrawal pool |
| Section | A group of behaviors in the order a reader needs them | Paying the saver |
| Behavior title | A statement backed by a claim on the page | Release alone leaves one unit unpaid |
| Description | Who acts and what changes | The saver releases locked funds. The pool can pay from the free balance. |
| Refusal | What fails and what remains | A request above the free balance returns false. The pool still owes the same amount. |
| Limit | What the page does not show, though a reader might think so | The saver in the test asks alone. Two savers at once were not tried. |
| Link | What one contract asks of another, and in a second sentence when | The pool asks the token to pay the saver. If nothing is free, it asks nothing. |
| Claim | One answer that could be wrong | In this test, the pool still owes two units after refusing the request. |
| Citation | The precise observation that bears on the claim | The test compares both balances and the debt before and after the refused call. |
| Property | What someone expects across the stated cases | The saver can collect both units without help. |

Put the claim first that most readers come for: what the call does for an ordinary user. Then say who may do it, then its limits, and rare cases last. Words from the test bench, such as “fixture” or “synthetic”, belong in the description of the evidence. A visitor who has never seen the test reads the refusal too.

Use sentence case for record titles. Keep headings on one line. Avoid questions, terminal punctuation, status labels and test names in titles. Give a behavior a verb. Name a right by what its holder can do. Keep exact spelling, overloads, versions and addresses in the fields that identify them.

## Write the Smallest Defensible Answer

“The pool handles failed payments safely” leaves the reader guessing. Here is a narrower claim for the pool behavior. It uses the existing test and locates the particular attempt.

```json
{
  "id": "refused-two",
  "statement": "In the test, the pool still owes the saver two units after refusing payment.",
  "when": "One unit is free and the saver asks for two.",
  "evidence": [
    {
      "from": "run/exercise",
      "role": "supports",
      "at": "exercise.json, short sequence, second call",
      "shows": "The call returns false. Free funds stay at one and the debt stays at two."
    }
  ]
}
```

A claim lives inside a [behavior](../reference/records.md#behaviors-and-claims). Keep its id stable when editing the wording. Give the successful retry its own claim if someone relies on it. It could fail even when the debt survives.

- **`when`** carries a deciding condition. Find the nearest case in which the answer changes. **`exception`** names a boundary that reverses the ordinary result.
- **`consequence`** gives the immediate meaning. A new promise about another operation needs its own evidence.
- **`gap`** tells a reader what is still missing. “Nobody tested a second request after the deadline” tells them more than “Further work needed”. A sentence such as “It is not known whether anybody could call this” is a question, not a claim. Put it into `open` of the section or the dossier, with what would settle it.
- **`shows`** says what the cited result contributes to this claim, in one sentence for somebody who has just read the claim. Leave out file names and line numbers, because the page links them. It says no more than its own result, and other lines supply the rest. Keep an example, a challenge and an assumption distinct. If the test establishes the opposite, preserve the direction of the challenge.

## Choose Words That Survive a Second Reading

Say who sends, who pays and who receives. Name the contract that acts for someone else. “The owner” is ambiguous when the manager and the managed contract have different owners.

Say “three raw units” when the program receives the integer 3. Give a token amount only after applying its scale. Show both when rounding matters. Name the start of a wait. “After the council schedules the plan” and “after the vote” can describe different clocks.

Use past tense and a block for an observed event. Introduce an invented case with “In this example” and a simulation with “If the plan runs”. Explain a code abbreviation at first use on each page. Put source ranges and paths in references.

## Edit Without Losing the Condition

Compare the two wordings side by side. Check the caller, amount, time, exceptions, refusal and direction of every citation. Read the evidence descriptions and signed reasons too. After a move, check what still cites the claim and which conditions stayed behind.

Ask a newcomer to retell the result, what remains unknown and who could change it. If they miss a step, fix the step. If they miss the limit, move it beside the answer.
