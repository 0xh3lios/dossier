# Write for a protocol reader

Write for an engineer who knows the protocol domain and arrives without the conversation that produced the record. A maintainer reading from the beginning should see how the pieces work together. Someone opening a single proposition should be able to tell when it applies.

Ask [Author](../../skills/author/SKILL.md) for a draft before changing an established rule.

> Rewrite this behavior for someone reviewing the queue upgrade. Explain what happens to the withdrawal on refusal and what the beneficiary can do next. Preserve the IDs, separate the evidence from the rule and flag any change in meaning.

## Build understanding across a dossier

Start with the decision a reader faces. For a queue, a beneficiary may have a valid request and still be unable to collect. Explain where the request comes from, what makes it eligible, and why payment can still fail. Use the same request to introduce the effect of a shortfall or a retry.

| Where a reader arrives | What to establish there | Withdrawal example |
| --- | --- | --- |
| Dossier | Purpose, boundary and the few terms needed to enter the system | The queue records amounts due after a vault burns shares. The vault and the queue settle at different times. |
| Module | The state and obligations the behaviors share | Eligibility and payment refer to the same request ID and amount. |
| Behavior | Caller, ordinary effect and the variation that matters | A beneficiary can collect once the request unlocks if the queue can pay. An early call reverts. |
| Proposition | A statement with its own conditions and exceptions | An attempt before the unlock epoch preserves the amount owed. |
| Evidence | The observation or argument that bears on this statement | The test compares the same request before and after one early call. A general rule needs to cover every relevant refusal. |
| Operational interpretation | Which premises held together and what would require another action | The checkpoint establishes the balance. A later competing withdrawal could consume it before this request. |

Use the levels that serve the subject. A single operation can fit in a short account. Group a larger dossier in the order a reader needs the concepts, even if declarations appear in a different order in the code. Keep the [workspace outline](workspace.md#curate-the-dossier-outline) useful at the same time.

When revisiting a mechanism, carry forward the facts the reader already understands. Introduce the next idea at the point where the earlier evidence runs out. A recorded refusal settles what happened to that request. To rule out a better order, explain what the search could vary. To apply the answer at a deployment, identify which starting balances and permissions were measured together.

Leave a complete local answer wherever a search can land. A condition such as “if the beneficiary retains permission” belongs with the proposition it qualifies. Link to the permission rules for the full account. Repeating the whole authorization mechanism at each use would make later changes harder to review.

## Names that survive a new result

Use sentence case for titles, preserve identifiers exactly and omit final punctuation in headings. Write a proposition as a complete sentence with punctuation. Pick a stable lowercase ID for a new record. Keep it through editorial revisions. A section names a function of the system. A behavior states a rule. A check states the property under test.

| Record | Example |
| --- | --- |
| Collection | Asset accounting |
| Codebase dossier | Withdrawal queue |
| System dossier | Vault redemption and payout |
| Section | Claim eligibility |
| Behavior | The unlock epoch makes a withdrawal eligible |
| Proposition | An early request leaves the amount owed unchanged. |
| Spock check | Every early request preserves the outstanding amount |
| Investigation | Settlement after a funding delay |
| Guidance | Asset and share units |
| Observation | Outstanding claims at block 483,102 |

Use a component prefix when a dossier covers multiple implementations, such as **Queue · Claim eligibility**. Keep type, review status and revision in their fields. Use [shared guidance](guidance.md) for terms that recur across the project.

## Behaviors

Explain the normal effect in the language of the protocol. Then show where the outcome changes. Group a request and its retry when they share the same obligation. Split rules that readers need to reason about independently because their callers, conditions or effects differ.

| Field | Example |
| --- | --- |
| `description` | At the unlock epoch, a beneficiary with permission can collect if the queue can pay in full and the transfer succeeds. |
| `refusal` | An attempt before the unlock epoch reverts. |
| `unchanged` | The early attempt leaves the claim amount and token balances unchanged. |
| `implications` | If permission persists, the beneficiary can try the same request again when it unlocks. |
| `assumptions` | The beneficiary retains control of the receiving account. |
| `limitations` | The model excludes competing claims and token transfer fees. |

Cite the guards as well as the writes. The unchanged amount explains why a retry matters. It cannot establish that the retry will succeed. If a reader might rely on success, give it a separate [proposition](../reference/propositions.md) and identify the conditions and evidence it needs. Where evidence is missing, state the specific `gap`. A behavior with no Spock selection can have `checks: []` and still have evidence from other sources.

## Propositions and outcomes

A reader should be able to dispute one sentence without having to reject the entire behavior. State the consequence first. Put the caller, time and relevant balances beside it. If the statement has an exception, explain when the exception changes the result.

A model can use one guard for several claims. A reviewer might agree that the guard checks the balance and still dispute whether it checks the right account. Keep those claims distinct when they lead to different decisions. A [proposition](../reference/propositions.md) can cite several results or name a gap. Explain what each citation contributes. Leave model identifiers, property names and file paths in the references.

A proposition can outlive a particular check. Preserve the original statement and show which evidence supports or challenges it. When reporting a native outcome, keep the direction and quantifier of the tested property intact, even when Spock refutes it. The [oracle comparison](../../examples/osm/dossiers/investigations/withdraw/investigation.json) illustrates the difference between a documented rule and two tested expectations.

- **Behavior** — Stopping updates preserves both quotes.
- **Proposition** — A permitted reader sees the same current and staged quotes after a ward stops updates.
- **Certora rule · verified** — The [selected build](verification.md) preserves both values and both flags for that reader.
- **Spock check · violated** — Stopping makes the current quote invalid for the permitted reader.
- **Spock check · holds** — Clearing makes the current quote invalid for the permitted reader.

The two model checks test different interventions. The verification rule concerns a named Solidity build. The checkpoint determines whether the quote was valid to begin with. Each result has a different role even though all three concern a pause.

Include the result, boundary and applicability when quoting a proposition. With a stale result, lead with the need for review. Avoid an unqualified verdict such as “safe”.

## Investigations and findings

Give the comparison a durable name. Put the decision and its conditions in the objective. Use the optional `question` for the requester’s exact words when they add useful context. The title should still fit if the comparison changes.

```sh
bin/dossier new investigation quote-validity --root "$workspace" \
  --title "Quote validity after suspension and clearing" \
  --objective "Compare the validity flag a permitted reader receives immediately after stop() and void()."
```

Open a finding with the consequence, then give the decisive evidence and the limit. The following finding can stand alone in a review.

> From the recorded PIP_SKY state at Ethereum block 26,038,516, a permitted reader would still receive a valid current quote after `stop()`. From the same starting state, `void()` would clear both quotes. Only the initial state was observed.

[Attach the finding](investigate.md#keep-a-comparison) to the exact comparison it describes. Identify the missing measurement if the evidence cannot settle the decision.

## Voice and evidence

Use familiar nouns for the system and reserve Dossier terms for the records. A beneficiary submits a withdrawal request. The queue owes an amount. A proposition states what should happen when the request fails. Using “claim” for all three forces the reader to work out its meaning each time.

Give a paragraph one continuous thought. Combine actions that belong together and give the decisive consequence its own sentence. A sentence about a change of state is clearer when its subject is the participant making the change.

> When the pool refuses the two-unit withdrawal, it still has one unit free and owes two. The next request uses the free unit and leaves one due.

The subject matters here. The recorded calls establish changes to the pool. They tell us nothing about what the beneficiary does with the proceeds.

Choose the verb that the evidence earns. Name the actor whenever execution depends on a choice.

| Evidence | Wording |
| --- | --- |
| Implementation | The queue rejects claims before the unlock epoch. |
| Observation | At block 483,102 the queue held 1,000,000 base units. |
| Witness | The beneficiary can collect if the operator funds the shortfall. |
| Counterexample | A second withdrawal can consume the balance before this attempt. |
| Counterfactual | An additional transfer of one base unit would cover this claim. |
| Open question | The recorded calls do not establish that an operator will act. |

Use **remains possible** only when the option survives the stated changes. **Eventually** needs a progress property with scheduling assumptions. Permission, willingness and guaranteed execution require different evidence.

Retain exact integers and units in the underlying record. Identify approximations in prose. Define symbols on first use and preserve distinctions in capitalization and indexing. Link to the [source](sources.md) at its maintained location.

## Edit an agent’s answer into durable knowledge

Consider this draft from an agent reviewing a delayed withdrawal.

> The transfer solves the queue problem. Spock verified the payment and the operator can finish the job.

An engineer reading that sentence cannot tell whether the operator acted, whether the money was reserved or whether the checker found one successful execution. Ask for the relevant property and the step where the claim was consumed.

> Give me the starting amount, the action that funds the claim, the actor needed for payment and any admitted path where payment never happens. Cite each check separately. Keep the result in the direction tested.

Suppose the evidence consists of an illustrative starting balance, a successful path and a second path on which the operator can decline forever. A suitable finding would read as follows.

> In the modeled queue, a transfer of 40 base units covers the 70 units owed when 30 units are already available. Both beneficiaries can receive payment if the operator submits the two transfers. The model also admits repeated inaction, so funding alone gives no guarantee of payment. We have no measurement of the deployed queue.

Keep the operating rule in the behavior and the hypothetical transfer in the investigation. Cite the successful path beside the possibility claim and the repeated inaction beside the failed guarantee. If you have only the successful path, leave eventual payment open. A witness alone cannot establish that an unpaid execution exists.

### Keep the identity of a claim clear

Retain the check ID when correcting a citation or clarifying the same claim. If the reader needs to compare “a payment can occur” with “every execution pays”, give each proposition its own ID and property. Keeping both makes the difference visible in search, the behavior inventory and later comparisons. When an older rule no longer applies to a new revision, preserve the evidence needed to reconstruct the earlier decision before revising the shared record.

Use the smallest statement the actual property supports. **One early request can be refused** needs a witness. **Every early request is refused** needs evidence covering all relevant requests. **A refusal leaves both balances unchanged** also requires comparing the state before and after the call. Group native predicates that establish one rule. Give independently needed conclusions [separate check addresses](author.md#choose-the-unit-of-a-check) or say which one is still open.

## Read the catalog once more

Read the section titles in order. Can you explain what happens next without knowing the names of the functions? Start again from a proposition alone. Check that the subject, decisive condition and scope survive that shorter route. Follow each assertion to its property and actual outcome, other evidence or an explicit limit. Check the adverse case. A reader should see where the observation ends and the hypothetical transition begins.

Dossier rejects question marks, line breaks and common question openings in titles and objectives. It cannot check polarity, clarity or accuracy. For older work, [review the effects of an editorial change](workspace.md#revise-existing-records) before updating evidence-bearing text.
