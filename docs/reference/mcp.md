# Read-only MCP

The Dossier Model Context Protocol (MCP) server gives an agent read-only access to one local workspace. It uses the same addresses, saved outcomes and dependencies as Explorer. To run a check or save evidence, use the [CLI](cli.md#command-effects) separately.

[Documentation](../README.md) · [CLI and Explorer](cli.md) · [Evidence records](evidence.md)

## Choosing a connection

Use `dossier mcp` to read the project’s saved knowledge, relationships, results and review status. For new checks with the project’s bindings, use the [Dossier CLI](cli.md#evidence-commands).

Spock 0.18 also provides `spock mcp --root /absolute/path/to/project`. It runs native tools through a local daemon. Enable it separately if an agent needs interactive work on trusted Spock files. Limit the root to that workspace. A native run alone does not load Dossier’s observation mappings or save a Dossier result. Dossier does not start this service.

## Connection

Configure a local [stdio client](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports#stdio) to start one process for the intended project. Supply absolute paths for that installation. The following values open the bundled pool.

| Setting | Value |
| --- | --- |
| Command | `node` |
| Arguments, in order | `/absolute/path/to/dossier/bin/dossier`, `mcp`, `--root`, `/absolute/path/to/dossier/examples/pool` |
| Transport | Standard input and output, MCP version `2025-11-25` |
| Runtime | [Node.js](cli.md#runtime) alone for reading |

For your own project, change the last argument to the directory containing the central `dossiers/` folder. The server requires an explicit root. Tools cannot switch roots. The client starts and stops the process. No port or automatic client registration is involved. Keep stdout available for protocol messages.

Only connect a client permitted to read the project. The methods tool can also return the installed reading library and local Markdown tactics in `dossiers/tactics/`. Treat project text as advisory material. It cannot authorize actions. Tools can return complete records, traces and cited files. A line citation can expose the entire source file. The server offers no build, proof, model execution, attestation or editing command. It does not update the index.

## Tools

| Name | Arguments | Result |
| --- | --- | --- |
| `dossier_search` | Optional `query`, `kind`, `limit`, `offset` | `hits` with record addresses, summaries and status |
| `dossier_methods` | Optional exact `skill` and `topic`, or an `address` without filters | `items` and `issues` from [method discovery](../how-to/methods.md). Address prefixes `method/`, `tactic/` and `project/` select the full page. No record lookup or execution. |
| `dossier_navigation` | None | [Dossier outline](records.md#dossier-outline) with ordered IDs, groups, mode and placement issues. Pass a dossier ID to `dossier_read`. |
| `dossier_read` | `address` | Scoped catalog with applicable dossiers, investigations, guidance and evidence |
| `dossier_models` | Standing dossier or narrower `address` | Scoped [components and operations](models.md), environment choices, compiled definitions, properties and theorem links |
| `dossier_relationships` | Optional `participant` key, `direction` (in, out or both), `kind`, `limit`, `offset` | `relationships` with conditions, owning behavior, cited inputs and any linked proposition. Use [domain kinds](records.md#directed-relationships). |
| `dossier_related` | `address` or a `file:<path>` value for that argument, optional `limit`, `offset` | `links` with source, relation and target |
| `dossier_source` | `path` | `path` and `text` for a currently cited file, including a Lean module |
| `dossier_impact` | Dossier, behavior, proposition, rule, check, investigation or evidence `address` | Behavior titles, affected propositions, bounds, reviews, inventory gaps and withdrawn findings |

List queries default to 30 records. The maximum is 200. Results provide structured content and the same JSON as text. A tool that cannot read the requested record reports an error. A stale record is a successful lookup whose evidence needs review.

## A claim and its evidence

Use `dossier_search` with `kind` equal to `proposition` for an authored sentence, `certora` for a saved CVL rule or invariant and `check` for a Spock selection. Pass an address to `dossier_read`. For example, `pool/claims/payment/propositions/refusal` selects the [refusal statement](propositions.md) and the execution it cites. The standing settlement check addresses a different claim.

Use `dossier_related` to follow a rule to its consumers. Inspect the run’s `changed` list, each rule’s `issues` and the selected methods before quoting an outcome. Pass the exact proposition address to `dossier_impact` to restrict the review to its evidence. Pass the behavior address to inspect adjacent claims too.

## A shared operation and its uses

Call `dossier_models` with `{"address":"pool/models/spock/components/pool/pay"}`. Check which environment chooses the amount and which operation enforces the balance condition. Compare the registered consumers with the source before extending the model. A compiled call identifies a dependency. Inspect a trace to establish that an execution reached it.

## A proof and its consumers

> Find the theorem about payment capacity. Does it cover a new fee that the pool pays before the claimant? Which decision would we have to revisit? Use saved records only.

1. Call `dossier_search` with `{"kind":"theorem","query":"Pool.capacity"}`. Pass the returned address to `dossier_read`.
2. Check `evidence[0].status` before reading the historical receipt. Compare `receipt.proof.type`, the assumptions and the limits. Open `lean/Pool.lean` with `dossier_source` to inspect the permitted calls.
3. Follow `usedBy` or call `dossier_related` on the theorem. Read `investigations/funding` and its support links. A fee reduces the available funds without paying down the claim. The theorem omits that transition.
4. Use `dossier_impact` for changes already reflected in the files. A hypothetical fee can put a question outside the theorem even while every receipt remains current.

For a new proof or an updated comparison, use [Author and Review](../how-to/prove.md) in a workspace with the required tools.

## An implementation rule and its build

Start a connection rooted at `examples/osm`. Call `dossier_read` on `osm/verification/pause/rules/quotesAfterStop`. Inspect the selected build and premises, then use `dossier_source` with the returned specification path. The server never stages inputs, executes Certora or replaces a report.
