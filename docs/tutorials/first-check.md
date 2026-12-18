# The first eligible withdrawal epoch

A queue promises that a withdrawal opens at epoch 3. A developer changes `>=` to `>` in the implementation. At epoch 3 the queue now refuses the request, even though the saved model result still says `holds`.

You’ll build the original check, change the code and see why a correct answer about a model can become the wrong advice for a beneficiary. The queue decides eligibility only. The [withdrawal pool](read-a-dossier.md) addresses the separate question of funding.

Work in a coding session with the Dossier checkout and [Spock 0.18.0](../how-to/workspace.md#prepare-the-cli). Send the prompts in order or run the expandable blocks in one shell from the plugin directory. Keep the work in the temporary project.

## 1. Exercise the boundary

> Use Dossier’s first-check tutorial. Work in a fresh temporary project and tell me its path. Implement `canClaim(epoch)` in JavaScript with `epoch >= 3`. Call it at epochs 2, 3 and 4. Show me the results before modeling anything.

<details>
<summary>Temporary project and direct JavaScript calls</summary>

```sh
bin/dossier doctor
workspace=$(mktemp -d "${TMPDIR:-/tmp}/dossier-epoch.XXXXXXXX")
mkdir "$workspace/src"
cat > "$workspace/src/queue.mjs" <<'JS'
export function canClaim(epoch) {
  return epoch >= 3
}
JS

cat > "$workspace/exercise.mjs" <<'JS'
import { canClaim } from "./src/queue.mjs"
for (const epoch of [2, 3, 4]) console.log(epoch, canClaim(epoch))
JS
node "$workspace/exercise.mjs"
```

</details>

The three calls should return `2 false`, `3 true` and `4 true`. Keep these results for comparison with the model.

Before you go on, predict what a test suite covering only epochs 2 and 4 would tell you after the edit. Both implementations reject the early attempt and accept the late one. Selecting a representative from each side of the boundary would miss the change at equality.

## 2. Model one claim attempt

A refusal is a decision we need to inspect. If we allowed only eligible attempts, the model could never tell us about a claimant who tried too early. Record both the attempt and the answer.

> Use Author to create the queue dossier and its `unlock` model. Start with one pending withdrawal and an authorized claimant. Allow one attempt at each possible starting epoch, including a refusal. Show me how Spock can reach a completed refusal and how you express the promise independently of the guard.

<details>
<summary>Workspace, dossier and Spock model</summary>

```sh
bin/dossier init --root "$workspace"
bin/dossier new codebase queue --title "Withdrawal queue" --root "$workspace"
folder="$workspace/dossiers/queue"
mkdir -p "$folder/spock"

cat > "$folder/spock/claim.spock" <<'SPOCK'
struct Claim {
    epoch: Int,
    attempted: Bool,
    allowed: Bool,
}

impl Claim {
    action pending() -> Claim {
        let epoch = one_of({2, 3, 4});
        Claim { epoch, attempted: false, allowed: false }
    }

    action decide(self) -> Claim {
        require !self.attempted;
        Self {
            ..self,
            attempted: true,
            allowed: self.epoch >= 3,
        }
    }

    fn done(self) -> Bool {
        self.attempted
    }

    fn on_time(self) -> Bool {
        self.attempted ==> (self.allowed == (self.epoch == 3 || self.epoch == 4))
    }
}

model unlock {
    init = Claim::pending;
    next = Claim::decide;
    terminal = Claim::done;
    invariants = [Claim::on_time];
}
SPOCK
```

</details>

Look for three starting states in `pending` and three completed decisions in `decide`. If the model used `require self.epoch >= 3`, it would exclude the completed refusal at epoch 2. Recording `allowed` keeps that decision visible.

An **invariant** is a statement we require in every state the model reaches. Here `on_time` spells out the accepted epochs, 3 and 4. The implication `==>` tests the answer once `attempted` is true. The model ends after one attempt. It leaves clock advancement, liquidity and the transfer itself outside the check.

> Show the six states as pairs. Which field distinguishes a pending claim at epoch 2 from one that has already been refused?

Reconstruct the table from the action definitions. Spock’s eventual state count will give you a cross-check.

| Epoch | Initially `(attempted, allowed)` | After the attempt | `on_time` requires |
| ---: | --- | --- | --- |
| 2 | `(false, false)` | `(true, false)` | Refusal |
| 3 | `(false, false)` | `(true, true)` | Acceptance |
| 4 | `(false, false)` | `(true, true)` | Acceptance |

The flag `attempted` records a decision even when the answer is false. Without it, the first row could look unchanged. If an agent reports six states, ask whether anyone tried to claim twice. Each pair is a separate execution starting at one epoch.

## 3. Connect the behavior, proposition and model

The behavior describes the queue’s current guard. The proposition preserves the promise made to the beneficiary. Keeping them separate lets you revise the implementation and ask whether the promise still holds.

> Document withdrawal eligibility, give the promise its own proposition and name the reusable decision in the model. Cite the implementation and the three direct calls. Run `queue/withdrawals/claim/unlock`. Show me the proposition, the number of distinct states and the implementation review status. Leave the review open for now.

<details>
<summary>Behavior record and first check</summary>

```sh
cat > "$folder/dossier.json" <<'JSON'
{
  "kind": "codebase",
  "title": "Withdrawal queue",
  "revision": "inclusive",
  "summary": "The queue decides when a pending withdrawal can be claimed.",
  "modules": [{
    "id": "withdrawals",
    "title": "Withdrawals",
    "behaviors": [{
      "id": "claim",
      "title": "Claims open at epoch 3",
      "description": "The queue accepts a claim at epoch 3 or later.",
      "sources": ["src/queue.mjs"],
      "propositions": [{
        "id": "eligibility",
        "statement": "A pending claim is refused at epoch 2 and accepted at epochs 3 and 4.",
        "when": "The claimant has permission and makes one attempt.",
        "uses": [{
          "check": "unlock",
          "role": "supports",
          "location": "Claim::on_time",
          "basis": "The invariant compares the decision at each selected epoch with the promised answer."
        }]
      }],
      "checks": [{
        "id": "unlock",
        "title": "The queue refuses epoch 2 and accepts epochs 3 and 4",
        "scope": "design",
        "spec": "dossiers/queue/spock/claim.spock",
        "model": "unlock",
        "implementationEvidence": ["exercise.mjs"],
        "boundary": "One attempt per starting epoch with all other conditions satisfied."
      }]
    }]
  }]
}
JSON
cat > "$folder/spock/models.json" <<'JSON'
{
  "version": 1,
  "components": [{
    "id": "claim",
    "title": "Pending withdrawal",
    "source": "dossiers/queue/spock/claim.spock",
    "type": "Claim",
    "purpose": "Keep the epoch and distinguish a refusal from a claim nobody attempted.",
    "operations": [{
      "name": "decide",
      "title": "Decide eligibility",
      "effect": "Record an attempt and the answer at the current epoch.",
      "refusal": "An early attempt ends with allowed set to false."
    }]
  }],
  "environments": [{
    "id": "boundary",
    "title": "A single decision near the opening epoch",
    "spec": "dossiers/queue/spock/claim.spock",
    "kind": "sequence",
    "next": "Claim::decide",
    "start": "One pending claim at epoch 2, 3 or 4.",
    "steps": [{"title": "Attempt the claim", "via": "claim/decide"}],
    "retains": "The epoch stays fixed through the decision.",
    "limits": "No transfer, retry or passage of time.",
    "checks": {"withdrawals/claim/unlock": {"title": "Eligibility on either side of epoch 3"}}
  }]
}
JSON
address=queue/withdrawals/claim/unlock
claim=queue/withdrawals/claim/propositions/eligibility
bin/dossier models queue --capture --root "$workspace"
bin/dossier models queue --structure --root "$workspace" --text
bin/dossier check "$address" --root "$workspace" || test "$?" -eq 2
bin/dossier catalog "$address" --root "$workspace"
```

</details>

Expect **`holds`**, **six distinct states** and **`unassessed`**. Spock checked every state in this model. The link to JavaScript still needs review. Exit code 2 can mean pending review or an error. Ask for the actual result if the agent reports only the exit code.

The **proposition** belongs to the behavior. Its address ends in `propositions/eligibility`. The **check** ends in `unlock`. It selects a model that can support or challenge the same sentence after a change. The operation `Claim::decide` sits in a [component](../reference/models.md). The environment chooses three epochs and a single attempt. A later study could reuse the decision under a different schedule.

> Show me the files behind that address. Which file would I edit to change the promise, and which would I inspect to see the last outcome?

Under `dossiers/queue/`, find the behavior and source citation in `dossier.json`. Find the executable promise in `spock/claim.spock` under `Claim::on_time`. Open `results/withdrawals/claim/unlock.json` and check `result.report.distinct`. A new phrase in the title cannot change the predicate Spock evaluated.

## 4. Record the implementation review

> Compare `canClaim` with `decide` and the three direct calls with `on_time`. If they agree, record the basis and limits of the implementation assessment. Verify the saved answer.

<details>
<summary>Implementation assessment and verification</summary>

```sh
bin/dossier assess "$address" --root "$workspace" --layer implementation \
  --basis "Both guards use >= 3. Direct calls at epochs 2, 3 and 4 returned false, true and true. This covers eligibility only."
bin/dossier verify "$claim" --root "$workspace"
```

</details>

Both guards use `>= 3`. The direct calls agree with the table in the invariant. Expect **`holds` and `linked`** with exit code 0. `verify` reads the saved result and review. You can trace the link back to the separate JavaScript exercise.

Inspect `assessments/withdrawals/claim/unlock.json` alongside the result. The implementation assessment should explain which branches you compared and record the three calls. Save the model result’s `digest` and `checkedAt` in the chat. You will use them to tell whether the next step actually ran Spock.

## 5. Change only the implementation

> In that temporary project change only the JavaScript guard to `epoch > 3`. Repeat the three calls. Use Review to tell me which part of the saved answer still stands. Leave the model, result and assessment untouched.

<details>
<summary>Implementation edit and impact report</summary>

```sh
cat > "$workspace/src/queue.mjs" <<'JS'
export function canClaim(epoch) {
  return epoch > 3
}
JS
node "$workspace/exercise.mjs"
bin/dossier impact "$address" --root "$workspace"
```

</details>

Only epoch 3 flips to `false`. The model still reads `current` and `holds`. The implementation now reads `review`, with `source:src/queue.mjs` among the changes. **Withhold the old claim about epoch 3.** Rerunning the unchanged model would give the same answer.

> Read the saved result again. Compare its digest and timestamp with the ones we recorded. If neither changed, explain why Review raised a concern.

Both values should match. Spock still has the inclusive guard, so its answer remains current for that model. The implementation assessment cites the changed JavaScript file. It now needs review because the code disagrees with the middle row of your table.

## 6. Reproduce the refusal in Spock

> Update the action and behavior description to match the strict guard. Keep the original proposition, invariant and check title. Show me the impact before rerunning the check, then run it and explain the decisive trace.

<details>
<summary>Model revision and impact before the rerun</summary>

```sh
sed 's/self.epoch >= 3/self.epoch > 3/' "$folder/spock/claim.spock" > "$folder/strict.tmp"
mv "$folder/strict.tmp" "$folder/spock/claim.spock"
sed -e 's/"inclusive"/"strict"/' \
    -e 's/Claims open at epoch 3/Claims open at epoch 4/' \
    -e 's/at epoch 3 or later/after epoch 3/' \
    "$folder/dossier.json" > "$folder/revision.tmp"
mv "$folder/revision.tmp" "$folder/dossier.json"
bin/dossier impact "$address" --root "$workspace"
```

</details>

The saved result becomes **`stale`** because the executable model changed. Running the check replaces that result.

<details>
<summary>Rerun and inspect the trace</summary>

```sh
bin/dossier models queue --capture --root "$workspace"
bin/dossier check "$address" --root "$workspace" || test "$?" -eq 2
node -p 'require(process.argv[1]).result.report.trace.map(step => step.state)' \
  "$folder/results/withdrawals/claim/unlock.json"
```

</details>

Expect **`violated`** and a two-state trace. The epoch stays at 3. `attempted` changes from `false` to `true` while `allowed` remains `false`. Compare this refusal with the middle row of the revised JavaScript exercise.

> If the direct calls reproduce the counterexample, renew the implementation assessment and verify the check. What can we now tell the claimant?

<details>
<summary>Revised assessment and final verification</summary>

```sh
bin/dossier assess "$address" --root "$workspace" --layer implementation \
  --basis "Both guards use > 3. Direct calls returned false, false and true. The refusal at epoch 3 reproduces the counterexample."
bin/dossier verify "$claim" --root "$workspace" --text || test "$?" -eq 1
```

</details>

The result is now **`violated` and `linked`**. The model refutes the promise about epoch 3, and the reviewer has confirmed the code gives the same refusal. Verification exits 1. The proposition appears as **challenged**. The first eligible epoch is now 4, with funding still outside the scope of this check.

## 7. Hand off the changed rule

> Give the next reviewer a short account of the change. Include the check address, a reproducing input, the old promise and the answer the code gives today. State what still needs a product decision.

A useful handoff lets someone decide whether to change the code or the promise.

| Point in the review | Last model result | Implementation assessment | Claimant at epoch 3 |
| --- | --- | --- | --- |
| Inclusive guard reviewed | `holds`, current | Linked | Eligible |
| JavaScript alone changed | `holds`, current | Needs review | Refused in the direct exercise |
| Model edited before rerun | `holds`, stale | Needs review | Refused in the direct exercise |
| Strict guard reviewed | `violated`, current | Linked | Refused in both the exercise and model |

The team still has to decide whether the stricter rule was intentional. If the original promise must stand, the direct exercise gives the team a precise input for confirming a repair. If the change was intentional, preserve the reason for revising the promise before changing the invariant. Updating the guard and the invariant together at the start would have hidden the discrepancy.

Ask the agent to remove the temporary project when you finish inspecting it. Continue with [a trial investigation](investigation.md), [review a decision at a recorded block](operational-review.md) or use the [review guide](../how-to/review.md) in your own repository.
