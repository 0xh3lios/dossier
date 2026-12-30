# `dossier ask` · Who Can Act and What Would a Plan Change?

Choose the reading before drawing conclusions about holders. Check its id, network, block and whether it is observed or simulated. Use [read](read.md) for the underlying code or reading record.

| After `dossier ask` | What the answer tells |
| --- | --- |
| `who <setting, right or act>` | Everybody who can change it, how far, how fast and how many people that takes. |
| `what <account>` | What the account can do, grouped by purpose. For voters name the right that they fill. |
| `stop <account>` | Who has to act to stop it, and what stays open after that. |
| `now <setting>...` | What stands there, with names and units. Several settings of one contract stand side by side. Entries at zero are only counted. |
| `people <account, setting or right>` | The fewest keys that are enough, and which of them sign elsewhere. |
| `diff <base> <other>` | Who can no longer stop somebody, who newly can and where nobody can at once. Then what somebody can newly do, and the terms and signers that change. |
| `setup <reading> [<other>]` | Which requirements hold. With two readings, which cases break, recover or become unreadable. |

For the first five questions add `--reading <address>`. Select a deployed instance with `--on <account>` and an index with `--per <index>` where relevant. Use full record addresses for settings, rights and acts, and network-qualified accounts for holders. Ask several questions with `dossier ask --questions <file> --reading <address>`. A `.jsonl` file has one question in each line, such as `{"id":"limit","ask":["who","controls/authority/Pool.limit"],"on":"pool:pool"}`. Other fields stay unread, so the file can also keep the answer that you expect. A `diff` in the list compares the readings without the tests of the requirements.

```sh
dossier ask who controls/authority/Pool.limit --reading readings/today --on pool:pool
dossier ask what pool:alex --reading readings/today
dossier ask stop pool:operator --reading readings/today
dossier ask people pool:freezer --reading readings/today
```

## Read an Answer

The first question gives this answer.

> One of two signers of the operator of the pool can set any withdrawal limit at once. The council of the pool can set any withdrawal limit after 48 hours.

Each sentence says who, what, how far and how fast. The table repeats it with one row for each decider and names the contracts between. Each decider appears once, with the way that takes the shortest wait. A row can say that somebody **first has to let itself in**. That account holds only the right to appoint, and it has no other way.

| Words | Meaning |
| --- | --- |
| Only | The reading leaves nobody else open. Without this word, look at the lines under the table. |
| Anybody | No right is needed. If the code names a condition, the row states it. |
| Each holder | Everybody for their own balance or approval. |
| After 48 hours | A plan waits that long in public. |
| Once every 16 hours | The next change has to wait that long. |
| 24 of 78 | The row holds for that part of the types or contracts. |
| Once this has changed | The setting is a switch. After somebody throws it, these accounts can act. |
| Can do nothing at this block | The account holds rights. A pause, a stop level or a zero closes everything that they open. |

The lines under the table say what is missing. Nobody may have described a contract that holds the right, read a full list of holders or asked which modules can act for a group. An unknown contract is no decider and no proof of safety. **Closed now** names a way that a pause, a zero or an unmet threshold shuts at this block. Somebody might open it again.

A Safe has a threshold for owner signatures. An enabled module can act for it without those signatures and has a row of its own. A guard can refuse calls, but its name does not tell which. Two groups can share a signer, and a line says so where it matters. Here Alex signs for the operator and for the freezer that should stop the operator.

Add `--json` for the functions, conditions and source lines behind each row.

## Compare a Plan With Its Base

In the teaching pool, `readings/today` is the base at block 1. The operator needs Alex or Cam. The freezer needs both Alex and Bea. The council schedules a change. After 48 hours Cam executes the queued call in a local simulation.

```sh
dossier ask setup readings/today
dossier ask diff readings/today readings/one-key
dossier ask setup readings/today readings/one-key
```

Read the broken or repaired requirements first, then what somebody can newly do, then the changed terms. The planned freezer needs just one signature. Alex or Bea alone could now remove the operator. The requirement `requirements/two-keys` changes from `holds` to `fails` even though the two lists of owners stay the same.

Both `ask setup` and `ask diff` run the files that the requirements name, usually `dossiers/requirements.mjs`. Inspect that code before using either question. Add `--save` to `ask setup` to keep a receipt for each tested requirement and reading. The other questions only read the records.

Read the changed cases even if both totals fail. A missing row cannot establish removal. A known failure wins even when other cases are unread. To say `holds`, every expected case must be known and pass.

A simulation describes the calls it executed locally. Check the omissions and read the chain again after execution. See [Authority](../../methods/authority.md) for a worked comparison.
