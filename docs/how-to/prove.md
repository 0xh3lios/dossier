# Prove a rule and review where it applies

A pool owes two units and has only one to release. Splitting the payment cannot close that gap. To show why the same argument holds for other balances and any number of installments, prove what each call preserves in [Lean](../explanation/lean.md). Then check where the implementation and the model respect those premises.

[Documentation](../README.md) · [Evidence records](../reference/evidence.md) · [Review a change](review.md)

Use [Author](../../skills/author/SKILL.md) when a conclusion depends on a mathematical rule that should survive changes to the search bounds. Keep using Spock to explore actions, schedules and outcomes. A dossier can use Spock alone.

> Check the pool’s payment capacity for arbitrary sequences of releases and payments. Make the contribution assumption explicit. Show which part follows from Lean, where we used a review of the implementation and whether the argument survives a competing debit.

The [pool search](../tutorials/read-a-dossier.md#3-check-whether-a-different-order-could-pay-in-full) already covers all reachable balances for its fixed inputs. A deeper search from the same start would still leave the general argument open.

## Find the existing result

Ask [Explore](../../skills/explore/SKILL.md) to read the evidence and its consumers before writing anything. The following commands run from the plugin root. Reading saved work needs no Lean installation.

```sh
bin/dossier --root examples/pool search capacity --kind theorem
bin/dossier --root examples/pool evidence evidence/pool/capacity --json
bin/dossier --root examples/pool related evidence/pool/capacity
bin/dossier --root examples/pool impact pool/claims/payment/short
```

Read the proposition in `receipt.proof.type` together with the [definitions it uses](../../examples/pool/lean/Pool.lean). Check the record’s status, assumptions, limits and the basis at each use. A saved proof may describe an earlier revision. Look at `changed` before relying on it.

For the pool, Lean tracks cumulative payments and contributions. At the end of any finite list of its calls, total payments plus remaining payment capacity equal the smaller of the initial claim and all resources supplied. Remaining capacity counts locked funds that the rules permit releasing.

If the resources still fall short, some debt remains. With one unit against two due and no contribution, full payment is impossible. With one additional unit, the shortfall disappears. Someone must still make the calls. Use the [funding investigation](../../examples/pool/dossiers/investigations/funding/investigation.json) to find an actual modeled order of calls.

## State the mathematical obligation

For a new theorem, state the claim in ordinary language first. Name the quantities, units, guards and permitted steps. In the example, paying one unit reduces both debt and resources by one. Show that the gap stays the same for every successful payment amount. Use the smallest definition that preserves what the conclusion depends on.

1. Choose the arithmetic deliberately. With natural numbers, guard a subtraction before treating the result as an exact difference. For a signed margin, retain its sign. Model the implementation’s casts, ranges and rounding or name the conditions under which those details can be omitted.
2. Define what each action changes. In the pool, release preserves total resources and payment reduces free funds and debt equally. A failed call leaves the balances unchanged.
3. Prove the relevant relationship for each step. Extend it to the histories in scope. `Pool.capacity` uses induction over finite call lists. Infinite progress, scheduling and authority would require additional premises.
4. Record the [theorem fields](../reference/evidence.md#lean-theorems) in the owning dossier’s `facts`. Cite the exact defining module and declaration. List every local file needed to build it. A theorem can stand alone until a behavior or investigation needs it.

## Register a theorem

For a new project, start with a small host-owned Lake library. The pool uses [a toolchain pin](../../examples/pool/lean/lean-toolchain), [a TOML library definition](../../examples/pool/lean/lakefile.toml) and [one source module](../../examples/pool/lean/Pool.lean). Keep the generated `.lake/` directory out of version control. If the host uses external packages, the current inspector cannot reproduce that project. Leave that obligation open or isolate a self-contained lemma with its real dependencies.

Ask Author to add one entry to `facts` in the owning `dossier.json`. Here is the shape for the pool. The [bundled manifest](../../examples/pool/dossiers/pool/dossier.json) already has a fuller statement of this theorem. Leave that entry in place. Editing its wording changes a reviewed input.

```json
{
  "id": "capacity",
  "kind": "theorem",
  "title": "Payment and remaining capacity account for every unit",
  "statement": "If total resources supplied fall short of the claim, every finite sequence leaves debt outstanding.",
  "assumptions": ["The ledger admits releases, payments, contributions and inaction."],
  "limits": ["A fee consumes resources outside these rules. No caller is required to act."],
  "project": "lean",
  "module": "Pool",
  "declaration": "Pool.capacity",
  "files": ["lean/lean-toolchain", "lean/lakefile.toml", "lean/lake-manifest.json", "lean/Pool.lean"]
}
```

The directory containing the manifest supplies the owner ID. For owner `pool`, the new address is `evidence/pool/capacity`. The record starts open. A proof can stand alone. When a check or decision relies on it, [record the relationship](../reference/evidence.md#support-links) on that consumer.

## Check the declaration

Use the project’s pinned Lean toolchain and its Lake executable. The pool pins [Lean 4.24.0](../../examples/pool/lean/lean-toolchain). Put the matching binaries on PATH or select the installed toolchain with Elan. Inspect the project first. A proof build can execute project code. The temporary build directory protects against stale build products and provides no security isolation.

For the example, make a disposable workspace. All remaining commands use this copy. `prove` replaces a receipt even when a build fails.

```sh
workspace=$(mktemp -d)
cp -R examples/pool/. "$workspace/"
(cd "$workspace/lean" && lean --version && lake --version)
bin/dossier --root "$workspace" prove evidence/pool/capacity --json
```

Expect `proved` and a receipt for `Pool.capacity` in module `Pool`. Compare the returned type with the intended quantifiers and inspect its axiom list. A project can compile while a theorem with a similar name proves a weaker statement. Dossier checks the named declaration. You decide whether the declaration says what the reader needs.

If the toolchain is missing, preserve the existing receipt and report that you could only inspect it. For a failed attempt, read the receipt’s `basis`, check the [supported project layout](../reference/evidence.md#lean-theorems) and reproduce the failure on the declared files. Rerun after correcting the dependency or proof. Leave the application open while the evidence is unresolved.

## Reproduce the calculation and calls

The proof takes the starting quantities as parameters. It cannot tell you what their values were. In the [illustrative input](../../examples/pool/observation.json), two integers above the safe JavaScript integer range differ by one unit. [The calculator](../../examples/pool/calculate.mjs) subtracts the reservation using exact integers before binding the difference. [The exercise](../../examples/pool/exercise.mjs) calls the JavaScript implementation separately.

```sh
node "$workspace/calculate.mjs" | cmp - "$workspace/balance.json"
node "$workspace/exercise.mjs" | cmp - "$workspace/exercise.json"
node "$workspace/exercise.mjs" --start | cmp - "$workspace/start.jsonl"
```

A successful comparison prints nothing. Inspect the returned values too. Without a contribution the request for two fails, the request for one succeeds and another payment fails. The other path accepts a contribution of one and pays two.

Only after reviewing those results, record the judgments in the copy.

```sh
bin/dossier --root "$workspace" attest evidence/pool/balance \
  --basis "Exact subtraction left one locked unit. The input is illustrative."
bin/dossier --root "$workspace" attest evidence/pool/exercise \
  --basis "The seven local calls reproduced both paths and preserved balances on refusal."
```

`attest` records the reviewed result. You or the agent run the host method. If a replay fails, preserve the failure and use `--failed` with an explanation. Replacing the basis can reopen a review even when the amounts agree.

## Review the application

Ask [Review](../../skills/review/SKILL.md) to compare the [Spock actions](../../examples/pool/dossiers/pool/spock/pool.spock), Lean steps and [implementation](../../examples/pool/pool.mjs). Identify the common quantities and the distinctions discarded by each representation.

- Track `locked`, `free` and `due` directly. Count successful payments and contributions along each path. The Spock flag `received` restricts contributions to one in the assisted search.
- A refused implementation call preserves all three balances. The model can represent this effect by leaving the balances unchanged. It cannot establish the return value from that observation alone.
- A competing debit would take funds without reducing this debt. It is absent from the theorem’s steps. Keep the previous result for its original setting and withhold the wider conclusion until that debit is addressed.

Explain the connection in each [support link](../reference/evidence.md#support-links). After independently reviewing a current conclusive check, renew its reasoning layer only.

```sh
bin/dossier --root "$workspace" assess pool/claims/payment/short --layer reasoning \
  --basis "With no contributions, the one available unit falls short of two due. The selected transfers preserve the Lean balances. Refusals preserve balances in the tested calls. A competing debit is outside this argument."
bin/dossier --root "$workspace" verify pool/claims/payment/short --text
```

A fully reviewed `short` check exits 1. Its proposition says full payment is possible, and the model refutes it. Exit 2 indicates unresolved evidence or review. Follow `impact` to other consumers, including the funded alternative. Review those applications and the retained finding separately. When finished, discard the temporary workspace.
