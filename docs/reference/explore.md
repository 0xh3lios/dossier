# `dossier explore` · How Do I Open the Reader?

Run `dossier explore` from the project containing `dossiers/workspace.json`. To open the included example from the plugin root, use the project directory as the root.

```sh
dossier explore --root examples/pool
```

Open the local address printed by the command. Leave the terminal running during your visit. Use `--port <port>` to choose a port. With `--json`, the `url` field gives the address. Press Ctrl+C in the terminal when you finish. A program can read the same page as data at `/api/page?arg=pool/claims/payment`.

The reader prepares the lists once and updates them after an edit. Authority comparisons and setup questions run the project’s requirement tests. Open only a workspace whose code you trust.

Start with the withdrawal pool. Read what happens to the debt after a refused payment. Then [follow the claim through the pages](reader.md) and compare the answer with and without a contributor.

If the wrong collection appears, check the project root and the workspace outline. If a record will not load, inspect the named file and [verify](verify.md) the affected subject.

For the same question in a terminal, use [find](find.md) followed by [read](read.md). Opening the reader gives you the saved evidence. Use [run](run.md) to repeat it.

## Find Your Way

The tables come first. **Claims** has one row for each claim and **Evidence** one for each test, rule, proof, calculation and search. Filter with words or with the lists above the rows. A number beside each choice says how many rows it would leave. Press a column title to sort, again to turn the order round and once more for the reading order. The address keeps all of this, so you can send it to somebody with the same project.

Open a row to see its conditions, what shows it and the code. If a record has a mistake or a result has to be repeated, a line above the rows says so and gives the command.

**Overview**, **Behaviors**, **Properties** and **Assumptions** follow the outline of the project. **Authority** starts with the latest observed reading. Press `/` to search from anywhere.

An open page asks every few seconds whether the files have changed and then takes the new answers. The reader never writes a record or runs evidence for you.

To share the pages with somebody who has no copy of the project, [build](build.md) a site.

## Read a Copy

A copy of the workspace can leave a large input behind if no page shows it. Name it in `left-out.json` at the root of the copy with its `hash`, its `size` in bytes and, if a record cites its lines, their number (`lines`). Every standing stays the same. A reader who opens the file learns that this copy leaves it out.
