# How Does One Forge Test Become Evidence for a Claim?

A time lock holds a booked call back for ten seconds. The claim says that a guard can still cancel it once the wait is over. Five small steps lead from the test to the page.

## 1. Print What You Saw

Put the numbers that decide the claim into the test's log.

```solidity
emit log_named_uint("first deadline", lock.getTimestamp(id));
vm.warp(110);
vm.prank(GUARD);
lock.cancel(id);
emit log_named_uint("cleared timestamp", lock.getTimestamp(id));
```

## 2. Give the Test a Command That Always Prints the Same

Forge prints how long it took, and it also succeeds if its filter matches no test. A few lines keep the result alone and insist on the named test. Save them as `dossiers/timelock/evm/run.mjs`.

```js
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const file = "dossiers/timelock/evm/Lifecycle.t.sol";
const report = JSON.parse(execFileSync("forge", ["test", "--offline", "--match-path", file, "-vv", "--json"], { encoding: "utf8" }));
const result = report[file + ":LifecycleTest"].test_results["testLifecycle()"];
assert.equal(result.status, "Success");
console.log(JSON.stringify({ test: "testLifecycle()", observations: result.decoded_logs }, null, 2));
```

## 3. Describe the Evidence

Add an entry to `dossiers/timelock/evidence.json`. List every file that the build reads, so that a later change calls for a new run. Dossier saves what the command prints at `output`.

```json
{
  "kind": "run",
  "id": "lifecycle",
  "title": "A guard cancels a ready call",
  "shows": "The deadline is 110. Cancelling at 110 clears it.",
  "assumptions": ["The test sets the time and gives the guard its right."],
  "limits": ["One call and a wait of ten seconds."],
  "files": ["dossiers/timelock/evm/Lifecycle.t.sol", "dossiers/timelock/evm/run.mjs", "contracts/TimelockController.sol", "foundry.toml"],
  "command": ["node", "dossiers/timelock/evm/run.mjs"],
  "output": "dossiers/timelock/evm/result.json"
}
```

## 4. Cite It in the Claim

`from` leaves out the dossier's name, because a claim cites only evidence of its own dossier. Name the test in `at`. A [review packet](../reference/packet.md) then shows exactly that test.

```json
{
  "id": "late",
  "statement": "A guard can cancel a booked call even after its wait is over.",
  "when": "Nobody has executed the call yet.",
  "evidence": [
    {
      "from": "run/lifecycle",
      "role": "supports",
      "at": "Lifecycle.t.sol · testLifecycle",
      "shows": "The guard cancels at the deadline of 110 and the stored time returns to zero."
    }
  ]
}
```

## 5. Run It, Then Break It

```sh
dossier run timelock/run/lifecycle --save
dossier read timelock/overview/cancel
dossier verify timelock
```

Read the saved numbers against the claim. Then change the deciding line of the contract in a copy, for example so that nobody can cancel a ready call. The test has to fail there. If it still passes it never tested the claim.
