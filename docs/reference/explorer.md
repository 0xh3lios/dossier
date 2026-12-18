# Dossier Explorer

A behavior page explains one mechanism. Its tabs cover the whole behavior. Follow an evidence label under a proposition to inspect the rule, test, model or proof behind that statement. The selected statement and its conditions stay visible while you examine its evidence.

[Open a workspace](cli.md#explorer) · [Read the pool example](../tutorials/read-a-dossier.md) · [Find a saved answer](../how-to/explore.md)

## Scope and navigation

| Selection | Reading scope |
| --- | --- |
| Dossier | All modules and the evidence the dossier owns |
| Module | The behaviors in one `modules` entry and the evidence relevant to them |
| Behavior | One mechanism, its propositions and the checks, facts and rules they use |
| Proposition | The title links to the sentence in context. In a focused evidence view, the numbered link returns to that sentence and **All propositions** widens the view. |
| Native check | The selected Spock outcome, its inputs, model, paths and assessments |
| Evidence record | A calculation, execution or theorem, its current status and its consumers |

**Dossiers** follows the [workspace outline](records.md#dossier-outline). Behaviors appear before the dossier’s evidence. **Investigations** holds alternatives and findings. **Guidance** holds project conventions. Each collection has its own filters. **Changes** covers the workspace.

Press `/` to search across collections, use the arrow keys and Enter to select a result, and press `?` for contextual help. Escape closes the current dialog. **Connections** beside a record’s address follows direct links in both directions. **Show references** reveals technical identifiers and file citations.

A dossier has four main views. Narrower selections expose the views that have relevant material. The outline preserves **Code & verification**, **Models & proofs** or **Operations** when the new subject supports that view. The same behavior may have several kinds of evidence, or an open claim awaiting its first check.

## Behaviors

The dossier and module list mechanisms. Each behavior places its propositions under the shared account of callers, conditions, effects and refusals. Numbers below a worked example lead to the propositions it illustrates. Use the numbered link in an evidence view to return to the sentence or Back to resume where you left off. Numbers follow the reading order. Use the [record address](#record-links) for a lasting reference.

The inventory counts authored [propositions](propositions.md) and Spock checks separately. A single check can inform several statements. A behavior without authored propositions lists the native titles under **Spock checks**. Search uses the same distinction.

A challenged statement keeps the wording the author tested. Read each result with the assertion it concerns. In the pool, Spock rules out a path to full payment and Lean proves a bound on the amount payable. Both results count against the same claim.

**Reviewed** means the saved assessment still matches its inputs. The catalog calls this [`linked`](results.md#applicability). Read the reviewer’s reasoning before applying a result to the code or a deployment.

## Code and verification

This view groups the source, execution tests and saved [Certora rules and invariants](propositions.md#saved-certora-results) relevant to the selection. File revisions and cited ranges constrain which code the reader is inspecting. A saved rule has its own native result. An author’s explanation connects that result to a proposition. Missing implementation evidence leaves that question open.

## Models and proofs

| Starting point | First useful detail |
| --- | --- |
| Dossier | Shared components, state and operations. The optional map shows direct static calls between described operations when they form a small tree. The list also works for cycles, multiple callers and unconnected components. |
| Module | The lead operation, where designated. Its steps show call order, inputs, success and refusal. |
| Behavior | The environments that supply this behavior’s checks. Checks with the same selected conditions share one account of them. |
| Proposition | The specific property or theorem and the assumptions needed to apply it. An authored comparison can show which inputs change the answer. |

Open an operation to inspect the guards, effects, refusal and available Spock definition. A theorem beside an operation includes the author’s argument for using it. The theorem’s proof status concerns its Lean declaration.

**Execution environments** distinguishes prescribed sequences, comparisons, calculations and choices at successive states. Numbered steps explain an authored order. Separate branches can start at the same point. The retained state tells you what survives a transition. Only the native report can supply a recorded path.

**Checks** gives a flat search across the selections when the inventory is large enough to switch views. Expand a check for its scope and outcome. **Spock model and properties** lists the native declarations and any saved expressions. The run details contain the returned paths. A named reachability witness can support a possibility. A shared run with several properties has a single verdict. [Model records](models.md) describe how the view is assembled.

**Distinct states** counts states in the search. Open the run details to inspect the paths Spock returned. In the [pool search](../tutorials/read-a-dossier.md#3-check-whether-a-different-order-could-pay-in-full), **Starting state where the property fails** is the entire trace. Ruling out payment requires the search over all permitted continuations from that state.

## Operations

Follow a checkpoint on a proposition to compare the starting state with the modeled outcome. Read the network, block and time together. The checkpoint can supply constants, constrain an initial replay or provide context only. Subsequent actions can be hypothetical. An illustrative start describes a constructed case.

**Exact values, mapping and effective start** contains the deployment address, provenance, inputs and replay details where available. A trace match means a compatible reconstruction exists for the supplied fields.

## Investigations

**Compare** places the named alternatives above their outcomes when one group identifies the pair unambiguously. Identical check titles appear once above the alternatives. Otherwise each check keeps its own title. Review the actual starts, actions and properties before attributing a difference to the stated change. **Spock checks** lists every referenced and local check.

## Changes

**Needs attention** at `#/changes` lists stale or unresolved work, outstanding assessments, affected investigations and guidance awaiting review. A current, assessed refutation can stand. A missing obligation can still appear under coverage without a change to any saved result.

When several records report the same changed evidence file, the unfiltered feed can show that input alongside affected findings, current Spock results and proofs. Open the individual records to see which assessments need work. A result can stay current while its application to a particular balance moves under **Earlier interpretation**.

**Recent changes** at `#/changes/recent` shows at most one event per current address. The default window covers 30 days at catalog read time. Saved timestamps supply the initial events. A catalog refresh can detect an edit or a change of status. **Detected** records when Explorer noticed it. Reloading discards those in-memory comparisons. Use Git history for deleted records and earlier versions.

## Record links

The fragment after the server URL selects the record and view. For the refusal below, the [logical address](records.md#addresses) an agent can use is `pool/claims/payment/propositions/refusal`. The browser opens the payment behavior and selects the sentence with `?proposition=refusal`. A citation link adds `cite` with the URL-encoded evidence address. This puts the named evidence first within the selection. Share the logical address across sessions. The server URL and port belong to the current process.

| Example fragment | Content |
| --- | --- |
| `#/dossiers/pool/claims/payment?proposition=refusal` | One sentence within the payment behavior |
| `#/dossiers/pool/claims/payment?view=implementation&proposition=refusal` | Implementation evidence for that sentence |
| `#/dossiers/pool/claims/payment?view=models` | Spock selections and mathematical results used by this behavior |
| `#/dossiers/pool?view=models&component=pool&operation=pay` | The payment operation, its guard and the accounting theorem |
| `#/dossiers/pool?view=models&environment=ordinary` | Choices and checks using existing funds |
| `#/dossiers/pool?view=operations` | The pool's calculations and illustrative starting conditions |
| `#/dossiers/osm?view=conditions` | Named distinctions and the behaviors they affect |
| `#/dossiers/osm/operations/stop/validity?view=model` | Native model details, when saved with the result |
| `#/dossiers/osm/operations/stop/validity?view=snapshot` | The selected checkpoint and values |
| `#/dossiers/evidence/pool/capacity` | Lean declaration, proof receipt, assumptions and consumers in the pool workspace |
| `#/investigations/withdraw?view=compare` | Pair of alternatives. `left` and `right` can each select a full check address |
| `#/guidance/authority-scope?view=connections` | Direct links to shared guidance and its sources |

Use **All propositions** or select the owner in the outline to widen the view. A saved CVL selection opens at `#/dossiers/<id>?view=implementation&rule=<run>%2F<name>`. Change `view` to `connections` to see its prerequisites and the propositions that cite it. See [propositions and saved verification](propositions.md) for the corresponding addresses and statuses.

A pair comparison defaults to the baseline when present, then prefers a different local check as the second choice. Filtering differences is a display operation. The [comparison digest](results.md#comparisons) still covers all participating checks.

## HTTP interface

| GET endpoint | Response |
| --- | --- |
| `/`, `/app.js`, `/style.css`, `/lookup.css`, `/check.css` | Explorer page and static assets. |
| `/api/catalog` | Catalog JSON. Optional `address` uses the same selection as `catalog`. With no address, `navigation=1` includes the current outline in `navigation` or the selected dossier ID in `focus` for a single-dossier server. |
| `/api/search` | Search results as JSON. Optional `q`, `kind`, `limit` and `offset` follow CLI search rules. |
| `/api/related?address=<address>` | Direct incoming and outgoing links for one record or `file:<path>`. The CLI also includes descendants of a record. Optional `limit` and `offset` use the same bounds as `related`. |
| `/api/source?path=<path>` | Full UTF-8 text of a currently referenced file. Supply a workspace path or pinned reference without the line suffix. Each request checks the live workspace. |

Pinned responses include `X-Dossier-Repository` (percent-encoded), `X-Dossier-Commit` and `X-Dossier-SHA256`. Requests require the exact host `127.0.0.1:<port>`. A mismatched host returns 403, other methods return 405, unknown resources return 404 and request or workspace errors return 400.
