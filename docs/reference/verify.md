# Which answers need attention?

Use `dossier verify [<address>…]` for the named records and their dependencies. With no address it checks the workspace. It reads saved results without executing evidence or changing judgments.

```sh
dossier verify pool/claims/payment/claims/full properties/withdrawal-capacity --unread
```

1. **Mistakes in the records** include malformed files, missing inputs and unresolved references. Each entry gives the file, address and repairs. A file that fails to parse or meet its form gets one entry. Records that need it stay open and say why. You can read, ask about and sign other records while fixing it.
2. **Evidence to run** includes missing, failed, unfinished or outdated attempts. Inspect the changed inputs. [Repeat](run.md) affected work. Use [ask setup](ask.md) for a requirement at a reading.
3. **Words to read** gives a count per dossier. Add `--unread` for addresses. Begin with changed comparisons, then what a property rests on, then a sample. [Answer objections](sign.md) even when a new run succeeds.

A check of the whole workspace also names **workflows to write down**, the pages of [`dossiers/handbook`](../../methods/handbook.md) that are missing or still have open questions. This is advice. It leaves the exit code unchanged.

The summary counts pinned files missing from this computer. Add `--missing-sources` to list them. This count alone leaves the exit code unchanged. A missing pin or a file with the wrong bytes is a mistake. See [source pins](records.md#workspace-and-sources).

For many pages at once, add `--standing --json`. Look up each checked address in `standing` for its answer, reasons and any receipt or review. Without an address the map covers the workspace.

Make a [reading packet](packet.md) for the changed words. The first two lists cause a nonzero exit code. Unread words, open properties and violations do not. The property list shows which expectations remain open or are violated. A clean check cannot tell whether “accepts” should say “refuses”. See [Review](../../methods/review.md) and the [JSON answers](answers.md).
