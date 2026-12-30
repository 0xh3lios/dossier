# What Do We Do After a Change?

Use this after a change to code, chain state, a plan or the text. Also use it for scheduled reviews.

## Start From

`dossier verify`. It names mistakes, results that have to run again and words that somebody has to read again.

> Open. What tells us about a change, and how often do we look without a reason?

## Steps

1. **Words.** Correct mistakes first. Run what the change touches with `dossier run <dossier> --stale --save`. Without a dossier it runs everything that is outdated. Prepare a fresh review with `dossier packet --unread --out packets --key private/round.json`. Give the reader the packet and keep the key private.
2. **Code.** Compare the code at the address with the new source. Add a pin, keep the old one while something is still deployed from it. Walk through the list of functions again with [Cover](cover.md), then [Authority](authority.md).
3. **Chain.** Take a new reading. Compare it with the last one in `dossier ask diff <before> <after>` and ask the requirements again.
4. **Plan.** Run the plan on a local copy of the chain and save the reading before and after it. Compare them, ask the requirements and write down what the program could not follow. Nothing is sent. Read again after the real execution.
5. Follow each finding upwards. `dossier read <address>` names the arguments and properties that rest on it.
6. Ask which workflow would have caught the mistake. Add one line there.

## Who Checks What

The program decides what is outdated. A person decides whether an old answer still says the right thing. Never edit a saved hash or result by hand.

> Open. Which checks may run without asking? Who starts the rest?

## Good Enough

Nothing that somebody relies on is outdated without a note, and the note says what is missing.

> Open. How many open items can we live with, and which come first?

## What Went Wrong Before

Add one line for each change that nobody noticed in time.
