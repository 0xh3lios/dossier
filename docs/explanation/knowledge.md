# The unit of documentation

[Documentation](../README.md) · [Record formats](../reference/records.md)

A withdrawal can span three transactions. A vault burns shares and creates a claim. An operator funds a queue. The beneficiary collects assets. Each transaction is atomic. The obligation to pay survives the first two.

That obligation explains why Dossier organizes a protocol around **behaviors**. A list of functions exposes three entry points. A behavior can express what a caller can rely on after each one, including the states in which a later step refuses to execute.

## A behavior has one owner

Consider a queue that checks the current epoch, the beneficiary and the available balance. Its codebase dossier might group three rules under **Withdrawal claims**.

- A beneficiary can collect at the unlock epoch if the queue holds enough assets.
- An early attempt leaves the claim outstanding.
- A successful payment consumes the claim once.

Each rule can cite the same function. They need different evidence. The first depends on the boundary comparison. The second depends on the state after refusal. The third requires at least two attempts or an invariant over claim consumption. A one-call model can miss a double payment completely.

A behavior’s address identifies it independently of its filesystem location. A project may move `queue/withdrawals/claim` next to the queue code while retaining an investigation’s reference to its check. Its source citations still resolve from the project root. A source move can therefore require a new assessment even when the behavior’s address stays fixed.

### One behavior can need several checks

The rule about collecting at the unlock epoch has at least three readings. The contract comparison can admit the boundary, the account can have enough liquidity at a given block, and the payment can complete under a particular sequence of other withdrawals. Their answers can change independently.

The behavior gives the reader a stable place to find the rule. Each check states a narrower proposition and points to the model that can settle it. A later contributor can add an operational case without replacing the original design result. If the reader needs to know how a proposed change to priority affects other claimants, the decision has its own investigation.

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

Suppose an investigation comparing two funding schedules finds that a failed outbound transfer leaves a claim payable. That rule matters to every future schedule. It belongs in the queue dossier with its source and check. The comparison still owns the chosen funding amounts, starting block and conclusion about the two alternatives.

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
    spec/claim.spock
    results/
    assessments/
```

A workspace configured with `modules/*/dossiers` discovers both collections. An agent using Explore can follow the same addresses you see in Explorer, even when the files are several directories apart. The [optional index](../how-to/workspace.md#save-an-optional-index) accelerates lookup and can be discarded. The evidence lives in the project files. Git history or a [frozen comparison](../how-to/investigate.md#freeze-a-comparison) preserves earlier answers when those files change.

The catalog can follow declared relationships across collections. An agent still has to find dependencies that nobody declared. For example, a client that caches an oracle quote can matter to a system decision even when no existing behavior cites its code. Reviewing the [coverage of the inventory](coverage.md) is how that client enters the maintained record.
