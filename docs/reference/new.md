# `dossier new` · How Do I Start a Record?

Use `dossier new <kind> <address>` to lay out a record. Preview the files first. Repeat the command with `--save` to write them.

## Start With an Empty Project

Start with a dossier in the project containing the code. Suppose the implementation is `src/Pool.sol`. Replace the revision with the one you checked.

```sh
dossier new dossier pool --source src/Pool.sol --title "The withdrawal pool" \
  --revision "Pool release 1" --scope "Payments to one saver"
```

In a new workspace the preview includes `dossiers/pool/dossier.json`, a first section in `dossiers/pool/behaviors/overview.json`, the workspace outline, the source registry and a [handbook](../../methods/handbook.md) in `dossiers/handbook`. Review every proposed file. Replace draft text with the real behavior and evidence before relying on it.

Use `--collection` to pick a concrete directory matching a declared pattern. Use `--group` to name the dossier's group. It joins a group of that title or starts one. In a project with a workspace already, preserve its other groups.

## Write Down How You Work

`dossier new handbook` lays out seven short pages in `dossiers/handbook`, one for the maintainer's decisions and one for each kind of work. It adds only what is missing. Each line that starts with `> Open.` is a question for your project. [Handbook](../../methods/handbook.md) helps to answer them.

## Start With the Two Workspace Files Alone

If you want to define the layout before adding a dossier, this minimal `dossiers/workspace.json` looks for dossier folders immediately under `dossiers/`.

```json
{
  "version": "0.6.2",
  "collections": ["dossiers"],
  "groups": [],
  "properties": [],
  "assumptions": []
}
```

An empty source registry in `dossiers/sources.json` needs just one field.

```json
{"sources": {}}
```

Use repository paths for local code, such as `src/Pool.sol#L10-L12`, and leave the registry empty. For external code, [pin](records.md#workspace-and-sources) its repository, full commit and file hashes before citing it.

## Add to an Existing Workspace

Try this preview in `examples/pool`. The section `pool/claims` already exists.

```sh
dossier new behavior pool/claims/retry --title "The saver can ask for less" --source pool.mjs
```

For a complete draft, use `--input <file>` with a repository-relative JSON file. Supply the record itself for a behavior, search, property or requirement. For a dossier supply `dossier` and `sections` in one object, with each section under its stem. Match the ids to the requested address.

## Pick the Smallest Useful Record

| Kind | What to provide |
| --- | --- |
| `dossier` | A unique folder name, revision, scope, first section and place in the reading order. |
| `behavior` | An existing section, one [statement for a title](../how-to/write.md), a source and a claim. |
| `search` | An address like `pool/search/retry`, a Spock specification in `--source`, an open choice, event, bounds and calls. |
| `property` | An address like `properties/retry`, the outcome, beneficiary, origin and scope. Use `--group` for its topic id. |
| `requirement` | An address like `requirements/freezer`, an existing `--property properties/freeze`, expected cases and an exported test in `dossiers/requirements.mjs`. |

Check the preview against the [file owners](records.md). A new dossier needs a real section and behavior. A claim may start with `"evidence": []` if `gap` says exactly what remains to be shown. Keep the outline and files in agreement. [Verify](verify.md) the affected records and [read](read.md) them in order.
