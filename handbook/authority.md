# How Do We Know Who Can Change What?

Use this for a new contract, for a new account, before a decision about people, and on the days when the chain is read again.

## Start From

The code for what is allowed, the chain for who holds it, and the project's own list of names.

> Open. Which networks do we read, with which nodes, and at which moment?

> Open. Who owns the names of accounts, and what proves that a name is right?

## Steps

1. For each contract list what somebody can change after it was deployed. For each value note the function, the line, who may call it, the condition, the effect and the wait.
2. Follow each right back to people. Who gives it, who takes it away, who can replace the code, who can use it for somebody else.
3. Note who uses each value. A limit that nobody reads protects nobody.
4. Write this into the dossier's `authority.json`. It says what the code allows and names no holder.
5. Read all networks at one moment. Ask two independent nodes for each value and keep the raw answers. If only one answers or two disagree, say so beside the value. “Nobody” needs a complete list. Everything else is “not read”.
6. Name the accounts. An unknown account stays unknown. A contract that acts through another address is no key.
7. Work out ten answers by hand. Compare them with `dossier ask who <right> --reading <address>`. Ask about an account with `what`, `stop` or `people` at the same reading.

## Who Checks What

`dossier verify` checks the records and `dossier explore` shows them. A person compares the condition of each right with its line. The chain settles who holds it.

> Open. Which people should decide each important setting? Who agreed to that list, and when?

## Good Enough

Every value that can change has an answer or a named gap, down to a person, a group or a vote.

> Open. How old may a reading be before somebody has to read again?

## What Went Wrong Before

Add one line for each account or right that was missing or had the wrong holder.
