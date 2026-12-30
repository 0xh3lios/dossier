# What Do We Describe, and in Which Order?

The example has two contracts, the pool in `pool.mjs` and its controls in `controls.mjs`. Their addresses are invented and stand in [dossier.json](../controls/dossier.json).

1. List the calls. The pool has `release`, `contribute` and `pay`. The controls have the limit, the freeze and a clock that makes changes wait.
2. Write one dossier for paying the saver and one for the people who can stop it.
3. The payment comes first, because every reader asks for the money first.
4. We leave out the contributor's reasons. Nobody promised to contribute, and no page may sound as if somebody had.

**Good enough.** Each call that moves funds or a right has a page. Compare the list with the functions in both files.

**What went wrong before.** The first outline had one page for each function. A saver wants to know what happens after a refusal, which takes two calls.
