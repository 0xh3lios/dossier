# Share a way to test a claim

A reviewer finds that two small withdrawals pay a different fee from one large withdrawal. The difference belongs in the behavior with its evidence. The idea of splitting the next payment is useful on other contracts, even when the answer turns out to be different.

[Documentation](../README.md) · [Workspace](workspace.md) · [Guidance](guidance.md) · [CLI](../reference/cli.md#lookup-commands)

## Choose the right place

| What you want to keep | Where it belongs |
| --- | --- |
| The procedure for reviewing a result, including which records the agent may change | The [Review skill](../../skills/review/SKILL.md) |
| A repeatable way to compare a mathematical assertion with executable arithmetic | A plugin [method](../../methods/mathematical-reasoning.md) |
| A comparison worth trying when an amount can be split | A [portable tactic](../../tactics/accounting/rounding.md) or a local tactic for the project’s payment mechanism |
| The meaning and scale of the units shared across several dossiers | Reviewed [Guidance](guidance.md) |
| Which account receives the remainder, at which revision, and how you established that | A [behavior and proposition](author.md) with its actual evidence |

The six skills remain the entry points. A short lookup can end at the saved answer. A harder task may call for a method and a technique that helps distinguish two outcomes. A project can add a technique without editing an installed skill.

## Find an applicable technique

> Review the fee calculation. Check whether the same total can give a different outcome if the requests are split. Leave the records unchanged.

From the plugin directory, pass the absolute project path as `$workspace`. In a chat, the agent can do this for you.

```sh
bin/dossier methods --root "$workspace" --skill review --topic rounding
bin/dossier methods method/mathematical-reasoning --root "$workspace"
bin/dossier methods tactic/accounting/rounding --root "$workspace"
```

The list gives each page’s short description and topics. Omit the topic to find other terms. Read only the pages relevant to the current uncertainty. A local technique and a portable one can share a name. Their `project/` and `tactic/` addresses stay distinct. The [MCP server](../reference/mcp.md) offers the same lookup.

## Save a project tactic

Ask Workspace to save the comparison for the people who will use it. Check the topic across roles first. For instance, `methods --topic rounding` can find a technique for reviewers that a Workspace filter would miss.

Improve an existing project page if it already covers that decision. For a new technique, write a short Markdown page in `dossiers/tactics/<group>/<name>.md` at the project root. This example belongs in `dossiers/tactics/payments/batch-fees.md`.

```markdown
---
skills: author review investigate
topics: payments rounding
---

# A fee at the batch boundary

Use when a request can enter the same batch in several pieces.

Keep the payer, total, fee schedule and batch ID fixed. Split the request
at a raw-unit boundary. Compare the fees charged, the balance returned
and the remainder carried into the next batch.

A different fee schedule would change two premises at once. Verify the
selected schedule before attributing a difference to the split.
```

The header has two lines in the order shown. Use space-separated skill names and topic tags, without repeats. Choose lowercase letters, digits and single internal hyphens for group names, file stems and topics. Supply a single-line heading, one short line for discovery and a body separated by blank lines. Keep each page under 32 KiB. Dossier reads regular UTF-8 files one group deep. It skips nested folders and links.

Check the list, then open just the new page.

```sh
bin/dossier methods --root "$workspace" --skill review --topic payments
bin/dossier methods project/payments/batch-fees --root "$workspace"
```

Review a tactic by trying both a case it distinguishes and a case where its advice would mislead. Keep the limit beside the technique. Remove obsolete suggestions. The project needs no new registry, review receipt or index rebuild for a text edit.

## When a technique changes the answer

A tactic is advice. It cannot grant access, require a command, prove a fact or supply an unmeasured input. Check its suggestions against the task and primary evidence. Changing the suggestion alone leaves the earlier verdict and assessment intact.

If a split reveals an unsupported claim, change the claim or its evidence at the owner when authorized. If several conclusions depend on the same interpretation of a unit, maintain that interpretation in [Guidance](guidance.md). Follow [review and renewal](review.md) for the affected uses. A frozen comparison travels with its evidence and cited conventions. It does not need the library of techniques that helped the author find the case.
