# Read a saved answer

[Documentation](../README.md) · [CLI reference](../reference/cli.md)

Ask [Explore](../../skills/explore/SKILL.md) for an answer from saved evidence. Name the operation, deployment or revision you care about. Try the bundled oracle example in Codex or Claude Code with Dossier and [Node.js](../reference/cli.md#runtime).

> Use Dossier’s Explore skill on the bundled OSM example. Would stopping updates invalidate the current price for a permitted reader? Show me the decisive step, distinguish observed facts from modeled actions and open Explorer so I can follow along. Leave the records untouched.

Expect a link to the local Explorer and an explanation tied to a block, caller and check. [Compare the answer](#inspect-the-oracle-comparison) against the saved alternatives.

## Locate the record

Explore can start the server from the plugin directory and share the printed URL. For another repository the agent substitutes its absolute path for `examples/osm`.

```sh
bin/dossier --root examples/osm explore --port 0
```

Open the printed URL. Select the **?** icon or press `?` for help with the current page. Press Escape to return to the same place.

Press `/` to search for an operation, participant or consequence. Choose a result with the arrow keys and Enter. To find behaviors involving a named actor, open **Actors & state** in a dossier and select the actor. The results follow declared participation.

In **Dossiers**, expand a subject in the [reading outline](workspace.md#curate-the-dossier-outline). A dossier opens on its behaviors. The **Evidence** folder follows the behavior sections when the dossier owns proofs, calculations or executions. A link to one of those records opens the folder directly.

Each sidebar filters the active collection. In **Dossiers**, narrow the list by type or behavior coverage. In **Investigations**, select a finding status. In **Guidance**, combine the entry kind with its review status. The text field matches names, addresses and folders. **Reset** clears the filters for that tab. Workspace search still covers all three collections.

In a dossier, select a behavior to read the rule, refusals and preserved state. Under **Propositions**, each title states a claim. The status beside it reports the outcome of its Spock check. Open a proposition to see the inputs, properties and evidence behind that outcome.

From the behavior inventory, select a result under **Model inputs** or **Snapshot inputs** to inspect its proposition. The second column distinguishes recorded and illustrative evidence. A trace can cite a snapshot solely for provenance. A row can carry several results. **Unchecked** finds behaviors with no checks. A dash means only that the indicated input category has no check.

When present, **Coverage goal** describes the intended scope. **Still open** lists known omissions. Open **Quote updates** to see a missing case. The existing checks hold the update interval fixed. They leave the timing of the next update after an interval change unresolved. Read `catalog osm/updates` or `impact osm/updates` for the same goal in the CLI.

Open **Guidance** for an index by subject. In the sidebar, open **Foundations** and select **Ward authority and reader permission**. Follow the entry to the behaviors and check that use it. An entry keeps its link when it [moves between folders](guidance.md#move-an-entry).

Use **Hide details** to give the article more room. **Show details** brings back scope, citations and assessments. On narrow screens, look below the article. Use **Refresh catalog** after edits. When finished, ask the agent to stop the server.

### Check the breadth of the answer

Suppose an agent says that the reader permissions have been checked. Expand the selection from `osm/quotes/read` to **Quote access**, then ask for the exact addresses behind that statement. In the bundled example, `impact osm/quotes` separates three different pieces of evidence.

| Address | What the record supports |
| --- | --- |
| `osm/quotes/read/access` | A design check varies permission and quote validity to test how the getters respond. |
| `osm/quotes/read/observed` | A trace matches one set of historical reads. Inspect the caller before applying it to another reader. |
| `osm/quotes/permissions` | A documented behavior describes changes to permission. It has no check of its own. |

For this inventory, `verify osm/quotes/read` exits 0 and `verify osm/quotes` exits 2. Both answers are useful. A getter check can model the caller as either permitted or unpermitted while leaving a change of permission between updates unexplored. If revocation matters, ask for a path containing the grant or revocation and a later read by the same actor.

Start with **Actors & state** when you know who is affected. Start with **Conditions** when the same actor could receive different answers depending on state. Return to the full dossier before reporting coverage. A participant filter omits the owner’s goal. [Compare the three gaps](../explanation/coverage.md#three-different-gaps-in-one-dossier) before deciding whether to ask for another check.

## Follow the first price through the oracle

Open **Oracle Security Module** and select **Conditions**. Choose **First sample staged**. A sample can be available to a permitted reader through `peep()` while `read()` still fails. The branches lead to behaviors relevant to that distinction. Several conditions can hold at once.

1. Follow `Oracle::first_quote` to **Model**. Read the property and its state predicates. Open the specification to see their definitions. The actions and guards describe the model. They cannot tell you which actions actually occurred.
2. Open **Result**. Select the first state and move right with the arrow keys. The first update stages the sample. After the wait, the sample still sits in the next slot. The second update promotes it to the current slot in state 3.
3. Select a field name to follow its values. Use **Changed fields** when available to hide rows that stay constant throughout the displayed path. Open **Unchanged** or **Full step** for the selected state. Home and End take you to the first and last states.

A witness shows one possible execution. To check whether promotion is inevitable, [test a progress property](../tutorials/investigation.md#3-strengthen-the-property). If Spock returns a loop, select the return edge to inspect the state that can recur.

## Follow a proof to a decision

> Open the bundled withdrawal pool. Find the reason we need a contribution even if we can split payments arbitrarily. Show me the statement that covers every installment size and which parts depend on the implementation.

In Explorer for `examples/pool`, search for `Pool.capacity` or open **Withdrawal pool → Evidence**. Compare the assumptions with the **Lean declaration**. Open `lean/Pool.lean` to see exactly what a call does. The **Used by** links lead back to the behavior, a check and the funding decision.

The [theorem](../explanation/lean.md) says what follows from the ledger’s rules. The check’s **Reasoning** review explains the mapping. **Implementation** and **Operation** describe the code and starting inputs. Inspect the qualifying assumptions before using a green result. A stale receipt describes an earlier proof. The [pool tutorial](../tutorials/capacity.md) shows what happens when only the reservation changes.

## Review changes

**Changes** opens on **Needs attention**. The count covers checks that need a run or assessment, affected investigations and guidance due for review. A current counterexample can be a complete answer. Expand **Coverage gaps** separately to find behaviors without checks or records without an inventory.

Select **Recent changes** to see the latest activity per record in the past 30 days, including completed work. Choose **Include older records** when available to go further back. Use the filters above the feed to narrow the results by text or record type. Open a card’s title for the full record. In **Connections**, follow an outgoing link to an input or an incoming link to a consumer. Select a file to see its other consumers. The network icon opens the next record’s connections. Each view shows one step. Check the individual review status before deciding which answers an edit affects.

Explorer uses the saved times of runs, assessments and guidance reviews. A **Detected** time marks when Explorer noticed a difference between catalog reads in this tab. Reloading the page clears those comparisons. For a complete edit history, consult version control.

## Find a record and follow its links

Ask Explore to trace the answer to its owners and any decision that relies on it. These lookups show how the agent can follow the evidence without starting Explorer.

```sh
bin/dossier --root examples/osm guidance
bin/dossier --root examples/osm search "stop quotes" --kind behavior
bin/dossier --root examples/osm catalog osm/operations/stop
bin/dossier --root examples/osm catalog --participant Reader
```

Search matches all supplied word prefixes in the catalog. Try a condition such as `first sample staged` or a saved Spock name such as `Oracle::first_quote`. It excludes source bodies, raw reports and the optional original question. Page through `--limit` and `--offset` before concluding a record is absent. Participant names are case-sensitive.

To find decisions that depend on this behavior, follow its links.

```sh
bin/dossier --root examples/osm related file:src/osm.sol --limit 5
bin/dossier --root examples/osm related osm/operations/stop
bin/dossier --root examples/osm catalog investigations/withdraw --json
```

For a file, supply the exact workspace path or `@id/path` without a line range. For a record, follow the `baseline` or `uses` link back to the original check. A dependency search only finds declared links. Read the cited source, including guards and imports, before relying on an interpretation.

## Follow an effect to the caller

In the [pool](../../examples/pool/dossiers/pool/dossier.json), start with the claim and follow its incoming accounting link. Then inspect the participant that writes it.

```sh
bin/dossier --root examples/pool relationships pool/claim --direction in
bin/dossier --root examples/pool relationships pool/vault
bin/dossier --root examples/pool catalog pool/claims/payment/relationships/debit
```

The caller asks the vault to pay. The vault can refuse. On success it reduces the amount due and the free balance. The native refutation concerns **full payment without additional funding**. Partial payment is possible. The balance change requires no call to a claim contract.

In Explorer, open **Claim payment**, select the behavior and follow either endpoint under **Relationships** to compare incoming and outgoing links. Search by the participant key with the **Relationships** filter for a direct route. Select the proposition to see its scope and recorded result.

## Find a model worth reusing

> Find the checks that reuse the oracle’s administrative actions. Which of their initializers admit the historical quotes? Could we use one of these results to answer a question about a different caller?

```sh
bin/dossier --root examples/osm models osm --text
bin/dossier --root examples/osm compare osm/quotes/read/access \
  --with osm/quotes/read/observed --text
```

Use **Model** to follow other checks in the same specification. Inspect the selected initializer, even if the constant names and property look familiar. Here `Oracle::cases` varies permissions and substitutes small prices, while `Oracle::checkpoint` uses the configured prices. Ask for the different caller’s permission at that block before extending the historical answer. [Reusing a model and its results](../explanation/reuse.md) explains why a wider search can still miss a specific starting state.

## Inspect the oracle comparison

In **Oracle Security Module**, open **Stopping updates preserves both quotes**. At [Ethereum block 26,038,516](../../examples/osm/observations/README.md) both prices were valid. The [update path](../../examples/osm/src/osm.sol#L131-L139) checks the stop flag. The [getters](../../examples/osm/src/osm.sol#L141-L153) read the buffers after checking the caller’s permission. Open the violated proposition. In **Model counterexample**, switch between the initial state and `Oracle::stop`. The stopped flag changes. The value and validity of each quote stay the same. The source links in **Implementation** open the relevant lines. Open **Snapshot** for the recorded values and bindings. Read **Operation** for the basis of the starting state.

Open **Quote validity after stop() or void()** under **Investigations**. In **Overview**, read the shared premises and the change on each branch. Select **Compare**. Check the propositions, initializer, starting evidence, actions and stopping rules before selecting **Differences only**. **Propositions** lists both referenced and local propositions. When there are more than two propositions, use the two selectors to change the pair. The authored finding covers the saved investigation, regardless of the pair on screen.

| Alternative from the same checkpoint | Next `peek()` for the permitted reader | Proposition | Result |
| --- | --- | --- | --- |
| `stop()` | 0.0714999886 USD per SKY, valid | Stopping invalidates the current quote | [Violated](../../examples/osm/dossiers/osm/results/operations/stop/validity.json) |
| `void()` | Zero, invalid | Clearing invalidates the current quote | [Holds](../../examples/osm/dossiers/investigations/withdraw/results/clear.json) |

The counterexample rules out `stop()` for an administrator who needs to invalidate a price. The [local contract tests](../../examples/osm/test/README.md) exercise both calls independently. The checkpoint establishes the starting point only. Neither action nor downstream price use was observed in this comparison.

### Trace a dependency past the visible result

Suppose a reader wants to know whether a lending market can still use a stopped oracle’s price.

1. Open `osm/operations/stop/validity`. In **Connections**, locate `investigations/withdraw` and check how it uses the result. This investigation compares the value returned to a permitted reader.
2. Search the workspace for the market, the call it uses and the rule that accepts or rejects stale data. Include any adapter between the oracle and the market. A lookup by actor can miss a consumer the author never listed.
3. Inspect the market’s own guards, cache and caller identity. If there is a system check, read its model to confirm that the market actually consumes the oracle response on the path in question.

The bundled example ends at the oracle boundary. Report that the valid quote remains available to the modeled reader and leave market acceptance open. Give [Author](author.md) the missing consumer and handoff if the decision requires a joint claim.

## Check the basis before quoting the answer

```sh
bin/dossier --root examples/osm impact osm/operations/stop
bin/dossier --root examples/osm verify investigations/withdraw --json
```

Read the **whole investigation** when the decision matters. A check can remain usable after a changed comparison withdraws the finding. In the unmodified example, verification exits 1. A modified workspace may instead require a new assessment. Check the status before reusing the finding.

For an agent or script, inspect `checks[]` in the [verification response](../reference/results.md#json-views). Read `freshness`, `result.status` and each layer of `applicability` separately. Treat exit 2 as a reason to inspect missing work or an error. A model-only result can exit 0.

Report the rule, its scope and the decisive evidence together. Identify the recorded checkpoint, any hypothetical next step, and the remaining uncertainty. If the basis has changed, [review the change](review.md). If the catalog lacks the precise proposition, [run a trial](investigate.md#run-an-unsaved-trial).
