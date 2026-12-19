---
skills: author review
topics: certora storage hooks
---

# What a verification counter actually measures

Use when a conclusion relies on a storage hook, ghost variable, event counter or harness.

Trace one observed change from the implementation instruction into the instrumentation. Contrast an implementation call with a direct rule-level read or write. Check whether each goes through the same accessor, hook or summary. Compare initialization, rollback and which storage context owns the value.

Vary one unrelated call. If a summary may change the counter independently, the final number cannot count the operation of interest. Count the concrete events or calls in an independent execution before interpreting the auxiliary state. A proof about the instrumented variable may still be correct within its own premises.
