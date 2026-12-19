---
skills: author review investigate explore
topics: certora coverage induction
---

# The methods an invariant covers

Use when a method was added, an invariant is inconclusive or a rule selects only part of an interface.

Compare three lists separately. Start with state-changing methods on the selected implementation, including inherited entry points and any fallback or receive path. Read filters and exclusions to derive the intended set. Finally compare that selection with each native method group, including failures and duplicates.

For an invariant check the constructor separately. For a parameterized rule, distinguish the selected call from a nested call it can make. A report can agree exactly with a filtered selection that omits a consequential entry point.

Resolve an unexpected name against the build before amending the list. For instance, a payable receiver may be reported as `<receiveOrFallback>()`. Do not silently remove, rename or accept it to restore a green status.
