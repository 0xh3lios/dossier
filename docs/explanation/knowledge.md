# The unit of documentation

A withdrawal can begin when a vault burns shares and end several transactions later, when the beneficiary collects the underlying assets. In between, an operator may need to fund the withdrawal queue.

Each transaction is atomic. The obligation to pay persists across them.

That obligation explains why Dossier organizes knowledge around **behaviors**. A function list tells us where to call the vault and the queue. A behavior explains what a beneficiary can rely on after each call, including what still has to happen if a later payment fails.

## A behavior has one owner

The queue decides whether a beneficiary can collect a pending withdrawal. Its codebase dossier groups the relevant behaviors under **Withdrawal claims**. One behavior might describe collection, including an early refusal, a successful payment and what happens when someone submits the same request again.

### A behavior contains independently readable propositions

| What a beneficiary could rely on | What a reviewer would inspect |
| --- | --- |
| A funded request can be collected at the unlock epoch. | The comparison at the boundary, the caller and a successful transfer. |
| An early attempt leaves the amount owed unchanged. | The guard and the resulting state after refusal. |
| A successful payment consumes the request once. | A second attempt on the same request or an invariant over consumption. |

All three statements can refer to the same function. A model that ends after one attempt may explain the early refusal perfectly and miss a double payment.

The rule about collecting at the unlock epoch has at least three readings. The contract comparison can admit the boundary, the account can have enough liquidity at a given block, and the payment can complete under a particular sequence of other withdrawals. Their answers can change independently.

Each **proposition** states one claim in language a reader can assess. A check tests a property of a particular model. One check may inform several propositions, and one proposition can draw on several checks, a recorded execution or a proof. The author explains what each result contributes and names any gap. The [withdrawal pool](reading.md) shows how these pieces fit together.

The behavior’s address, for example `queue/withdrawals/claim`, stays stable when a maintainer moves its file. Source citations still resolve from the project root. A source move can therefore require a new review even when every link to the behavior still works.

A later contributor can add an operational case without replacing the original design result. A proposed change to the order of payment belongs in an investigation.

A **condition** gives a name to a distinction shared across behaviors. An eligible claim can remain unpaid. A funded queue can hold no eligible claim. Labeling both conditions helps the reader look for the case where they coincide. The author still has to encode the conjunction wherever the property depends on it.

## Interactions have their own state

A **codebase dossier** describes an implementation at a stated revision. It may cover several contracts, and one implementation can have many deployments. A **system dossier** owns a rule whose truth depends on the interaction.

For the withdrawal system, consider the interval between burning shares and paying assets. An adequate model needs a representation of the outstanding claim across that interval. It also needs to distinguish accepted requests from completed transfers. If a single transition burns and pays, every state with a pending obligation disappears by construction.

The same issue appears in cross-chain execution. A successful dispatch on the source chain can coexist with an outstanding delivery on the destination. The [governance example](../../tests/fixtures/governance/README.md) allows the observation window to close between the two. That choice determines which conclusions the model supports.

A `system` manifest records ownership and participants. The author supplies the shared transition relation in Spock. Linking separate checks helps readers find evidence. A [joint model](systems.md) gives those actions an order and lets the checker evaluate the outstanding obligation between them.

## A decision can outlive a particular answer

**Withdrawal eligibility** is standing knowledge. **Liquidity transfer delayed by one epoch** is an investigation. It fixes a starting state, states the alternatives and asks which claimants would remain unpaid. A new balance can change the finding while leaving the queue rule intact.

An investigation can rely on existing checks or add properties of its own. A temporary trial lets an agent discard weak hypotheses without changing the shared inventory. A saved comparison preserves the basis of a decision. If a trial reveals a durable rule, the author can document it in the owning dossier and retain the original investigation with its conditions.

### The handoff from an investigation

Suppose an investigation comparing two funding schedules finds that a failed outbound transfer leaves a claim payable. That rule matters to every future schedule. It belongs in the queue dossier with its source, the precise proposition and evidence that covers the failure path. The comparison still owns the chosen funding amounts, starting block and conclusion about the two alternatives.

This division matters during maintenance. A change to the transfer logic can affect every decision that references the standing rule. A corrected funding amount may concern only one investigation. Copying the same check into every investigation would give the next agent several versions of a rule and no obvious place to correct it.

## Shared language and local evidence

A convention such as “claim amounts use underlying asset units after rounding down” can affect several dossiers. A **guidance entry** gives that convention an owner, sources, exceptions and a trigger for review. Declaring a dependency makes the affected records discoverable after a revision.

The current rounding code belongs with the implementation. The amount calculated for one request belongs with the observation. The executable rounding rule belongs in the model. Keeping one copy of each prevents an edit to prose from silently changing what a checker establishes.

## One catalog across a repository

A developer often starts from a source file. A reviewer may start from a decision, and an agent may start from a symptom such as an unpaid claim. Those paths should meet at the same record. Dossier separates the stable address a reader cites from the manifest location the maintainer edits.

This layout places local and system records at different levels of the same project.

```text
dossiers/
  workspace.json
  navigation.json
  sources.json
  guidance/foundations/asset-units/entry.json
  systems/redemption/dossier.json
  investigations/funding-delay/investigation.json
  .scratch/index.sqlite
modules/queue/
  src/
  observations/
  dossiers/queue/
    dossier.json
    spock/claim.spock
    results/
    assessments/
```

A workspace configured with `modules/*/dossiers` discovers both collections. An agent using Explore can follow the same addresses you see in Explorer, even when the files are several directories apart. The [optional index](../how-to/workspace.md#save-an-optional-index) accelerates lookup and can be discarded. The evidence lives in the project files. Git history or a [frozen comparison](../how-to/investigate.md#freeze-a-comparison) preserves earlier answers when those files change.

The catalog can follow declared relationships across collections. An agent still has to find dependencies that nobody declared. For example, a client that caches an oracle quote can matter to a system decision even when no existing behavior cites its code. Reviewing the [coverage of the inventory](coverage.md) is how that client enters the maintained record.
