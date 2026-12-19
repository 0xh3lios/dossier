---
skills: author review investigate explore
topics: implementation certora verification
---

# Verification of a selected build

Compare the promise a reader relies on with the calls, assumptions and assertions in the selected verification project.

## Choose the obligation

Identify the implementation, revision, initialization, state, callers and peer contracts. A state relationship needs a base and preservation across the relevant operations. An effect needs a postcondition. A claim that a call succeeds needs evidence about reverts. To compare two executions, identify which inputs and initial state they share. Select the narrowest obligation that answers the proposition.

Read upstream material to identify the question, including inherited selections, filters and helpers. Derive the specification independently against the selected implementation. Record material differences in assumptions, methods, revisions and scope. A shared declaration name does not establish equivalence.

## Trace a call through the verification environment

Follow at least one admitted start and the attempted call into the assertion. Check signatures, call value, caller, aliases, external responses, summaries, hooks, loop treatment and rollback where relevant. Identify which conditions the environment supplies and which the implementation enforces. Inspect whether the premise and the path to the assertion are reachable.

## Interpret the native report

Match the [local project](../docs/how-to/verification.md) and build, then inspect the rule, prerequisites and [native outcomes](../docs/reference/certora.md). For induction compare construction and every selected preservation method. Explain a failed assertion in terms of a concrete precondition or a modeled response. An incomplete exploration leaves the obligation open. A successful run can still omit a decisive case.

Write the result against its exact use. A controlled execution can help interpret a counterexample. A separate model can explore its consequences. Neither changes the Prover’s report.
