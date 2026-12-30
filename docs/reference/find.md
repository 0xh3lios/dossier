# `dossier find` · Where Is the Answer?

Use `dossier find <words>` when you know the question but have no record address. Search the workspace in the language of the person asking. The best matches come first.

In `examples/pool`, try the words a saver might use.

```sh
dossier find payment
dossier find reservation
```

“Payment” leads to `pool/claims/payment`. “Reservation” helps explain why the pool can release only one unit. Each word must appear somewhere in the address, title or record. Case does not matter here. If a search misses, try fewer words, a person or a function name. An empty result leaves the question unanswered.

Copy the exact [record address](records.md#addresses) into [`dossier read`](read.md). Read the conditions and challenges before quoting a match.

## Options Shared by All Commands

- `--root <directory>` selects the project containing `dossiers/workspace.json`. From the plugin root, try `dossier find payment --root examples/pool`.
- `--json` returns structured data for a program.
- `--help` shows usage for the command.

Use `--save` with `new`, `run` or `ask setup` to keep the result. [Signing](sign.md) uses `--seen <full-code>` from the preview. [Packet](packet.md) writes its files immediately.
