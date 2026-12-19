---
skills: observe author review investigate explore
topics: observation deployment checkpoint
---

# Effective starting conditions

Determine which states are consistent with a recorded checkpoint before reasoning about subsequent choices.

## Establish what was seen together

Identify the network, deployment, selected revision, block or comparable clock, and the peers on which the result depends. Keep raw values, units, keys, provenance and missing inputs. Separate measured, derived, assumed, defaulted, unknown and deliberately free fields. An absent key is rarely evidence of a zero balance or a disabled permission.

## Follow each deciding input

Trace the measurement through the conversion, [mapping and effective start](../docs/how-to/observe.md). Read the initializer and test whether changing a deciding field actually changes the represented start. Compare a replay with the measured fields. One compatible state does not prove uniqueness or inclusion in an earlier design search.

If a field is missing, identify the alternative values that could reverse the answer. Collect a measurement when authorized, explore alternatives explicitly or state the unresolved condition. A new representation needs a map and an account of lost distinctions.

## Carry the observation only as far as it applies

Use the existing semantics when possible. Separate the recorded state from a subsequent simulated call, its ordering, other actors’ choices and the party that could bring about an outcome. Name which later events would require a fresh reading.
