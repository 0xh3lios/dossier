---
skills: author review investigate
topics: certora premises refusal
---

# A rule that passes for the wrong reason

Use when a successful assertion might exclude the very state or refusal a reader cares about.

Write one discriminating starting state. Follow it through every requirement, filter, caller restriction, setup call and prerequisite. An extra condition requiring a valid quote can exclude a reader asking about an empty slot. Rerunning that rule cannot settle the excluded case.

Inspect rule sanity and reachability. When authorized, use a disposable project to make the unchanged path reach an intentionally false assertion. Check the resulting witness against the chosen case. Finding any witness proves only that some path arrived. Failure to produce one can also reflect resource limits.

Check whether reverts are discarded. To establish success, include attempted calls and examine their outcomes. Keep experimental results away from the standing project.
