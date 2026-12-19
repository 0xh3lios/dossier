---
skills: author review investigate
topics: certora calls assumptions
---

# A peer call inside a successful path

Use when a transfer, factory, callback or delegated call depends on another contract’s response.

Follow the call with the actual caller identity and call value. Enumerate how the verification environment resolves the destination. A linked contract, an unresolved target, a return summary and a helper that assumes success establish different things. Compare the permitted writes, return data, reentry and refusal behavior.

Challenge a promise that registration succeeds by letting a newly created child call a refusing peer. Separate the guarantee about registration after success from the claim that creation must succeed. Check rollback at the outer transaction boundary.

When a delegated call is summarized, a write observed afterward may have no reliable attribution. Keep the claimed effect conditional on the actual environment. Record the peer and behavior needed for a more faithful replay.
