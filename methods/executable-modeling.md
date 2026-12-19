---
skills: author review investigate
topics: spock design composition reuse
---

# Operations that a second author can reuse

Build a shared representation when a new question will combine earlier operations, change their order or vary the environment.

## Keep transition rules independent of the search

Name the owner of each state component. Keep callers, units, aliases and return values explicit. Model inputs as parameters where feasible. Preserve guards, writes, unaffected fields, refusal and rollback. Put a sample amount, a limited set of participants or a chosen schedule in the environment. A choice to pay as much as possible in one run should leave the payment operation callable for any represented amount.

Start with two calls that must agree on a balance or identity. Extend the existing [Spock definitions](../docs/how-to/compose.md) through native modules, imports, actions and model variants. A function visible to the compiler can still be unreachable under the selected environment. Inspect the initializer, action selection, quantifiers, horizon, stopping conditions and assumptions before interpreting a result.

## Test the handoff

Give the next question a new initializer, property or schedule. If it requires reimplementing a guard or reconciling two ledgers, locate the missing distinction at the owner. Check a path where the calls succeed and a path where the second refuses. Compare the decisive case with an independent implementation run.

A small independent representation can be useful for an isolated challenge. Identify what it preserves and which change would require reconciliation. Keep a hypothetical premise in the investigation.
