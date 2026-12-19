---
skills: author review investigate observe
topics: arithmetic lean rounding proof
---

# From a raw quantity to a theorem

Choose between an exact calculation for particular inputs and a general mathematical statement that survives changes to those inputs.

## Fix the arithmetic first

Preserve the raw integers, units, input inventory and operation order. Check signs, intermediate products, casts, rounding and refusal on out-of-range inputs. Mathematical subtraction, truncated subtraction and a reverting machine operation can give three different accounts. Prove a range condition or keep the distinction visible.

Reproduce a concrete amount using an independent calculation or execution. For a general bound, name the mathematical definitions and every precondition. If the result concerns a sequence, establish the initial invariant, preservation and what the allowed steps exclude. Use a [named Lean declaration](../docs/how-to/prove.md) when that argument merits a checked proof. Inspect its type and axiom basis.

## Establish the connection

Explain the map from the measured or executed quantities to the theorem inputs. Check each premise after an intervention. A proof for fixed balances can lose its application after a debit even though the theorem remains valid. A proof about a Lean definition leaves the relationship to the implementation and to the Spock program as separate obligations. State whether a relationship rests on a reviewed mapping, differential examples, a generated table or a proof.
