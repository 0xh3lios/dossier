# How Do We Decide What Must Stay True?

Use this when people rely on something, after an incident or an audit, and before a new contract or a new arrangement of people.

## Start From

What people expect, in their own words. Promises in documents, votes, reports of auditors, questions that come up again and again.

> Open. Which promises of this project count, and where are they written?

## Steps

1. Write the expectation as a property. Name the person, the outcome and the cases it covers. Keep the source and say whether it is a promise or our own wish.
2. Try to break it before you argue for it. Another order, another person, a pause, a full limit, a plan that was approved long ago, somebody with a stolen key.
3. Write the argument with claims that stand. Say what it takes for granted. For each assumption write how likely and how bad the opposite is.
4. Split off what depends on people and settings. It becomes a requirement, a small program that answers “holds”, “fails” or “not read” for each case on the chain. Preview `dossier new requirement requirements/<id> --property properties/<name>`. Check the record and the proposed function. Repeat with `--save` to write the changes.
5. Test the program with a case for each of the three answers. A value that was not read never counts as fine.
6. Ask it with `dossier ask setup <reading>`, and for a planned change with the reading before and the one after.
7. A failing requirement is a finding. Write what it means for whom. Accept it with a reason or change the setup. Do not soften the requirement.

## Who Checks What

The program answers the requirement. How many signers are enough, how long a wait has to be and which risk is acceptable are decisions of people.

> Open. Which numbers did somebody decide, such as signers, waits and limits? Who, when and why?

## Good Enough

A stranger can tell from the property who loses what if it breaks, and the requirement names the cases that fail today.

> Open. Which property of this project is worth copying?

## What Went Wrong Before

Add one line for each surprise that no property had covered.
