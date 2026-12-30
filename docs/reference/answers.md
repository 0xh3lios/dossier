# What does the reader receive?

Use `--json` for one UTF-8 JSON value on standard output. An error gives
`{"error":"…" }` and a nonzero exit code. Help gives `{usage: string[]}`.
Addresses always use the full spelling in the records table. The root selects
the repository. Reading a record never runs its command.

## One answer

`read` returns these fields. `find` returns `{words, answers}` with the same
objects in relevance order. An empty list means there was no match.

| Field | Meaning |
| --- | --- |
| `address`, `kind`, `file` | Exact identity, subject type and editable repository path |
| `title`, `record` | A heading and the complete addressed JSON value |
| `restsOn`, `usedBy` | Arrays of addresses one step away, including contents and citations |
| `files`, `related` | File inputs and other behaviors with a common link participant |
| `missingSources` | Pinned inputs absent from this computer. Omitted if all are here. |
| `standing` | `{is, reasons, receipt?, review?}`. The receipt is an address. The review includes its saved fields and a computed `current` flag. |
| `search` | Only on searches. `{scope, targets, paths, attacked}`. Each path gives a trace, step count and matching replay or null. The attack is null or an independent test with a computed `current` flag. |

For ordinary records, `is` is `open`, `stands` or `read`. The last requires a
current acceptance by a reader. A structural record covers its own inputs.
Follow its children for their answers. A claim needs supporting evidence.
An argument also needs a current acceptance. For a property, `is` is
`holds`, `violated` or `open`. A qualifying example cannot decide it.

## Other commands

| Command | Result |
| --- | --- |
| `verify` | `{addresses, checked, mistakes, missingSources, run, unread, properties}`. Without an address it adds `handbook`, the workflows to write down, each with `file` and `reasons`. Only mistakes or evidence to run cause a nonzero exit. `missingSources` gives a count and adds files with `--missing-sources`. Mistakes and run entries include reasons and the owner, file and address when known. Unread entries give a dossier and count, plus addresses with `--unread`. With `--standing`, `standing` maps each checked address to the same standing object as `read`. Open or violated properties give their address, file, answer and reasons. |
| `run` | One evidence address gives `{address, file, record, saved, output?}`. A dossier, several addresses or `--stale` gives `{results}` in selection order. Each record is a receipt. A failed, unavailable or unfinished attempt gives a nonzero exit. |
| `packet` | `{out, key, packets}`. Each row gives a Markdown file name and subject count. The separate private key holds packet membership, the comparison hash and any changed statement. |
| `sign` | `{preview, seen, blockers, saved}`. Each row shows the subject, file, record, proposal and prior judgment. Evidence includes its receipt. A claim or argument includes cited words. An attack includes its runs. With `--key`, `skipped` lists missed packets and reasons. Each `withheld` row gives the changed subject, original, changed text and reader’s reason. Repeat with the full `--seen` code to save. |
| `new` | `{address, writes, saved}`. Each write gives `file`, `exists` and `record`, or `text` for a page of the handbook. Use `--input` for a complete record, or `{dossier, sections}` keyed by section name for a dossier. |
| `guide` | `{topics, handbook}` or `{topic, text}` with Markdown text. Each entry of `handbook` gives `id`, `title`, `file`, `written` and its `open` questions. |
| `ask` | `{question, subject, title, now?, short, columns, rows, lines, folds, reading}`. Read `short` first. Each row has the cells named in `columns`, the `account` behind the name and `steps` with functions, conditions and source lines. `lines` say what is unknown or closed. `folds` hold the longer lists. `diff` adds `changes`, `missing` and any `requirements`. `setup` gives `{title, verdict, short, tables, tree}` and adds `receipts` with `--save`. With `--questions <file>` the result is `{reading, list}`. |
| `explore` | `{url}` for the loopback server |
| `build` | `{folder, open, list, title, systems, behaviors, parts, attention, problems, left}`. `open` is the first page and `list` the file with the parts that somebody can write. `parts` counts them by state. `attention` names each outdated or broken part with its `reasons`. `left` gives each page or answer that could not be made, with `what` and `why`. An unwritten part never changes the exit code. With `--part` the answer is `{part, title, file, state, reasons, purpose, shown, without, fields, template, written, records, properties, example}`, or `{matches}` if several parts fit. Each record has its `claims` with `state` `open` or `stands`. |

## Reader requests

Send `GET /api/read?arg=pool` or `GET /api/find?arg=free&arg=balance`.
Repeat `arg` for each positional argument in order. Use `reading`, `on`
and `per` for the corresponding authority options. The server also accepts
`ask`, `guide` and `verify`. Use `unread=true` for the addresses to read and `standing=true` for the map. Use `missingSources=true` for the missing file names. It uses the root selected at startup. Only
the terminal can run evidence, sign a judgment or write records.

The server accepts local GET requests at the printed address. A request
cannot change the root or pass command flags. The reader keeps one loaded
workspace. On the next request it checks file and directory metadata,
reads changed inputs and rebuilds the links. A file that cannot be read
gets one repair in the list of mistakes. Its users stay open and give the
file name. Other pages remain available. Review lists are shared across visits. Other
pages can load while the server prepares the lists.

### All rows

`/api/catalog` gives one row for each record that a list shows, without
the pages. `systems` holds the reading order. Each has `topics`, whose
`groups` name behaviors by address. `claims` and `evidence` give `is`,
the state of the `reader`, and `uses`, the number of arguments or claims
that cite the row. `reader` is `read`, `changed`, `objected` or `unread`.
`shown` counts the supporting evidence of a claim by kind, and `cites`
all that it cites. `attention`
holds the mistakes, the evidence to run and the workflows to write down.

`/api/version` gives `{version}`. It changes when the files have changed.

### One page

`/api/page?arg=workspace` gives `groups` in reading order, `properties`
by topic and the latest observed reading in `latest`, when present.
Each group has a title and rows. Each row identifies a record by
`address`, `kind` and `title`. The summary gives a first sentence or the
property statement. A simulation never replaces the latest observation.

Use any record address as `arg`. The page joins the read answer to
`refs` keyed by address. Each judged row has its own standing. A review
shows its date, role, judgment, reason and whether the comparison still
fits. Use `read` for the hashes and complete record.

| Page | Additional fields |
| --- | --- |
| Dossier or section | Ordered `sections` with pages and claim counts. The number that stand includes those read. A section returns its title in `record`. Use `tab=evidence` for a dossier’s evidence or `tab=authority` for its summary. |
| Property or argument | `arguments` with their cases, cited claims and assumptions. A related question in `see` supplies no argument. |
| Behavior | Claims and cited evidence in `refs`, including unambiguous file ranges. `before` and `after` share a participant. That alone does not establish call order. |
| Evidence | `last` gives the latest receipt when present. A rule includes its `project` and the result of that rule. A search path includes `actions` only when the trace matches the saved output hash. |

### Authority

`/api/directory?reading=readings%2Ftoday&owner=controls` accepts either
option or neither. It gives `readings`, `selected`, `accounts`,
`settings`, `rights`, `acts` and `requirements`. The owner limits the
code definitions. The selected reading supplies the accounts. The
default is the latest observation, or a simulation if that is all there is.

A setting gives its `meaning`. Without a reading, `changes` has one row
per right in the code, with who, the wait and any condition flag. An empty
wait means this code states none. With a reading, a setting has one line.
`now` is the value if there is just one, and `places` counts the values.
`who` names those who decide, and `when` gives the fastest of them. The
detailed question keeps each decider, limit and wait apart.

`/api/ask?arg=who&arg=controls%2Fauthority%2FPool.limit&reading=readings%2Ftoday`
gives the same answer as the terminal. Each row has `who`, `account`,
`what`, `where`, `people`, `when`, `through` and `steps`. `first` marks
an account that first has to let itself in. A row of `stop` adds `open`,
and a row of `diff` adds `was`. A plan comparison includes the tested
requirements in `requirements` when present. Both `setup` and `diff` run
trusted workspace code for those tests.

### Source and search

`/api/source?arg=pool.mjs%23L7-L35` returns `{first, lines, start, end, total}`.
Line numbers start at one. The range is inclusive. Without a range
`end` is zero. Add `full=yes` to see all lines. Only local records,
listed inputs and saved outputs are available. Hidden paths, links,
missing files, changed pins or outputs and invalid ranges give errors.
A pin can supply verified bytes from the content cache. Request the pin
by name. The hidden cache path itself stays private.

`/api/code?arg=pool.mjs%23L7-L35` returns `{ref, start, end, total, lines}`
with the cited lines alone. A single line that starts a function runs to
its end. `lean/Pool.lean::capacity` finds a declaration by name. More than
160 lines are cut, and `end` still names the last one.

`/api/results?arg=free&arg=balance` gives `{words, answers}` in the
order of `find`. Each hit contains only `address`, `kind` and `title`.
Use the address to fetch the page.

## Saved attempts

A small host output also appears as `output` on the run answer. The receipt
pins the declared output file by hash. Each save replaces the receipt. If the project provides an
expected output file the command compares bytes before counting the result.
A Lean receipt includes the theorem type. The code reviewer judges whether
that type expresses the intended claim.

A requirement answer includes `applications`, one row per reading with its
latest receipt, result and standing. Use `ask setup` with `--save` to keep
one attempt for each requirement and reading. This runs the workspace's
trusted JavaScript. The local server accepts read requests only and never
accepts a save flag.

For a machine-readable contract replay, print an object with `path`, `test`,
`start`, `calls` and `outcome`, or a `replays` list of those objects.
Use the retained trace hash, the initial state and one caller and function
per call in order. Each path answer includes `matched` and an optional
`problem`. Review the actual assertions before relying on a match.
