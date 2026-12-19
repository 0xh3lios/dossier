---
skills: author investigate review
topics: spock lean abstraction proof
---

# Scope of a reduced search

Decide which facts transfer when a model merges states, restricts inputs or replaces a calculation.

## Identify the direction of the argument

Define the concrete boundary, abstract state and property. Choose two concrete states represented alike and attempt the same next action. If one can refuse or produce a materially different outcome, retain the distinguishing field or narrow the question.

For a safety conclusion, explain how every relevant concrete start and step is covered and why the abstract property implies the concrete one. For a possibility claim, reconstruct a compatible concrete path through all intermediate states. Extra abstract paths can be spurious. Excluding calls can hide counterexamples. A reduction can do both.

## Treat time and choice separately

Check whether an abstract step hides elapsed time, changes who chooses the next action or silently requires participation. A preserved balance relation alone says little about progress, fairness or control. An equivalence for one order of actions need not survive another.

State which direction has support, under which assumptions and by what evidence. A mathematical justification and the correspondence of the implemented model to that justification are separate questions. See the [limits of reuse](../docs/explanation/reuse.md).
