# How Does a Page Come About?

Use this for a new page, for a page that no longer matches the code, and for the argument behind a larger answer.

## Start From

One question from the [outline](cover.md) and the pinned code. Leave older pages closed until you have your own answer.

> Open. Which words do we use for the main contracts, roles and units, and which do we avoid?

> Open. Which other texts count, such as a specification or a vote, and which are only hints?

## Steps

1. Follow the call from the public function to its end. Note who may call, the units, each condition, what is stored, each reason to refuse, and what another contract decides. Keep file and line.
2. Write down what a careful reader could still get wrong. The order of calls, the unit, the moment, the person asked. The page answers that first.
3. Make one behavior of the question. Its title is a sentence that could be false. Split claims that can fail separately. A page about an amount, a limit or an order of calls gets one worked example with numbers.
4. Give each claim its deciding condition (`when`), the case that turns it around (`exception`) and what it means for somebody (`consequence`). The claim that most readers come for stands first, rare cases last.
5. Ask of each claim what would prove it wrong, and [show](show.md) that. Without support, write the missing test as `gap`.
6. Put claims together in an argument when a reader wants the larger answer. Go step by step. Every assumption stands alone, with what happens if it breaks.
7. Give the page and the code to somebody who has not seen your notes. They retell it, try to refute each sentence and name what is missing. Correct it and ask another person.
8. Read it aloud from the top. Take out what no reader, no property and no program needs.

## Who Checks What

`dossier verify <address>` checks form, citations and saved results. A person compares the words with the code. The writer signs as `author`, somebody else as `reader`. If you work alone, stop before step 7 and leave the page unread. Nobody can be a stranger to their own page.

> Open. Who reads a page before it counts, and how many of them?

## Good Enough

A stranger can say who acts, when it works, what it costs somebody and what nobody has shown yet.

> Open. Which page of this project is worth copying?

## What Went Wrong Before

Add one line for each mistake that a reader found and a program could not.
