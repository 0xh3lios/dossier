# How Do I Install Dossier?

You need Node.js 22.18 or a later 22, or 24.3 or later. The steps take about a minute. At the end the bundled example answers your first question.

## Get the Files

```sh
git clone https://github.com/0xh3lios/dossier
cd dossier
npm ci --omit=dev --ignore-scripts
bin/dossier find payment --root examples/pool
```

The last command lists what the example knows about payments, starting with `pool/claims/payment`. If the packages are missing, every command says so and prints the line that installs them.

To leave out `bin/`, put the folder on your path.

```sh
export PATH="$PWD/bin:$PATH"
```

Then run `dossier` from the root of your own project, or name the project with `--root`.

## Add the Skills to Your Agent

Five skills teach an agent to [read](../../skills/read/SKILL.md), [author](../../skills/author/SKILL.md), [observe](../../skills/observe/SKILL.md) and [review](../../skills/review/SKILL.md) dossiers, and to [build](../../skills/build/SKILL.md) a site from them. Add them from the same folder. The host makes its own copy, so install the packages first.

For Claude Code:

```sh
claude plugin marketplace add "$PWD"
claude plugin install dossier@dossier
```

For Codex:

```sh
codex plugin marketplace add "$PWD"
codex plugin add dossier@dossier
```

Start a new session and ask “What can I still collect after a refused withdrawal? Show the evidence.” Both hosts also accept `0xh3lios/dossier` in place of the folder. Their copy then comes without packages, and the first command says how to add them.

## Know What Your Evidence Needs

Reading, asking, signing and the reader need nothing more. Searches use Spock, which comes with the packages. The rest belongs to your project and runs with the version it names.

| To repeat | You need |
| --- | --- |
| A contract test | The tool your test calls, such as Foundry |
| A proof | Lean and Lake in the version of the file `lean-toolchain` |
| A prover project | A local build of the Certora Prover, whose folder you pass to [`dossier run --from`](../reference/run.md) |

## Update

Pull the new files, install the packages again and add the plugin to your agent once more. Each project names the version of its format in `dossiers/workspace.json`, and a version of Dossier reads only its own format.

**Coming from 0.6.1.** The records are the same. Change `version` in `dossiers/workspace.json` to `0.6.2`. Most saved results still count. Two kinds do not: evidence whose own command is `dossier`, and anything that reads `workspace.json`, such as the program behind your requirements. [`dossier verify`](../reference/verify.md) names them. Repeat them with [`dossier run`](../reference/run.md), and requirements with [`dossier ask setup <reading> --save`](../reference/ask.md).

**Coming from 0.5.** Version 0.6 has a new format, and nothing converts a project by itself. Keep 0.5.6 while you need the old records. To move, [start a new workspace](../reference/new.md) and carry over one dossier at a time. What used to be a proposition is now a [claim](write.md), and each claim names its own evidence.
