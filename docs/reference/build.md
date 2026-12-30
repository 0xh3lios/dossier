# `dossier build` · How Do I Share the Pages?

Run `dossier build` in the project. It writes a site that needs no server. Open the printed `index.html` with a double click, or put the folder `site` on any host.

```sh
dossier build --root examples/pool
```

This is optional. No other command looks at the result, and a project without a site is complete. [Explore](explore.md) shows the same pages while you work.

| Option | Effect |
| --- | --- |
| `--part <part or dossier>` | Give everything for one part and check its file. This writes nothing. |
| `--out <folder>` | Use another folder than `dossiers/.build`. It holds the written parts too. |
| `--defaults` | Leave the written parts out, for a comparison. |
| `--without-code` | Leave out the source lines that the pages cite. |

## What Is in the Folder

| Path | Who writes it |
| --- | --- |
| `site/` | Every build makes it again. |
| `parts.json` | Every build. It lists what somebody could write and what needs another look. |
| `content/` | You or an agent. A build never changes it. |
| `.gitignore` | The first build. It holds `*`, so Git ignores the whole folder. |

Delete the folder to remove every trace. To share the written parts with others, change its `.gitignore`. A build keeps the file as it finds it. The [pool](../../examples/pool/dossiers/.build/content/outline.json) does this. Until then the text exists on this computer only, and `git clean -fdx` removes it.

## Write the Missing Parts

Each part has a default, so the site works from the first run.

| File in `content` | What it holds | Without it |
| --- | --- | --- |
| `site.json` | `title`, `intro` | The name of the project folder |
| `outline.json` | `systems` with their `topics` and `behaviors` | The groups and dossiers of `workspace.json` |
| `systems/<id>.json` | `summary`, `map`, `facts` | A map of the links in the behaviors, if there are any |
| `topics/<system>/<topic>.json` | `summary`, `related` | The summary of the dossier |

Ask for one part at a time.

```sh
dossier build --part outline
dossier build --part topics/paying/refusal
dossier build --part pool
```

The answer holds the records behind the part, each claim with its conditions and whether it is open, the properties that rest on them, what to write, where it appears and a file to start from. The name of a dossier finds its topic. If several parts match, the answer lists them. Run it again after an edit to check the file. A build of the whole site is needed only at the end.

To change the order of the site, begin with `outline`, because the other parts follow it. A behavior that the outline forgets appears under “Everything else”. For a better title alone, write `title` in the file of the system or topic.

Text can have paragraphs, `**bold**`, code marks and links. Keep to the length that the answer names, because the first page and the lists show the text too. A link leads to one of these.

| Link | Leads to |
| --- | --- |
| `[the shortfall](pool/claims/payment/claims/full)` | A record. Prefer the claim that says it. |
| `[what is left](paying/refusal)` | A topic, or a system by its id alone |
| `[the source](https://example.org)` | A page on the web |

If nothing has the address, the site shows the words without a link and the list says so. Beside a link to a claim, a property or a piece of evidence that is open now, the site writes “open”, whatever the text says.

`parts.json` has one entry for each part with its state.

| State | Meaning |
| --- | --- |
| `empty` | Nobody wrote this part, or its file holds nothing to show. The site shows the default. |
| `filled` | The site uses the part. Its links work and its records are the ones its author has read. Nobody has judged the sentences. |
| `check` | The site uses the part. The `reasons` name what to look at. |
| `broken` | The file cannot be used. The site shows the default. |

The `basis` in a file says which state of the records its author has read. It covers the words of every behavior and claim behind the part, their conditions and gaps, whether each claim is open, which evidence it cites and the answers of the properties that rest on them. For `site.json` it covers the dossiers’ summaries, whether all, some or none of the claims of each dossier are open, and the answers of all properties. When one of these changes, the site keeps your text, says that its records have changed and the list says whether the words or the states moved. Read them again before you copy the new basis.

These parts are introductions. They carry no standing, so link the claims behind them. The [build skill](../../skills/build/SKILL.md) has an agent do this work.

## What the Site Holds

It has every record that the live pages show, with its evidence, standing and reviews. Names of accounts come from `dossiers/names.json`. The same records and parts give the same files.

- **Code.** Only the lines that a page cites come along. Check that you may publish them, or use `--without-code`.
- **People.** Each reading has its lists. The questions about one account are answered for the latest observed reading. A setting has the answer for all its deployments together. Ask about one place with [ask](ask.md).
- **Plans.** Each simulated reading is compared with its base. This runs the project's requirement tests, as `ask diff` does. Build only a workspace whose code you trust.
- **Paths.** The folder of the project and your home folder are cut out of every text.

A build reads the saved records and never asks a chain. Take a new [reading](ask.md) first if the values are old. Mistakes in the records do not stop it. The answer counts them and [verify](verify.md) lists them.

To design a site of your own, start from the files in `site/data`. `catalog.js` has one row for each record. A file in `records` has the pages of one dossier, in the shapes of the [reader requests](answers.md#reader-requests).
