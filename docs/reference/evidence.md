# Evidence records

The optional `facts` array gives each theorem, calculation or execution its own address in a dossier. A **receipt** records the outcome for a particular set of inputs. A proposition cites the fact in `uses` and explains its relevance. A check can depend on the same fact through `support`.

[Documentation](../README.md) · [Record fields](records.md) · [Execution and results](results.md) · [Proof and review procedure](../how-to/prove.md)

| Kind | Successful status | What the receipt represents |
| --- | --- | --- |
| `theorem` | `proved` | Dossier inspected a named Lean theorem and recorded its native type and axiom dependencies. |
| `calculation` | `calculated` | A reviewer attested to the output of a host calculation on the declared inputs. |
| `execution` | `executed` | A reviewer attested to a concrete execution of the implementation and its recorded output. |

A Spock check has its own [native outcome](results.md#outcomes). Spock’s `mode: "prove"` attempts induction for a model. The CLI command `prove` inspects a Lean declaration.

## Identity and common fields

The address is `evidence/<dossier-id>/<fact-id>`. It stays the same when a dossier moves between configured collections. A dossier with `modules: []` can own facts without a Spock check. The [pool manifest](../../examples/pool/dossiers/pool/dossier.json) contains one of each kind.

All common fields are required.

| Field | Type and meaning |
| --- | --- |
| `id` | Stable local ID, unique among the dossier’s facts. |
| `kind` | `theorem`, `calculation` or `execution`. |
| `title` | Declarative heading for the result. |
| `statement` | Human-readable account of what the result establishes. |
| `assumptions` | String array of premises, units, inputs or environmental conditions. |
| `limits` | String array of exclusions and unsupported interpretations. |
| `files` | Nonempty array of distinct workspace-relative input paths. Use whole local text files. |

The last two prose lists can be empty. Place the implementation, scripts, measurements and proof project with their host owners. Use the workspace root as the base even when the dossier lives in a separate collection. Source aliases and line ranges used in behavior citations do not substitute for these files.

## Lean theorems

| Extra field | Pool value | Meaning |
| --- | --- | --- |
| `project` | `lean` | Workspace-relative path to the host’s Lake project. |
| `module` | `Pool` | Module that defines the declaration. A module `Pool.Accounting` would require `Pool/Accounting.lean` inside the project. |
| `declaration` | `Pool.capacity` | Exact Lean declaration name, including its namespace. |

Module and declaration names use dot-separated identifiers containing ASCII letters, digits and underscores. Each identifier starts with a letter or underscore.

For the reason to use a theorem here, see [Lean proofs and the limits of a search](../explanation/lean.md). For the complete record shape, see [Register a theorem](../how-to/prove.md#register-a-theorem).

The pool lists `lean/lean-toolchain`, `lean/lakefile.toml`, `lean/lake-manifest.json` and `lean/Pool.lean`. The toolchain pin, TOML configuration and defining source are mandatory. Include local imports and the project manifest when used. Every file must be inside the project. The runner accepts Lean source files and those three project files. It supports self-contained projects without external Lake packages. Pin a stable release in the form `leanprover/lean4:vX.Y.Z`.

[The runner](../../src/lean.ts) builds the declared module from the listed files in a clean temporary directory. It checks the reported Lean version against the pin. Lean then inspects the named declaration in the elaborated environment. A definition, a theorem imported from another defining module or a successful build with no such theorem fails this check.

The accepted axiom basis is a subset of `propext`, `Classical.choice` and `Quot.sound`. A declaration depending on `sorryAx` or a project axiom does not qualify. The receipt lists the actual dependencies. Its type comes from Lean. The statement, assumptions and limits are authored text. Dossier does not translate between that text and the proposition.

## Calculations and executions

Both kinds add a nonempty `method` string describing reproduction and an `output` path distinct from every input. Include all inputs needed to interpret or replay the result, including the code that produced it. Keep large integers in exact form and record units.

```json
{
  "id": "balance",
  "kind": "calculation",
  "title": "One locked unit is available for this claim",
  "statement": "The gross locked balance exceeds the reservation by one raw unit. There are no free units and two remain due.",
  "assumptions": ["The supplied decimal counts are exact and use the same unit."],
  "limits": ["The input is illustrative. It has no deployment or time provenance."],
  "files": ["observation.json", "calculate.mjs"],
  "method": "node calculate.mjs",
  "output": "balance.json"
}
```

The pool’s [execution](../../examples/pool/exercise.json) instead records seven calls, their returns and the balances after each call. Its inputs include [the implementation](../../examples/pool/pool.mjs) and [the harness](../../examples/pool/exercise.mjs). State whether a concrete run uses a synthetic setup, a fork or an observed transaction. A fork run can model a hypothetical intervention at a historical block.

## Support links

A behavior, check or investigation can declare a `support` array. Each entry requires an exact `record` address, a `relation` and a nonempty `basis`. Use each record at most once per list.

```json
{
  "support": [
    {
      "record": "evidence/pool/capacity",
      "relation": "reviewed",
      "basis": "The short model preserves the three balances and admits no contributions. Inaction covers the balance effect of a refused call. The mapping omits the return value."
    }
  ]
}
```

| Relation | Reviewer's assertion |
| --- | --- |
| `assumed` | The conclusion depends on an explicit premise still awaiting independent justification. |
| `reviewed` | A reviewer compared the definitions and explained the mapping and exclusions. |
| `differential` | A reviewer compared corresponding executions or outputs on specified inputs. |

Each describes a judgment. None turns a Lean proof into a proof of the implementation. A current link marked `assumed` still makes the conclusion conditional.

A behavior’s support applies to its checks. Put a narrower premise directly on the check. A link on an investigation applies to the comparison as a whole. A check’s `evidence` and `implementationEvidence` remain file lists for observations and implementation review. They serve a different purpose from `support`.

## Receipts and status

Each receipt lives at `results/evidence/<fact-id>.json` beside the owning dossier manifest. The file contains a `receipt` and a `checksum`. The receipt records `address`, `inputs`, `recordedAt`, `status` and `basis`. Input digests cover the record itself, listed files and any host output. A successful Lean receipt also supplies `proof.toolchain`, `version`, `module`, `declaration`, `type` and `axioms` under `proof`.

Read the current view’s `status` before using the saved `receipt.status`. The view adds the logical address, `owner`, `manifest`, `changed` and `usedBy`.

| Other view status | Interpretation |
| --- | --- |
| `open` | Inputs are available. No receipt has been saved. |
| `stale` | An earlier receipt exists but its recorded dependencies have changed or disappeared. |
| `unavailable` | Required material or tooling was unavailable, or Dossier could not validate the receipt. |
| `failed` | A proof attempt failed or a reviewer recorded an unsuccessful host exercise. |

Read-only commands inspect retained evidence without compiling Lean or running host methods. A saved proof can be read on a machine with no prover. Its receipt describes the earlier toolchain. Changes to undeclared dependencies cannot be detected from file digests.

## Lookup and renewal

| Command | Effect |
| --- | --- |
| `search --kind theorem` | Find declarations and records. The other kinds are `calculation` and `execution`. |
| `evidence [address]` | Read all facts or one exact address. Use `--json` for the full receipt. |
| `related evidence/pool/capacity` | Follow declared inputs and consumers. Start from a changed file with `related file:lean/Pool.lean`. |
| `impact <address>` | Inspect changed inputs, dependent records and withdrawn findings. |
| `verify evidence/pool/capacity` | Check the saved fact. A supported fact exits 0. A gap exits 2. |
| `prove <address>` | Run the trusted Lean project and replace the receipt for a theorem. |
| `attest <address> --basis "…"` | Replace a host receipt with a reviewer’s judgment. Use `--failed` for an unsuccessful exercise. The command never runs `method`. |
| `assess <exact-check> --layer reasoning --basis "…"` | Record why the linked facts support this check under its present assumptions. |

Preserve prior receipts before replacing them. A failed proof attempt can replace a previous success. An altered proof, assumption, input or conversion can reopen `applicability.reasoning` while the Spock result stays current. The reasoning assessment also depends on the model outcome, the link itself, and the bound snapshot and mapping when present. Renew implementation and operational judgments separately where needed.

An unresolved link can withhold a finding. A revised comparison needs a fresh assessment of its conclusion. A [frozen investigation](../how-to/investigate.md#freeze-a-comparison) includes the facts it uses, their receipts and their declared files. It does not bundle a Lean toolchain.
