# Maintain shared project guidance

Two transfers of 50 units incur a fee of one unit if the system charges one percent on the batch and rounds down. Applying the same rate to each transfer and rounding first yields zero. If several teams depend on the rounding convention, give it a shared entry in Guidance.

Keep the rule that calculates the fee in the implementation’s [dossier](author.md). Record the fee charged at a particular block in an [observation](observe.md). The guidance entry explains which rounding convention applies, where to check it and what change should prompt a review.

[Documentation](../README.md) · [Workspace setup](workspace.md) · [Record formats](../reference/records.md)

Guidance affects how readers interpret evidence. It cannot authorize an action, constrain a Spock execution or establish a measured value.

Use a [project tactic](methods.md) for a way to challenge an answer, such as comparing one batch with two transfers. Use Guidance for a shared interpretation that the answer relies on.

## Find an existing convention

Ask [Workspace](../../skills/workspace/SKILL.md) to find an existing convention before creating one.

> Check whether our fee is rounded per transfer or once per batch. Show the source, a case where the answers differ and which records rely on this interpretation. If the evidence conflicts, leave the convention open.

To see how Dossier links a convention to the records that use it, follow a permission through the [bundled oracle](../../examples/osm/). The fee example below uses your own workspace.

```sh
bin/dossier search "authority" --kind guidance --root examples/osm
bin/dossier guidance authority-scope --root examples/osm
bin/dossier catalog osm/quotes/permissions --root examples/osm
```

The [authority entry](../../examples/osm/dossiers/guidance/foundations/authority-scope/entry.json) distinguishes the power to grant access from permission to read a quote. Inspect its scope, sources, limitations, review triggers and direct users. The behavior view includes the convention it relies on. Establish a particular caller's permissions from the deployment at the selected checkpoint.

In your project, ask for the relevant entries or open **Guidance** in Explorer. Browse by subject or expand folders in the sidebar. Check for relevant conventions even when a new subject has no links.

## Organize guidance by subject

Start with **Foundations**, the one folder `init` prepares in the shared library. Use it for terminology, units, authority and conventions that readers need across the project. Add a subject folder when it helps readers find a more specific rule. For example, group debt classifications under `accounting/debt` and instructions for interpreting oracle samples under `oracles/observations`. Let the entries you have determine which folders you need.

Place each new entry in at least one subject folder. Use `--in` to give the parent folder relative to the workspace root. The command creates missing folders and appends the entry ID.

```sh
bin/dossier new guidance debt-classes --title "Debt classification and settlement eligibility" \
  --in dossiers/guidance/accounting/debt --root "$workspace"
```

This creates `dossiers/guidance/accounting/debt/debt-classes/entry.json`. Its address is `guidance/debt-classes`. Consumers use `"guidance": ["debt-classes"]`. Choose an ID unique across the entire library. Folders organize browsing and have no effect on which records depend on an entry.

A [standalone workspace](workspace.md#move-a-standalone-workspace) uses `guidance/` at the project root. Use `--in guidance/accounting/debt` there.

## Create or update an entry

Edit the existing `entry.json` when the same convention applies. If the project needs both meanings to remain addressable, give the new one a distinct ID. Before changing an entry that supports a retained decision, [freeze the investigation](investigate.md) while its inputs are available.

```sh
bin/dossier new guidance fee-rounding --title "Fee rounding at settlement" --root "$workspace"
```

Without `--in`, the draft goes in `dossiers/guidance/foundations/fee-rounding/entry.json` or, in a standalone workspace, `guidance/foundations/fee-rounding/entry.json`. The command refuses to overwrite an existing folder.

Replace the draft with the project's actual rule and citations. This example assumes a settlement specification at `accounting/fees.md`.

```json
{
  "kind": "unit",
  "title": "Fee rounding at settlement",
  "summary": "The settlement fee rounds down once on the sum of eligible transfers.",
  "owner": "Settlement maintainers",
  "scope": "Nonnegative transfers in a single batch at one fee rate",
  "guidance": [
    "Sum the eligible amounts in base units before applying the rate.",
    "Multiply the sum by the rate in basis points, then divide by 10000 using integer division."
  ],
  "limitations": ["Refunds and batches with multiple rates require separate rules."],
  "reviewWhen": ["The settlement code changes the fee base, rate scale or rounding point."],
  "sources": ["accounting/fees.md#L5-L12"],
  "references": []
}
```

Choose a [declarative title](write.md) and the closest kind. Use `term` for project vocabulary, `unit` for scale and rounding, `authority` for permissions, `time` for clocks and ordering, `evidence` for reproduction requirements, `modeling` for abstractions and `convention` for other shared practices.

Name the owner and scope. Include at least one item each in `guidance`, `limitations` and `reviewWhen`. Supply at least one citation across the two lists.

- `sources` accepts [local paths, line ranges and pinned files](sources.md). Dossier tracks the selected material. Explorer and exported bundles can expose the entire cited file.
- `references` holds textual citations such as a revision URL or a record ID. Dossier tracks the text alone. Inspect external targets manually and name the event that should trigger another review.

## Review before reliance

Check the entry against its sources and challenge the boundary. At 100 basis points, two transfers of 50 base units yield a fee of one unit when rounded together and zero when rounded separately. Confirm which result the implementation produces. Record exceptions or leave the entry in draft if you cannot establish the distinction.

When the entry is supported and you can update the project, record the review and inspect its status.

```sh
bin/dossier guidance fee-rounding --review --root "$workspace"
bin/dossier guidance fee-rounding --root "$workspace" --json
```

The first command checks completeness and source availability. It writes `review.json` beside the entry with the review time and fingerprints of the entry and selected sources. The reviewer remains responsible for the interpretation.

| Status | Action |
| --- | --- |
| `draft` | Complete the entry and check the evidence before relying on it. |
| `ready` | Confirm the scope fits and no event in `reviewWhen` has occurred. |
| `review` | Inspect `changed` for revised text, unavailable sources or unreadable review data. Resolve the cause before renewing the review. |

## Declare only material dependencies

Add `"guidance": ["fee-rounding"]` to the narrowest record whose interpretation depends on the convention. Inside `entry.json` the same field holds advice. In a consumer it holds IDs. List every required entry directly.

| Consumer | Effect |
| --- | --- |
| Dossier | All its behaviors share the context and every check depends on it. |
| Behavior | The rule travels with that behavior and its checks. |
| Check | That check depends on the entry. Several propositions can rely on the same check. |
| Investigation | The new checks and comparison depend on it. Referenced checks retain their original dependencies. A comparison can rely on guidance even without new checks. |

Reopen the entry to confirm the expected direct users. An unlinked entry remains discoverable without affecting unrelated checks.

## Resolve conflicting conventions

Suppose the settlement guide says to round once per batch, while an older adapter rounds each transfer before summing.

> Use the two transfers of 50 units to trace both implementations. List the revisions still in service, the fee paid under each and the records using the existing guidance. Report the disagreement before recording a review.

First check that both paths use the same fee base and rate. A difference between gross and net amounts can masquerade as a rounding discrepancy. Then choose the appropriate change.

- **One shared rule, one mistaken explanation.** Correct the entry, cite the decisive code or specification and review the consumers. Keep the ID so the existing links lead to the correction.
- **Two active rules.** Give each convention an explicit scope and a distinct ID. Assign dependencies to the affected behaviors or checks. A system spanning both adapters may need both conventions and a model that applies each at the right step.
- **Unresolved disagreement.** Document the competing interpretations and what would distinguish them. Leave the disputed entry unreviewed. If an existing reviewed entry overstates its scope, narrow its scope and flag the affected consumers for review.

After a split, inspect `usedBy` on **both** entries. Follow each direct user to the decisions that consume its checks. Search for the vocabulary and units as well. An unlinked calculation can still embody the old rule. Verify that a reader opening either entry can tell which revision it covers and where to look for the calculation.

## Move an entry

Existing entries directly under the library root remain readable. Check for [reserved names](../reference/records.md#workspace-layout) before moving one. An entry cannot also be a folder for other entries. If a flat entry already occupies `foundations/`, choose another parent with `--in` or move that entry first.

Move the entire entry directory, including `review.json` if present. Keep the directory name and cited inputs unchanged. For example, moving `fee-rounding/` from `foundations/` to `accounting/fees/` preserves the review and the link `guidance/fee-rounding`.

Run `bin/dossier guidance fee-rounding --root "$workspace" --json` again. Check that `manifest` points to the new location and that `status` and `usedBy` are unchanged.

## Reassess affected work

Run `bin/dossier impact --root "$workspace"` after an edit or a review trigger. Check the affected assessments and findings separately.

- A missing entry, draft, invalid review or changed entry text blocks dependent runs. Restore the original inputs or review the revised entry.
- If only a cited source changed or disappeared, previously reviewed wording can still support a model run. The implementation assessment and dependent findings need attention. Restoring identical inputs can recover the earlier review.
- After a material change, [review the consumers](review.md) and reconsider their decisions. Rerun Spock when executable inputs change. Repeating an editorial review with identical inputs leaves the existing evidence intact.

Dossier checks local changes on demand. Assign responsibility for external events and time-based reviews to the named owner. During read-only work, report the discrepancy and affected records.
