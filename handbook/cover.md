# What Do We Describe, and in Which Order?

Use this before the first dossier, when a contract is added or replaced, and when nobody can say what is missing.

## Start From

The contracts at their addresses, the source they were built from, and what people use them for.

> Open. Where does this project list its contracts and deployments? Which list wins when two disagree?

> Open. What do we leave out on purpose, and why?

## Steps

1. List every deployed contract with network, address, repository, commit and compiler. Compare the code at the address with a build of that commit. Two contracts of one name can differ. Without a list start from the transaction that created the contract. At one block look at its code, and at the fixed addresses it names. If you could not build the code, say so.
2. Pin the source in `dossiers/sources.json`. Every later answer cites it by line.
3. List the public functions of each contract, with inherited ones, getters, overloads and the constructor. The source is enough for that. Group them by what a person wants to do.
4. Start one dossier for each contract, and one for a decision that several contracts make together. Preview it with `dossier new dossier <id>`, with `--collection` if the project has several folders and `--group` for its place. Write its scope and what it leaves out. Do not say in the scope what was tested or proved. The first page of the dossier counts that itself, and a sentence about it is wrong after the next rule.
5. For each group write down the questions a reader arrives with. Each question becomes a page. What most people do comes first, rare and dangerous calls after it.
6. Name every function without a page under `open` in its section, with the reason.
7. Order the dossiers in `dossiers/workspace.json` by what somebody has to understand first.

## Who Checks What

`dossier verify` finds missing files, pins and sections. It cannot see a question that nobody asked. Let somebody else compare the outline with the list of functions and with what [must stay true](protect.md).

> Open. Who agrees to an outline before pages are written?

## Good Enough

Every function that moves money or a right has a page, or a reason why it has none.

> Open. Which outline of this project is worth copying?

## What Went Wrong Before

Add one line when an outline had to change, with what would have shown it earlier.
