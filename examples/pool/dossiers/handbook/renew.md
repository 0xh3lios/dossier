# What Do We Do After a Change?

1. Start with `dossier verify`. The example comes without saved results and without judgments, so that you can make them yourself. After that the list shows only what a change touched.
2. After a change of `pool.mjs` or `controls.mjs` run `dossier run --stale --save`. It takes less than a minute.
3. After a change of `plan.json` run `node ask.mjs`. It replays the plan on the local model and stops if a saved reading no longer fits.
4. Read the changed words again. Somebody other than the writer signs them.

We look when a file changes. There is no fixed day, because the chain is invented.

**What went wrong before.** A helper changed, the test still passed, and a page kept a sentence about the old order. Now the page opens again.
