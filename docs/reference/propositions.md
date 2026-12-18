# Propositions and evidence

A **proposition** is a statement a reader can examine independently under a behavior. It has its own address, conditions and evidence. A **use** connects one piece of evidence to the statement and explains what it supports, illustrates or challenges.

[Read a behavior](../explanation/reading.md) · [Author a claim](../how-to/author.md) · [Verify the implementation](../how-to/verification.md) · [Records](records.md)

## Files and addresses

The behavior owns its `propositions` array. Edit the section in `dossier.json` or the [section file](records.md#dossiers) named by the manifest. The [pool behavior](../../examples/pool/dossiers/pool/dossier.json) has four propositions and one Spock check. A recorded call establishes that the pool refused a request for two. The check addresses a different question, whether *any* sequence could pay in full without more funds.

| Selection | Logical address |
| --- | --- |
| Claim in a behavior | `<dossier>/<section>/<behavior>/propositions/<id>` |
| Native Spock check in that behavior | `<dossier>/<section>/<behavior>/<check>` |
| Saved Certora rule or invariant | `<dossier>/verification/<run>/rules/<name>` |
| Named theorem, execution or calculation | `evidence/<dossier>/<fact>` |

Use `catalog <address> --json`, `related <address>` and `search --kind proposition` or `search --kind certora`. The address of a proposition selects its enclosing behavior and the checks it cites. A rule selects its recorded inputs, prerequisites and the statements that cite it. For a larger search, `related` includes descendants. Explorer’s **Connections** follows one link at a time.

Editing a statement changes the catalog. It cannot change the assertion evaluated by a tool. Use `verify` or `impact` on the statement to inspect its support. Use the native check address for `check`, `replay` or `assess`. An investigation’s `baseline` and `uses` select Spock checks. A frozen comparison retains those checks and their declared inputs. Its scope excludes the surrounding prose claims and Certora projects.

## Authoring a proposition

This behavior uses an execution and records an unresolved claim about a later action. The enclosing dossier declares the execution in [`facts`](evidence.md).

```json
{
  "id": "payment",
  "title": "Payment from free funds",
  "description": "An unaffordable request leaves the debt outstanding.",
  "propositions": [
    {
      "id": "refusal",
      "statement": "The pool refused the full claim of two units with one unit free.",
      "uses": [{
        "fact": "retry",
        "role": "supports",
        "location": "Second call",
        "basis": "The call returned false. The recorded debt stayed at two."
      }]
    },
    {
      "id": "retry",
      "statement": "The operator retried payment before the next epoch.",
      "gap": "The record ends at the refusal. A later receipt would establish the retry.",
      "uses": []
    }
  ],
  "checks": []
}
```

Proposition IDs are unique within the behavior and follow the [record naming rules](records.md#addresses). When present, the array must be nonempty and account for every local check. A check may inform several statements. A statement can depend on several checks or entirely different evidence.

| Field | Meaning |
| --- | --- |
| `id`, `statement` | Stable ID and a single declarative sentence in the direction the reader is evaluating |
| `when` | Optional conditions such as caller identity, a balance threshold or a choice of schedule |
| `exception` | Optional boundary where the conclusion changes |
| `uses` | List of citations. An empty list requires `gap`. |
| `gap` | Optional unresolved question or missing evidence. Say what would close it. |
| `consequence` | Optional consequence of the supported statement. Explorer withholds it if the basis is incomplete or challenged. |

Each use selects exactly one of `check` (local check ID), `fact` (local fact ID) and `rule` (`<run>/<name>`). Include `role`, a readable `basis` and optionally `location`, such as an assertion name or a call number. A rule can support an implementation claim without a Spock model. A relevant source belongs in the behavior’s `sources`. A [support link](evidence.md#support-links) on a check still governs its reasoning assessment.

| Role | Intended reading |
| --- | --- |
| `supports` | The selected result contributes to establishing this statement within the described scope. |
| `challenges` | The evidence gives a reason to reject or narrow the statement. |
| `assumes` | The argument takes this result as a premise. |
| `illustrates` | A concrete instance helps explain the rule. It cannot establish the whole claim on its own. |

## Reading a status

Read the evidence and the sentence separately. A Spock check can select several properties and witnesses and still have one verdict. A theorem proves its own statement. A Certora invariant has a base case and a set of preservation cases. None of these tools evaluates the surrounding prose.

| Proposition status | What it means |
| --- | --- |
| `review` | A required use has changed or lacks applicable, conclusive evidence. Review that use first. |
| `challenged` | A required use challenges the statement or has a negative outcome. Inspect the exact property and assumptions. |
| `open` | A gap is recorded or there is no supporting use. |
| `documented` | At least one use supports the account and the preceding conditions do not apply. This is an editorial status. |

The table gives precedence from top to bottom. Illustrations carry their own status. When a required check changes, the recorded run and its implementation, operation and reasoning assessments can have different states. See [freshness and applicability](results.md). The author still needs to review whether the statement follows from those inputs. A green result cannot detect a missing premise in the sentence.

When a required use needs review, Explorer keeps the individual results visible and places the original explanation under **Earlier interpretation**. A theorem can remain proved while the amount it was applied to changes. A stale illustration alone leaves the other uses intact.

For a behavior without authored propositions, Explorer lists the native titles and outcomes under **Spock checks**. Search uses the same category. Only authored statements appear under **Propositions**.

## Worked examples

A behavior entry may have an `example` alongside `propositions`. Use `kind` equal to `sequence` for a series of actions, `comparison` for separate cases or `branches` for alternatives with the same `start`. Give each a declarative `title` and an `origin` describing the evidence and conditions. A branching example requires the common `start`.

`columns` contains at least two distinct headings. Each of at least two `rows` has one nonempty string per column. The first cell names the action or alternative. `propositions` is a nonempty list of local proposition IDs that justify the display. Explorer withholds the example if a referenced claim needs review, remains open or is challenged. Review each cell against the cited evidence. These are selected examples, never a claim that every reachable state has been drawn.

## Saved Certora results

The [Certora record](certora.md) describes the project, the selected declarations and the retained outcomes. Use `"rule": "pause/quotesAfterStop"` with the owning run ID and the exact CVL name. The rule checks a particular implementation. A separate use must explain its relevance to a human statement.
