# Cite and verify implementation sources

A change to the caller guard can alter who may stop a price feed even if the body of `stop()` stays identical. Locate the revision behind the claim and cite both the guard and the operation. Ask [Workspace](../../skills/workspace/SKILL.md) to find the copy the project already maintains.

[Documentation](../README.md) · [Workspace setup](workspace.md) · [Record formats](../reference/records.md)

> Find the exact oracle revision used by this decision. Show me the cited guard, its source location and every check that relies on it. Report missing files or mismatches before changing any pins or caches.

If the file is already part of the project, [cite it directly](#cite-code-in-the-project). For another repository, [pin the revision and file digest](#pin-code-from-another-repository). In either case, [link the build to a deployment](#establish-the-link-to-a-deployment) before making a claim about an address.

## Distinguish a source from a reference

Use the implementation itself to resolve how a call behaves. Use deployment records and observations to identify what ran and what was measured. Keep those citations direct. An audit, upstream test or prior specification can identify a case worth examining. Express that case in the dossier, with its own conditions and evidence.

For [Solidity verification](verification.md), write the CVL, configuration, harnesses and helpers inside `certora/`. Only the selected implementation and its actual Solidity dependencies come from the source project. The staging command resolves these files at their pinned identities. A previous report can inform the review without becoming a result on the current build.

## Cite code in the project

Record the revision under review. In the behavior or [guidance entry](guidance.md), list the workspace-relative paths in `sources`. Include the conditions that govern the operation. For example, the [OSM dossier](../../examples/osm/dossiers/osm/dossier.json) cites both the [caller guard](../../examples/osm/src/osm.sol#L53-L64) and the [stop operation](../../examples/osm/src/osm.sol#L97-L99).

```text
"sources": ["src/osm.sol#L53-L64", "src/osm.sol#L97-L99"]
```

Dossier reads the working tree, including uncommitted edits. A local range tracks only the selected lines. Cite the whole file when changes elsewhere could affect the rule. Follow imports, inherited behavior and callers to identify any further dependencies.

Use regular UTF-8 files. Authored paths exclude hidden segments, symlinks, parent traversal, absolute paths, `node_modules` and generated results or assessments. Check the **entire file** for sensitive material. Explorer can serve all of it even when a citation selects a single line.

## Establish the link to a deployment

For a claim about a particular deployment, ask for three pieces of evidence. Each answers a different question.

| Evidence | What to establish |
| --- | --- |
| Source identity | The repository, revision and file that contain the rule under review, including the guard and relevant inherited code. |
| Build correspondence | The compiler settings, linked code and executable bytes produced from that revision. Identify any excluded regions and explain why. |
| Deployment identity | The chain, address and checkpoint at which the runtime was observed. For a proxy, resolve the active implementation and any routing decision at that checkpoint. |

The [oracle example](../../examples/osm/observations/README.md#limits) reports a match over 4,684 executable bytes and a difference in 52 bytes of metadata. A reviewer can describe the executable comparison precisely while keeping original build provenance open. A matching file digest alone would support only the first row.

Keep build comparisons with the project’s implementation evidence and the historical deployment readings with its [observations](observe.md). The [operational review tutorial](../tutorials/operational-review.md) shows how to check the starting evidence independently. If the records cannot establish which implementation was active, restrict the answer to the revision you inspected. State the missing link explicitly in the review.

## Pin code from another repository

Choose an alias for the revision. Use separate aliases when two revisions must remain available together. In a trusted local clone, verify the commit and path, then hash the complete file as stored in Git. This example uses the [reviewed OSM revision](https://github.com/sky-ecosystem/osm/blob/ec26fd0e081dc815ca50064130fba5cdfde0cddb/src/osm.sol).

```sh
commit=ec26fd0e081dc815ca50064130fba5cdfde0cddb
git cat-file -e "$commit^{commit}" &&
  git cat-file -e "${commit}:src/osm.sol" &&
  git show "${commit}:src/osm.sol" | shasum -a 256
```

Use the lowercase SHA-256 over the original bytes, including line endings. A Git blob ID hashes a different input. Add the declaration to `dossiers/sources.json` in the project that consumes the external code. The bundled OSM project uses local citations and needs no registry.

```json
{
  "version": 1,
  "sources": {
    "oracle": {
      "repository": "https://github.com/sky-ecosystem/osm",
      "commit": "ec26fd0e081dc815ca50064130fba5cdfde0cddb",
      "checkout": "modules/oracle/source-cache/osm",
      "files": {
        "src/osm.sol": "9bbd0d4d2b501a7c7708bb8406d332c45b12d93af21adaa4a1738e7ec0414ddb"
      }
    }
  }
}
```

Use an HTTPS URL without credentials, query or fragment. Record a full lowercase Git commit of 40 or 64 hexadecimal characters. List each cited path relative to the external repository. Set `checkout` to an existing directory relative to the workspace, or omit it to use only the offline cache. Moving a checkout leaves the pin identity intact.

Cite `@oracle/src/osm.sol#L97-L99` in `sources`. A range on a pin locates the passage for the reader. Dossier verifies the entire file. A match establishes equality with the declared bytes. Verify the revision's provenance and any connection to deployed code independently.

Reserve `@alias/path` for source citations. Keep specifications, imports, traces, implementation exercises, deployments and [observations](observe.md) at ordinary workspace paths.

## Inspect and populate the offline cache

Set `workspace` to the absolute path of the project containing the registry, and run these commands from the plugin directory. The first lists all registered sources. The second inspects just `oracle`. Both leave the workspace untouched and work offline.

```sh
bin/dossier sources --root "$workspace"
bin/dossier sources oracle --root "$workspace" --json
```

If the example pin is missing, import it from the bundled project. For your own pin, supply a verified local tree containing every declared path for that alias.

```sh
bin/dossier sources oracle --from "$PWD/examples/osm" --root "$workspace"
bin/dossier sources oracle --root "$workspace"
```

Expect `available` for `@oracle/src/osm.sol`. The importer resolves relative `--from` paths from the invoking directory. The tree can be outside the workspace. Dossier verifies all declared files before writing any, ignores unlisted files and caches verified bytes under `dossiers/.scratch/sources/<sha256>`. It ensures the ignore rule and leaves the checkout untouched.

## Recover an unavailable pin

The command exits 2 for an invalid declaration or an unavailable selected file. Start with the reported location.

| Status | Action |
| --- | --- |
| `available` | Read the matching code and confirm that the revision applies. |
| `missing` | Restore the checkout or import a verified tree with `--from`. |
| `mismatch` | Compare the file with the reviewed revision. Correct the checkout or repopulate a damaged cache. Check line endings before changing any pin. |
| `error` | Inspect the reported path, file type, permissions and encoding. |

A missing checkout file permits a cache lookup. A present file with a different digest or a read error takes precedence over a matching cached copy. Resolve the discrepancy at the reported path. Rebuilding the SQLite index cannot restore missing bytes.

## Restore a fresh checkout

Start with `sources` in the new checkout. If another local workspace already resolves these pins, Dossier can reuse it without a network connection.

```sh
bin/dossier --root "$fresh" sources --from-workspace "$prepared"
bin/dossier --root "$fresh" impact
bin/dossier --root "$fresh" replay
```

The importer reads only declared files. Aliases and local paths can differ. Repository, commit, file name and SHA-256 must agree. It validates the selection before writing any missing bytes. A changed active checkout blocks reuse even when a matching cache exists. Add a source ID before `--from-workspace` to restore one revision. Use `--from` for an ordinary checkout that has no workspace registry.

A reproduced counterexample still refutes its proposition. Review implementation correspondence separately and inspect any withheld conclusion before relying on it.

## Review consumers before changing a revision

Once a behavior or guidance entry cites the pin, find its users by logical citation without a line range. A registry entry alone creates no links. For the local example, use `file:src/osm.sol` instead.

```sh
bin/dossier related file:@oracle/src/osm.sol --root "$workspace"
bin/dossier impact --root "$workspace"
bin/dossier verify --root "$workspace"
```

Follow each affected address and [review the evidence](review.md). A missing or changed source can reopen an implementation assessment while the native model result remains current. Revisit dependent decisions when the pin changes, even if the selected lines look identical.

Before replacing the pin, [freeze any decision](investigate.md) that must remain reproducible. Keep the cited files available until the export succeeds. A bundle includes whole cited files and materializes selected pins under `archived-sources/<alias>/`. Declare applicable `LICENSE` files at the repository root or beside the pinned source so the export can verify and include them. Check additional notices, redistribution rights, sensitive data and external replay dependencies before handoff.

Commit the registry and citations. A fresh clone needs access to the configured checkout or an explicit offline import. Keep generated caches local.

## Compare two deployed revisions

> Keep the old oracle revision available. Compare the reader guard and its inherited dependencies across both revisions. Identify which deployment used each version at the decision checkpoint and which checks need a fresh implementation exercise.

Use separate aliases for the two revisions if both must be cited. Preview the proposed citation changes in the project diff. Check that a range still points at the intended function in the new file. Moving a modifier while leaving the public function unchanged can invalidate an earlier explanation.

Run the same call against both revisions with the same caller and initial state. For the oracle, test both an authorized caller and one without permission. If the expected call now reverts, show the trace through the revised guard. Ask [Review](review.md) to distinguish the source change from any change to the model or deployment. A shared model may continue to describe one revision while losing correspondence with the other.
