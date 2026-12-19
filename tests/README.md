# Implementation tests

Run `npm ci --ignore-scripts` from the repository root, then `npm run verify`. This checks the TypeScript sources and the bundled Explorer, then runs `npm test`. After changing Explorer’s TypeScript, run `npm run build:explorer` to regenerate `explorer/app.js` and its dependency notices. Verification rebuilds it in memory and fails on any difference. The checked-in bundle lets readers open Explorer without installing the build tools. Select a file with `node --test tests/spock.test.ts`. Use the pinned Spock CLI. The induction case skips when Z3 is unavailable. The Explorer server needs local loopback access.

| Boundary | What to exercise |
| --- | --- |
| [Methods and tactics](methods.test.ts) | Filter summaries, read one address, keep project and plugin advice distinct, reject unsafe paths and preserve ordinary evidence through edits. |
| [Spock](spock.test.ts) | A witness, a refuted property, a false premise, an incomplete search and a trace with unobserved steps. Predict the outcome independently. |
| [Native model details](native.test.ts) and [conditions and comparisons](semantics.test.ts) | Preserve the selected Spock declarations across an extension and a freeze. Omit malformed details. Vary a condition or a shared premise and check which assessments or findings reopen. |
| [Coverage goals](coverage-goals.test.ts) | Check owner selection, indexed lookup and partial exports. Vary remaining work independently of saved evidence and exit status. |
| [Read-only MCP](mcp.test.ts) | Find the pool theorem, follow consumers and detect edits during a client session without Lean or writes. |
| [Reusable evidence](evidence.test.ts) | Change a theorem, exact amount, assumption, mapping or implementation outcome. Confirm that only the dependent reasoning and decisions reopen. Test offline discovery and frozen comparisons. |
| [Starting evidence](starts.test.ts) and [model reuse](models.test.ts) | Compare two initializers with identical constants. Check that replay can diverge while a property holds. Change the mapping, evidence, or comparison independently and verify the surviving results. |
| [Workspace](workspace.test.ts), [guidance](guidance.test.ts) and [subject folders](guidance-folders.test.ts) | Change an input, then an unrelated file. Check which evidence, assessments and conclusions survive. Check that a frozen copy can stand alone. |
| [Source references](sources.test.ts), [handoff](pinned-workflow.test.ts) and [evidence layers](layers.test.ts) | Remove an ignored source blob, restore it, change a host deployment and vary a bound value. Check the native outcome, each review and the saved decision independently. |
| [Collections](collections.test.ts) and [lookup](index.test.ts) | Compare grouped and local records. Move a manifest, edit an input, lose the index and repeat the lookup. Verify that reading never writes. |
| [Writing](writing.test.ts) | Check titles and objectives, distinguish provenance edits from new claims and keep the outcome beside a refuted proposition. |
| [Command discovery and preview](commands.test.ts) | Find a command with no workspace. Check argument help, machine output, error streams and which writes a dry run predicts. Compare the draft with the saved record. |
| [CLI](cli.test.ts) | Select a check alongside an unchecked behavior. Verify output, exit status and files left behind for each scope. |
| [Explorer](explorer.test.ts), [reader](explorer-reader.test.ts), [activity](explorer-activity.test.ts), [lookup](explorer-lookup.test.ts) and [traces](explorer-evidence.test.ts) | Serve the same evidence as the CLI, preserve read-only access and render distinctions between outcomes. Match help to the open record and Changes view. |
| [Record views](explorer-views.test.ts) and [path fields](explorer-path.test.ts) | Follow a condition to a check, open the selected pair, resolve direct citations in both directions and follow a field through long paths, missing values and loops. |
| [Accounting](accounting.test.ts), [allocator](allocator.test.ts) and [governance](governance.test.ts) | Check exact arithmetic, control over a payment and completion across systems against small [fixtures](fixtures/). |

Keep the expected behavior explicit. Test a nearby case with a different answer, especially when changing units, permissions, time or dependency selection. Use disposable copies for writes and clean them up on failure. A passing test supports the assertion at its tested scope. A user's ability to recognize that scope needs a separate observation.
