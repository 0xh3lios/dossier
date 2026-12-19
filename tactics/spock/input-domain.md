---
skills: author review investigate
topics: spock coverage ordering bounds
---

# A sampled mode that never executes

Use when a passing search selects a range of modes, callers or starting values.

List the values that change the decision. Check each endpoint in the actual native domain. In Spock 0.18 explicit execution, `one_of(0..3)` admits 0, 1 and 2. A fourth mode at 3 stays outside that search. Use an explicit finite selection for distinct modes and require a discriminating witness for each important branch.

Read the [starting-state quantifier](../../docs/reference/spock.md#reachability-across-starting-states) before interpreting a failed possibility. If the mode remains constant, reaching mode 1 from one start does not make it reachable from the others. Inspect which initial state, actions and horizon produced the answer. A prefix identifying an obstructed start is not a trace of all explored transitions.
