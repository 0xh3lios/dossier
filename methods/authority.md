# Who Can Change This Setting, Now or After a Plan?

Start with the function that writes the value. The code tells you which **right** the function asks for. A **reading** tells you which accounts held that right at a particular block. A **requirement** tests what must be true of that setup.

## Follow the Call All the Way Back

1. In the owning dossier's `authority.json`, identify the contract version and the **setting**. Record its units, index, direct setters, limits, consumers and the consequence of a wrong value. Check the source for missing setters and readers, including inherited functions.
2. For each right, find the check and all direct ways to give or take it. Follow `same_as` to the other contract at its actual address. Mark outside decisions. In `by`, any one entry suffices. `self` concerns only the caller's own value or right.
3. For a contract holder, find the **act** that uses this right. Trace who chooses the call, the effective caller, preparation, restrictions and waits. Anyone might execute a plan that only voters could prepare. Record scheduling and running as two acts, as the pool's [council](../examples/pool/dossiers/controls/authority.json) does. The second names the first in `after`, the wait in `waits` and the contract whose rights it uses in `carries`. An automatic setter might move a limit only within a band. Give the band and the wait their own settings, so that the answer can show today’s numbers.
4. Record in `while` each condition that a reading can settle, such as a pause or a type that nobody has set up. Without it the answer offers a closed way as an open one. Write `Pool.limit` for a value that must not be zero and `not Pool.halted` for a switch that must be off. A switch with levels names the first one that closes the call, as in `not Sales.stopped >= 2`. The wrong one closes what is open. Give a switch the kind `stop`. Whoever can throw it then counts as somebody who can stop the others, even if they can take no right away.
5. Ask [who can change it](../docs/reference/ask.md). The answer names each decider once, by the easiest way. A decider is a key, a signing group, anybody, or an outside party such as voters. A described contract without a function for the change is no decider. A contract that nobody has described is unknown, and the answer counts it.
6. Doubt every answer that says anybody. Read its condition in the code. One missing condition can turn a harmless function into a false alarm.
7. After a removal, ask what stays open. Capacity, available funds and execution can still limit the outcome.

## Worked Example · Are the Freezer and Operator Independent?

Suppose two wallets each accept orders from an operator. A freezer can stop new orders. The property protects savers after a key is lost. Its setup requirement says that the operator and freezer on each wallet must share no signing key.

On wallet A the operator needs two of Ana, Bo and Cam. The freezer needs one of Dee and Eli. A plan replaces Eli with Bo. In the simulated reading the two groups have one key in common. Bo can freeze alone but still needs a second key to order a payment.

| Wallet | Observed base | Simulated plan | Reason |
| --- | --- | --- | --- |
| A | holds | fails | Bo joins the freezer. |
| B | holds | not read | The freezer's owner list on B was unavailable after simulation. |
| Together | holds | fails | A known failure settles the answer. B still needs a reading. |

Derive A and B from deployments and authority **before** looking at holders. For each wallet, compare the complete sets of keys. If A passed and B still lacked its list, the answer would be `not read`. Removing B from the returned rows cannot make the requirement hold.

## Collect a Reading

Give each reading its own id, including separate visits on the same day. Use one block number, hash and UTC time per network. Bind deployed addresses to code versions. Use the project's collector to ask the chain. Keep the raw replies, failures and derivation. Confirm surprising differences against events or an independent provider.

Work outward from each `read` description. Name the candidate, instance and index before asking. Keep each reply with the question it answers. For an address stored in a setting, follow the measured address to the next contract. Trying a handful of known accounts cannot establish a complete list.

Record positive holders, explicit negatives and raw setting values separately. A complete list needs a reason it covers every holder for that right, instance and index. Only then does an absent account count as a negative. A refused query, an incomplete list and an unknown owner leave questions open. A trial call from a chosen sender shows how the contract would answer this address. It does not show that anybody can sign for it. Keep an empty answer, a refusal and no answer apart.

For a plan, run the exact calls in order on a local copy at the observed base. Keep the plan, callers, bytes, values, transaction receipts and omissions. Read the resulting state. Compare both `ask diff` and `ask setup` against that base. Distinguish a removed right from a missing answer. After execution, collect another **observed** reading.

## Test What Must Stay True

In `dossiers/requirements.mjs`, [enumerate the cases](../docs/reference/records.md#setup-requirements) from authority and deployments. [Preview a requirement](../docs/reference/new.md#pick-the-smallest-useful-record) and check the proposed function before saving. `test(key, reading, ask)` returns `result` and one sentence as `note`. Test each key against the reading. Include a known failure and a missing case in your own tests. Check the union of cases across a change even if both totals fail. A passing setup covers the named condition at these blocks. A property about future actions still needs its argument.

## Mistakes the Sky Review Caught

- Code alone gave the wrong impression in 38 of 95 emergency stop entries. Looking up the actual holders revealed delays and accounts that could only execute approved plans.
- Reviewers agreed with the rows they saw while 395 settings were missing. Starting at the source writes uncovered the omissions. Test the inventory against a known missing entry.
- Six refused queries looked like empty answers. Comparing the recorded rows with raw replies explained the apparent changes.
