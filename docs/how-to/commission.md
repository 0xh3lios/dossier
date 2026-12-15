# Develop a codebase dossier over several passes

[Documentation](../README.md) · [Set up a workspace](workspace.md) · [Document a behavior](author.md) · [Coverage](../explanation/coverage.md)

> Develop a full dossier for the withdrawal queue.

That should be enough to start. Give [Author](../../skills/author/SKILL.md) access to the implementation and tests in an [initialized workspace](workspace.md). Specify a revision or boundary if the project has several plausible ones.

A full dossier should let the next agent exercise the implementation’s operations in a new order. That takes a maintained account of the state they share, the rules that change it and the cases still missing. Use a pressing decision to choose the first sequence. Keep the broader goal open as the work proceeds.

For a **focused question**, such as whether a failed payment leaves a particular claim eligible, [find existing rules](explore.md) and [try the question in isolation](investigate.md#run-an-unsaved-trial). A small independent model can answer a narrow question. Explain what it leaves out before carrying the answer into the dossier.

## 1. Trace the implementation boundary

Start from the revision, public interface, inherited rules, external calls and tests. Follow a withdrawal from share burn through payment or refusal. Identify the account and claim IDs, units, authorization checks and state that one call leaves for the next. The table below gives candidate behaviors to confirm against the code.

| Section | Behavior to check | State to follow |
| --- | --- | --- |
| Claim creation | Burning shares creates one outstanding claim | Owner, shares burned, amount owed and conversion rounding |
| Eligibility | A claim opens at the unlock epoch | Claim ID, unlock epoch and clock |
| Payment | A failed transfer preserves the claim | Outstanding amount, both balances, transfer result and rollback |
| Recovery | A successful retry consumes the claim once | Same claim ID, caller authority, remaining debt and receipt |

If the code consumes a claim on failure, document that behavior. Keep preservation as a proposition the model can refute.

For each important behavior, write down what a reader could reasonably act on. A queue may admit a successful retry while leaving payment dependent on an operator. The decision to retry and the promise to pay on time need [independent answers](author.md#choose-the-unit-of-a-check). Look for a missed refusal, an adverse order and a case at the exact threshold. Let the code and the decision determine which distinctions deserve checks.

## 2. Locate the shared rules

Use [Workspace](workspace.md#keep-records-near-their-owners) to find the project’s collections and conventions. Check the [model inventory](../reference/spock.md#reading-a-model-with-an-agent), then follow the specifications and imports. The inventory lists models selected by checks. It cannot tell you whether two operations debit the same ledger.

Keep the queue’s transitions with their owner. A [system dossier](../explanation/systems.md) can combine the vault and queue at named revisions. Use the same claim and balance definitions in both settings. Record unit conventions in [Guidance](guidance.md) and keep a proposed payout policy in an [investigation](investigate.md).

Several native files and models can share the rules. If a separate aggregate model drops individual unlock epochs, identify the detailed model that owns eligibility, explain which conclusions survive aggregation and name the checks to revisit when the rule changes.

## 3. Check a short sequence early

Start with an eligible claim, a failed transfer and a retry. Check the result before adding more operations. [This worked example](compose.md) shows how to share a balance across calls and vary the question.

- Give the payment operation its real inputs. Keep sample accounts, amounts, scheduling and search bounds in the exploration that selects them.
- Preserve the claimant’s identity across calls. Track the caller each contract sees, including the queue calling the token. Keep nested calls within the transaction and follow the code’s handling of failure.
- Exercise the refusal. A guard that excludes a failed transfer cannot establish what survives one. Check the balances and claim record after failure, after a successful retry and after another attempt to collect.
- [Compare the sequence with an independent implementation exercise](author.md#run-and-assess-one-check). Cite the relevant code and record differences in arithmetic, authorization, call outcomes and unchanged fields.

Extend the same state and operations as the inventory grows. If a simplification excludes real executions or admits extra paths, say how that affects the proposition. A witness may survive a restricted search even when a universal conclusion would exceed its bounds.

If a conclusion depends on exact quantities, ask the agent to vary the smallest unit that can change it. Check whether the next amount depends on the order of earlier calls. A single precomputed fee cannot stand in for a rule that rounds at each update. For a small set of inputs, compare every reachable case with exact calculations and independent implementation calls. Leave missing cases visible. For a claim about arbitrary amounts or sequences, [consider a proof](prove.md) and state how the implementation meets its premises.

## 4. Add evidence for a deployment

When a decision depends on an actual claim, ask [Observe](observe.md) to identify the deployment, checkpoint, recorded owner, amount, prior payments and available funds. Check which values reach the initializer and which remain free. A [matching initial trace](observe.md#reuse-one-mapping) can still leave other starts possible. Keep the operator’s future choices separate from the readings.

## 5. Test the handoff

Give a fresh agent an unfamiliar sequence of operations already covered. Leave the earlier conversation behind.

> An operator’s first attempt to pay Alice failed. Bob then collected his claim. Can Alice still collect in full? Show the balances after each call and compare them with the implementation. Leave the saved work unchanged.

Have the reader locate the original propositions, identify which still apply after Bob’s payment and show what had to be checked afresh. Inspect what the agent had to write. A new starting balance, action order or property is ordinary work. If the agent recreated the ledger or copied a transfer guard, find the missing connection. If the existing model only represents one claimant, extend it at its owner and record the open case until then. [Reusing a result](../explanation/reuse.md) requires a separate argument about which executions the earlier check covered.

## 6. Maintain the full goal

Update [the coverage goal](author.md#maintain-a-coverage-goal) against the interface and revision. Distinguish behavior readers can find, operations they can run together and propositions actually checked. Keep missing refusals, arithmetic limits, transaction boundaries, independent comparisons and relevant observation gaps concrete. A successful retry check settles one question. The handoff above may still expose competing claims as unfinished work.

After a change, ask [Review](review.md) which checks and decisions use the affected rule. Follow imports and any parallel representations. A new callback can introduce an ordering absent from every old search. Rerunning those searches alone would miss it.
