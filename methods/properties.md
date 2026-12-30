# Can People Rely on This Outcome?

A property states what someone expects. An argument explains why the whole statement holds, fails or stays open. Begin with the decision that person would change.

## Set the Promise Before Judging It

Name the beneficiary, action, deadline, unit, scope and exceptions that change the answer. Separate permission to try, the effect of success and assurance of success. If two readings differ, keep the events fixed and say what the person receives under each.

For an independent account, take the original statement from the agreed sources before looking at the code, saved titles or results. Keep the passage, date, interpretation and any prior exposure. A description inferred from code can still be useful. Record that origin honestly. `origin.source` holds the passage with its date. `origin.relation` is `independent`, `implementation` or `unknown`. A conjecture can be false. Only an actual adoption decision makes a property binding.

List how the outcome could fail across contracts. For each cause, find a case, the line that excludes it or the information still needed. Check that the actors, balances, clocks and rights in separate claims can coexist. Look at what the recipient can do after the last step.

## Worked Example · Can the Saver Collect Both Units Alone?

Open `properties/withdrawal-capacity` in `examples/pool`. The saver expects to collect two using only releases and payments. The pool starts with one locked and none free. The argument `properties/withdrawal-capacity/arguments/shortfall` challenges that expectation.

| Part of the scenario | What to write |
| --- | --- |
| `title` | The saver releases everything |
| `steps` | 1. The saver releases one unit. 2. The saver collects one unit. |
| `outcome` | `breaks` |
| `result` | The pool is empty and still owes one unit. |
| `remedy` | A contributor can add one unit before payment. This changes the assumption that the saver acts alone. |

One failed attempt would leave other orders open. The balance claim establishes the starting amount. The [accounting proof](mathematics.md) behind the full-payment claim covers every finite sequence in the ledger. Each release preserves assets and each payment reduces assets and debt together. Check those steps against the implementation. With no contributions, the shortfall persists in every order.

That is why this argument proposes `violated` for a **possibility** claim. The funded path answers a different question. The proposal still needs a current review before it decides the property.

## Write the Argument

Use [arguments.json](../docs/reference/records.md#properties-and-arguments) in the dossier making the case. Cite claims in the order you use them. Explain the inference and its limit. Keep any contrary claim visible. A claim argument can also cite its dossier's evidence directly.

- For a universal promise, one supported case inside scope can establish a violation. To support it, cover the entire promise. For possibility, one supported path can suffice. Excluding possibility means excluding all allowed paths.
- State each assumption at the point of use. Who can break it, when, and who loses what? Try weakening it. Identify the claim, measurement or requirement that actually supplies it. Link a shared assumption only when readers need to track the same condition elsewhere.
- Give supporting and challenging arguments a result and a scenario. A qualifying argument may omit both. Only an accepted argument for the whole statement can decide it. Name who acts and in what order. Say whether the case breaks the promise, is blocked or depends on a condition. Distinguish a test from an event that happened. Trace every step to a cited claim. Name a remedy and who can use it when one exists.
- Keep the conclusion `open` when a decisive case remains unresolved. An illustration, an assumption or a majority of helpful claims cannot decide a property. An unanswered objection blocks `holds`. Address it explicitly. If the scope changes, show whose case the change excludes.

## Mistakes the Sky Review Caught

- A promise about borrower consent failed when read literally. An independent reader tried an authorized helper. The text had never said whose actions counted as the borrower's.
- A step sounded convincing but had no path to the argument's citations. Tracing the cases line by line led to new citations in 15 of 26 arguments.
- New readers could retell the loss and still could not name who could stop it. Asking them what they would do next exposed the missing remedy.
