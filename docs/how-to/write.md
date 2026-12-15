# Write for a protocol reader

[Documentation](../README.md) · [Record formats](../reference/records.md)

Write for the engineer who opens a search result during an upgrade review. Put the rule and the condition that could change the decision in the first sentence. Keep enough context for another reader to assess it without the original conversation.

Ask [Author](../../skills/author/SKILL.md) for a draft before changing an established rule.

> Rewrite this behavior for someone reviewing the queue upgrade. Lead with the condition and effect. Separate what the implementation does from what the checker established. Preserve the IDs and flag any change in meaning.

## Names that survive a new result

Use sentence case, preserve identifiers exactly and omit final punctuation. Pick a stable lowercase ID for a new record. Keep it through editorial revisions. A section names a function of the system. A behavior states a rule. A check states the property under test.

| Record | Example title |
| --- | --- |
| Collection | Asset accounting |
| Codebase dossier | Withdrawal queue |
| System dossier | Vault redemption and payout |
| Section | Claim eligibility |
| Behavior | An early claim leaves the amount owed unchanged |
| Check | Every refused claim preserves both balances |
| Investigation | Settlement after a funding delay |
| Guidance | Asset and share units |
| Observation | Outstanding claims at block 483,102 |

Use a component prefix when a dossier covers multiple implementations, such as **Queue · Claim eligibility**. Keep type, review status and revision in their fields. Use [shared guidance](guidance.md) for terms that recur across the project.

## Behaviors

Split independent rules when their callers, conditions or evidence differ. A reader should be able to see why a failed call left a particular obligation outstanding.

| Field | Example |
| --- | --- |
| `description` | A beneficiary can claim at the unlock epoch if the queue can pay in full. |
| `refusal` | An attempt before the unlock epoch reverts. |
| `unchanged` | The early attempt leaves the claim amount and token balances unchanged. |
| `implications` | The beneficiary can retry the same request once the epoch advances. |
| `assumptions` | The beneficiary retains control of the receiving account. |
| `limitations` | The model excludes competing claims and token transfer fees. |

Cite the enforcing conditions as well as the writes. Treat an implication as an inference. For example, preserving an amount alone cannot establish that a retry will succeed. Add a property when the distinction would change a decision. Leave an unmodeled rule visible with `checks: []` and a specific limit.

## Propositions and outcomes

Keep the direction and quantifier of the native property intact, even when Spock refutes it. The [oracle comparison](../../examples/osm/dossiers/investigations/withdraw/investigation.json) illustrates the difference between a documented rule and two tested expectations.

- **Behavior** — Stopping updates preserves both quotes.
- **Proposition · violated** — Stopping makes the current quote invalid for the permitted reader.
- **Proposition · holds** — Clearing makes the current quote invalid for the permitted reader.

Include the result, boundary and applicability when quoting a proposition. With a stale result, lead with the need for review. Avoid an unqualified verdict such as “safe”.

## Investigations and findings

Give the comparison a durable name. Put the decision and its conditions in the objective. Use the optional `question` for the requester’s exact words when they add useful context. The title should still fit if the comparison changes.

```sh
bin/dossier new investigation quote-validity --root "$workspace" \
  --title "Quote validity after suspension and clearing" \
  --objective "Compare the validity flag a permitted reader receives immediately after stop() and void()."
```

Open a finding with the consequence, then give the decisive evidence and the limit. The following sentence can stand alone in a review.

> From the recorded PIP_SKY state at Ethereum block 26,038,516, a permitted reader would still receive a valid current quote after `stop()`. From the same starting state, `void()` would clear both quotes. Only the initial state was observed.

[Attach the finding](investigate.md#keep-a-comparison) to the exact comparison it describes. Identify the missing measurement if the evidence cannot settle the decision.

## Voice and evidence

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

Keep the operating rule in the behavior and the hypothetical transfer in the investigation. Cite the successful path beside the possibility claim and the repeated refusal beside the failed guarantee. If you have only the successful path, leave eventual payment open. A witness alone cannot establish that an unpaid execution exists.

### Keep the identity of a claim clear

Retain the check ID when correcting a citation or clarifying the same claim. If the reader needs to compare “a payment can occur” with “every execution pays”, give each proposition its own ID and property. Keeping both makes the difference visible in search, the behavior inventory and later comparisons. When an older rule no longer applies to a new revision, preserve the evidence needed to reconstruct the earlier decision before revising the shared record.

Use the smallest statement the actual property supports. **One early request can be refused** needs a witness. **Every early request is refused** needs evidence covering all relevant requests. **A refusal leaves both balances unchanged** also requires comparing the state before and after the call. Group native predicates that establish one rule. Give independently needed conclusions [separate check addresses](author.md#choose-the-unit-of-a-check) or say which one is still open.

## Read the catalog once more

Scan the titles together, then read one behavior alone. Follow each assertion to its property and actual outcome, other evidence or an explicit limit. Check the adverse case. A reader should see where the observation ends and the hypothetical transition begins.

Dossier rejects question marks, line breaks and common question openings in titles and objectives. It cannot check polarity, clarity or accuracy. For older work, [review the effects of an editorial change](workspace.md#revise-existing-records) before updating evidence-bearing text.
