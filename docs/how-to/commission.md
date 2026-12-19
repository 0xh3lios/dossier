# Commission a full dossier

Ask for a full dossier when you want an account of the implementation that future contributors can extend. For a withdrawal queue, the next engineer should be able to follow one request through refusal and retry, then run a different sequence without rebuilding the queue.

[Author](../../skills/author/SKILL.md) · [Set up a workspace](workspace.md) · [Review coverage](../explanation/coverage.md)

> Develop a full dossier for the withdrawal queue.

That is enough to start. The agent can consult [methods and local tactics](methods.md) for the mechanism at hand. Add a revision, deployment, use case or boundary if you want to select one. The default commission includes the implementation inventory, independently readable propositions, reusable operations, relevant evidence and a record of what remains open. A [focused investigation](investigate.md) has a smaller objective.

## Agree on the boundary

Ask for the first account of the queue in terms of the implementation a maintainer can inspect. A proxy and its active implementation can have different owners. An inherited check can decide whether the queue pays. A token or recipient can decide the outcome of a transfer.

| Decision | What the dossier should identify |
| --- | --- |
| Which implementation | Source revision, build, entry points, inherited rules and dependencies |
| Which state | Claim identities, amounts, reservations, time, units and who can change them |
| Which interactions | Caller at each boundary, external responses, atomicity, rollback and work deferred to others |
| Which operating circumstances | Relevant deployments, measurements available at a named checkpoint and unknown conditions |
| Which omissions matter | What could reverse an answer and how the team would establish it |

Start with direct references to the source and deployments. Compare upstream specifications, test suites, audits and design notes with the implementation. Recast the useful knowledge in the owning dossier. A familiar upstream rule can suggest a missed obligation. [Implementation verification](verification.md) requires a fresh Dossier project.

## Ask for a first sequence

Have the agent [organize the account for a reader](write.md#build-understanding-across-a-dossier). A new teammate needs to understand the life of a request before studying guards, accounting and exceptional paths. A reviewer opening a result directly needs the decisive conditions beside it.

Choose two or three operations that share state. For a queue, create a claim, attempt it too early and then try again when the claim is eligible. Give the payer exactly enough funds and repeat with one unit less. Start with the smallest case that exposes the important distinction.

The first pass should leave three things a reviewer can inspect together.

1. A [behavior](author.md) explains how the request changes and who can retry it. Separate propositions cover eligibility, preservation on refusal and payment. Each has evidence or an explicit gap.
2. The [shared definition](compose.md) preserves the claim and identity across calls. A model environment chooses the starting epoch, balances and schedule. A later question can select another schedule without rewriting the guard.
3. Independent evidence tests the decisive distinction. A CVL rule can compare the storage before and after a failed attempt. A direct execution can expose what a particular token returned. A Spock counterexample can show that an available retry can still go unused.

Check the sequence early. A full request does not require a single search across the entire interface. Extend the shared operations as the work progresses. Keep each search small enough to understand and say which real executions it excludes or adds.

## Account for the whole interface

Group operations by the state and obligations they share. Trace each public operation through internal decisions, writes, interactions, success and failure. Ask which operations can change the truth of an existing statement. A configuration change or inherited pause can matter as much as a payment.

> Show which operations we have described, which ones can run together and which claims have evidence for this build. Identify the first operation that another agent would need to implement to test a new sequence.

Use the existing [coverage goal](author.md#maintain-a-coverage-goal) to track those gaps. Give routine getters a concise source description. Give an independently consequential assertion its own proposition. Keep alternate implementations separate where the rules actually differ. One revision can support many bounded model variants.

## Establish the operating view separately

A codebase can be well understood while a particular installation remains unmeasured. Ask [Observe](observe.md) for the identities, balances, roles, clock, configured dependencies and prior commitments that constrain the decision at one checkpoint. An unobserved input stays unknown. If the module has no identified deployment, say so.

A saved balance can restrict the starting state. A calculation can establish the funds left after reservations. Neither chooses which caller acts first. Use [Investigate](investigate.md) for alternative orders, contributions or missed calls. Keep every hypothetical intervention visible.

## Test the handoff

Read the dossier in order, then enter through a single search result. From either starting point you should be able to tell what remains due after a refusal and what else has to be true before a retry can pay. Check the reusable operations separately.

Give another agent the saved workspace and a question you kept back. Try a grant, a failed claim and a retry after the grant has been revoked. Ask it to identify the existing definitions, change only the relevant premise and report the answer with its limits.

A strong handoff lets the second agent spend its effort on revocation and retry. If it must reconstruct the ledger, resolve contradictory guards or guess units, name that work in the coverage goal. Once the sequence is executable, compare its decisive result with an independent implementation test.

[Review the account](review.md) before calling it complete. A passing search settles its selected properties inside its bounds. The claim that the dossier covers an implementation requires a separate comparison with that implementation.
