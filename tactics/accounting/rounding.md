---
skills: author review observe investigate
topics: accounting rounding arithmetic ordering
---

# Rounding across repeated operations

Use when multiplying rates, dividing fees or converting shares more than once can affect the outcome.

Keep the total inputs and elapsed time fixed. Compare one conversion with a split schedule. Recompute every intermediate amount in actual execution order, including distinct rounding modes and checked failure. Try values on both sides of a one-unit boundary in the raw scale.

Track who receives the remainder and which quantities remain equal. The total minted can be identical while a participant receives a different amount. A ledger can reconcile even though a target is missed.

An example separates two schedules. To generalize, identify which operands stay fixed and justify the bound for the actual rounding stages. Reopen the calculation if a competing debit or a rate change breaks those premises.
