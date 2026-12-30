# How Do We Show That a Sentence Is True?

Use this for every claim, for a doubt about an old one, and when a result has to run again.

## Start From

The claim, its conditions and the case that would prove it wrong.

> Open. Which programs and versions do we use, and how does somebody install them?

> Open. Where do tests, rules, searches and calculations stand, and what do they share?

> Open. Which nodes may we ask for the state of a chain, and how do we keep their answers?

## Steps

1. Use `dossier guide evidence` to choose the smallest test, rule, search, calculation, proof or reading that can settle the claim.
2. Write it so that it looks at the deciding line. In a copy, break that line and see the result change.
3. For evidence you can run, use `dossier run <address> --save`. For a rule, run its whole project. For a reading, follow [Authority](authority.md). Say what the result shows in one sentence.
4. Repeat a path from a search on the real contracts before anybody relies on it. Record what the model leaves out.
5. When a prover rule fails, find out whether the rule, the stand-in or the contract is wrong. A real counterexample is worth more than the proof. Keep it beside the claim.
6. Write the limits next to the result. Sizes, loops, other contracts, one block, one version.

## Who Checks What

`dossier verify` says whether the result belongs to the present files. A person reads whether the test looks at what the sentence says.

> Open. What may run without asking, and what is too slow or too expensive for that?

## Good Enough

Breaking the deciding line makes the result fail, and the limits name what was not tried.

> Open. Which test, rule or search of this project is worth copying?

## What Went Wrong Before

Add one line for each result that passed and showed less than its sentence said.
