---
skills: author review investigate observe
topics: spock arithmetic abstraction rounding
---

# An exact finite table for a bounded model

Use when host arithmetic is exact but the model cannot represent every intermediate value directly.

Key the transition table by every deciding input, including prior state, elapsed time and the selected action. Enumerate reachable intermediate keys and explicit refusals. Reject a missing or duplicate combination instead of supplying a default. Vary the order so a second step consults the first step’s output.

Compare every selected row with an independent implementation calculation or execution. Perturb one raw unit in a disposable row and require the comparison to catch it. A table can cover a finite domain exactly while leaving the general calculation open.
