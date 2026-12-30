# How Do We Know Who Can Change What?

1. Read `controls.mjs`. For the limit, the freeze and the council note the function, the caller and the wait.
2. Write that into [authority.json](../controls/authority.json). It names no person.
3. The chain is invented. [today.json](../readings/today.json) stands for one block of it, and `plan.json` for a change that waits.
4. Names stand in [names.json](../names.json). Alex and Bea are people with keys. The freezer is a Safe that needs both.
5. Ask `dossier ask stop pool:operator --reading readings/today` and compare the answer with your own list.

**Good enough.** Each of the four rights leads to a key, a Safe or the council.

**What went wrong before.** Alex holds an operator key and a freezer key. The first list counted two people.
