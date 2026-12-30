---
name: observe
description: Establish who holds a right or what a setting contains at a block. Build a Dossier reading, test setup requirements or compare an observed state with a simulated plan.
---

# Which Conditions Hold at This Block?

Read `dossiers/handbook/authority.md` first if the project has it. It names the networks, the nodes and the owner of the names.

Then fix the networks, deployments, contract versions and one block number, hash and time per network. Use `dossier read <address>` to find the right, setting or requirement. Open [Authority](../../methods/authority.md).

1. List expected cases from authority and deployments before looking at answers. Use the project's collector. Keep raw replies, failures and units. Distinguish an explicit no, an exhaustive list and an unread case.
2. Give the reading its own id. Bind each account to the right network and each instance to the right code. Follow delegated rights, waiting times and shared signers.
3. For a plan, start from the observed base on a local copy. Keep the plan, calls, receipts and omissions. Read the result separately. Never send the plan to the chain.
4. Use `dossier ask setup <reading>`. For two readings, run both `ask diff` and `ask setup` with the base first.

Report the block, cases that fail, missing cases and what remains possible. Say which effects are simulated. After execution, check again with a fresh observation.
