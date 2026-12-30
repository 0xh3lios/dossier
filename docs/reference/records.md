# Where Does Each Dossier Record Belong?

The workspace lists what to read. A dossier explains a contract or system. Each behavior owns its claims. A citation says what one result shows for one claim. An argument explains how the answers fit together. Commands keep separate records of what ran and what someone judged.

| Start here | Files | Location |
| --- | --- | --- |
| [Order and pinned code](#workspace-and-sources) | `workspace.json`, `sources.json` | Workspace |
| [Scope](#dossier-and-deployments) | `dossier.json` | Dossier |
| [What happens](#behaviors-and-claims) | `behaviors/<section>.json` | Dossier |
| [Who can act](#authority) | `authority.json` | Dossier |
| [Tests, calculations and proofs](#evidence) | `evidence.json` | Dossier |
| [Prover projects](#prover-projects) | `certora/projects.json` | Dossier |
| [Open choices](#searches) | `searches.json` | Dossier |
| [Expectations](#properties-and-arguments) | `properties/<id>.json`, `assumptions/<id>.json` | Workspace |
| [Reasoning from claims](#properties-and-arguments) | `arguments.json` | Dossier making the argument |
| [Chain state](#readings) | `readings/<id>.json` | Workspace or selected directory |
| [Names of accounts](#workspace-and-sources) | The `names` path in `workspace.json` | Workspace |
| [Setup requirements](#setup-requirements) | `requirements/<id>.json`, `requirements.mjs` | Workspace |
| [Shared definitions](#shared-operations-and-guidance) | `components/<id>.json`, `guidance/<id>.json` | Workspace |
| [Program attempts](#receipts) | `receipts/<kind>-<id>.json` | Subject's owner |
| [Judgments and independent tests](#reviews) | `reviews.json` | Subject's owner |

Workspace files start under `dossiers/` in the repository. Dossier files start beside their own `dossier.json`. Paths **inside** records start at the repository root, except file keys within a source pin. Keep the native projects in `certora/`, `evm/`, `spock/` and `lean/` beside the records they serve.

## Addresses

An address identifies a record regardless of its position in a list. Keep the exact case. Leave off file extensions, leading slashes and fragments. Here `D` is a dossier folder name, `S` a section stem, `B` a behavior id and `C` a claim id. A stem is the filename without `.json`.

| Subject | Address |
| --- | --- |
| Workspace, registry, pin | `workspace`, `sources`, `sources/<name>` |
| Dossier, section, behavior | `D`, `D/S`, `D/S/B` |
| Claim | `D/S/B/claims/C` |
| Deployment | `D/deployments/<id>` |
| Contract, right, setting or act | `D/authority/<id>` |
| Evidence | `D/run/<id>`, `D/calculation/<id>`, `D/proof/<id>`, `D/search/<id>` |
| Project and rule | `D/project/<id>`, `D/rule/<project>/<name>` |
| Shared records | `properties/<stem>`, `assumptions/<stem>`, `requirements/<stem>`, `readings/<stem>`, `guidance/<stem>`, `components/<stem>` |
| Operation | `components/<stem>/operations/<name>` |
| Argument | `<conclusion>/arguments/<id>` |
| Local assumption | `<argument>/assumptions/<id>` |
| Receipt | `receipts/D/<kind>-<id>`, `receipts/requirement-<id>@<reading-id>` |

For example, `pool/claims/payment/claims/full` is the claim `full` in the behavior `payment` of the section named `claims`. The argument `properties/withdrawal-capacity/arguments/shortfall` lives in the pool dossier. Its address starts with its conclusion. Keep argument ids unique under that conclusion across all dossiers.

Reserve the first segments `workspace sources properties assumptions requirements readings guidance components receipts reviews`. Reserve `authority run calculation proof search rule project deployments` as section names. Steps, targets, citations, individual holders and trace hashes have no record address.

## How to Read the Field Tables

Use UTF-8 JSON. Match each file to its definition in `schema-0.6.json`. Reject duplicate keys, unknown fields, stray record files, duplicate identities and unresolved references. Omit unused fields. No value may be `null`. Native files keep their own formats.

In the tables a field without a type is nonblank text. Parentheses give a type or list the allowed values. Look up nested records in the first column. `[]` allows an empty list, `[+]` requires an item, `[*]` requires distinct items and `[!]` requires both. Braces describe a dictionary. Some choices make an entry in “Other fields” mandatory. Each section explains these cases.

- A `sentence` is a one-line heading without a question mark. A `slug` starts with a lowercase ASCII letter and uses lowercase letters, digits, hyphens and underscores. A `key` may start with a digit. An `owner` or `sectionName` is a slug subject to the reserved names.
- A `symbol` uses ASCII letters, digits and underscores and cannot start with a digit. Join symbols with `::` for `spockName` and a dot for `leanName`. A part of a `spockName` can carry its type, as in `Election<Contract>::vote`. A `participant` joins slugs with slashes. It names a participant across the workspace.
- A `path` is relative and slash-separated. No traversal, empty segments, backslashes or links escaping the root. A `source` is a path or `@pin/path`. A `citation` can add `#L23` or `#L23-L26`. A `lineRange` omits the hash sign. Lines start at one and include both ends.
- An `address` or a type ending in `Address` names the indicated record. A `conclusion` names a claim or property. Only the local forms described below omit part of an address.
- A `hash` is a lowercase SHA-256 digest with 64 hexadecimal digits. A `commit` has 40 lowercase hexadecimal digits. A `fileHash` maps one or more paths to hashes.
- A `count` is an integer from zero through 9,007,199,254,740,991. A `positive` starts at one. A `scalar` is text, a boolean or a signed integer within that magnitude. Keep large quantities as decimal strings.
- A `time` is UTC with seconds, optional three-digit milliseconds and a final `Z`. A `blockHash` has `0x` and 64 lowercase hexadecimal digits.
- Keep list order. Lead with the most consequential item unless the order has another meaning, such as execution or chronology. Sort stated keys by ascending UTF-8 bytes, missing indexes first. Object key order has no meaning.

## Workspace and Sources

Both files are required. To start from nothing see [new](new.md).

| Record | Required fields | Other fields |
| --- | --- | --- |
| `workspace` | `version` (`version`), `collections` (`collection[*]`), `groups` (`group[]`), `properties` (`topic[]`), `assumptions` (`topic[]`) | `readings` (`path`), `names` (`path`) |
| `group` | `title` | `groups` (`group[+]`), `dossiers` (`owner[!]`) |
| `topic` | `id` (`slug`), `title`, `summary`, `children` (`slug[!]`) |  |
| `sources` | `sources` (`{slug to pin}`) |  |
| `pin` | `repository`, `commit` (`commit`), `files` (`fileHash`) | `checkout` (`path`) |

Use `"version": "0.6.2"`. Each `collection` is a repository directory pattern. A whole segment `*` matches one directory name. Visit immediate child folders containing `dossier.json` in pattern order, then path order. Reject duplicate owners even across patterns.

The outlines control reading order. Each group contains either subgroups or dossier names. Walk the groups depth first. Each dossier, property and shared assumption appears exactly once in its outline. A topic's children are file stems. Keep topic ids unique per outline. The `readings` path defaults to `dossiers/readings`.

The `names` path leads to one object that gives accounts their agreed names, such as `{"ethereum:0x12…ab":"Night crew"}`. An address without a network counts on every network, and the entry with a network comes first. Name the keys and signing groups that decide something. An index can have a name too, such as a token or the key of a limit. Write `{"name":"USDC","unit":"USDC","decimals":6}` if it also gives the unit of the amounts behind it. A setting with a unit of its own keeps that one. The unit `per second` joins the two, as in “USDC per second”. A contract has the name of its deployment. Never list a key or a group as a deployment, because a deployment without a contract counts as an unknown version.

In `sources.json`, look up the pin before the exact file key and line range. Look first in `checkout`, then in `dossiers/.scratch/sources/<sha256>`. A local file must match the pinned hash. A changed checkout takes precedence over a good cache copy and needs repair. If both copies are absent, reviews and receipts use the hash. The reader reports the absence. It checks line ranges when the file is available. Running evidence needs the file. Reading records never runs their commands.

## Dossier and Deployments

| Record | Required fields | Other fields |
| --- | --- | --- |
| `dossier` | `kind` (`dossierKind`), `title` (`sentence`), `summary`, `scope`, `revision`, `sections` (`sectionName[!]`) | `terms` (`term[+]`), `limits` (`text[+]`), `open` (`text[+]`), `deployments` (`deployment[+]`), `guidance` (`guidanceAddress[!]`) |
| `term` | `name`, `meaning` |  |
| `deployment` | `id` (`slug`), `name`, `network` (`network`), `address` (`onChain`), `revision`, `description` | `contract` (`authorityContract`) |

Each folder needs `dossier.json`. Choose `codebase` for one implementation or `system` for interactions. Put the main answer in `summary`, the boundary in `scope`, definitions in first-use order and unfinished work in `open`. The explorer counts the evidence of a dossier, so `scope` need not name it. Use each section stem once with exactly one file.

A deployment has its own local id. Keep `network` separate from the native `address`. `contract` names the definition (`owner/Contract`) whose source is the code at this address. Another version of a contract gets a definition of its own. Leave the field out while the code is unknown. Questions that depend on it then stay unread.

## Behaviors and Claims

A section's `id` matches its filename. Give each behavior a title that states what happens. List claims in reading order and source lines before supporting files.

| Record | Required fields | Other fields |
| --- | --- | --- |
| `section` | `id` (`sectionName`), `title` (`sentence`), `behaviors` (`behavior[+]`) | `scope`, `open` (`text[+]`) |
| `behavior` | `id` (`slug`), `title` (`sentence`), `description`, `claims` (`claim[+]`), `sources` (`citation[!]`) | `refusal`, `limits` (`text[+]`), `links` (`link[+]`), `example` (`example`), `guidance` (`guidanceAddress[!]`) |
| `claim` | `id` (`slug`), `statement`, `evidence` (`use[]`) | `when`, `exception`, `consequence`, `gap` |
| `use` | `from` (`localEvidence`), `role` (`supports` or `challenges` or `illustrates` or `assumes`), `shows` | `at` |
| `link` | `from` (`participant`), `to` (`participant`), `kind` (`call` or `accounting` or `dependency` or `message`), `title` | `when` |
| `example` | `kind` (`sequence` or `comparison` or `branches`), `title`, `origin`, `columns` (`text[!]`), `rows` (`text[+][+]`), `claims` (`slug[!]`) | `start` |

A link’s `title` and `when` are whole sentences. The reader shows them one below the other.

Use a section’s `scope` only when its pages cover less than the dossier. For example, a payments section might cover only withdrawals after a refusal.

A claim needs evidence or a specific `gap`. Keep `evidence` even when empty. A gap can also explain a partial answer. This claim from the pool example illustrates a calculation.

```json
{
  "id": "balance",
  "statement": "The reservation leaves one unit available for release.",
  "evidence": [
    {
      "from": "calculation/balance",
      "role": "supports",
      "shows": "Subtracting the reservation leaves one locked unit."
    }
  ]
}
```

Write `from` without the dossier's name, as `run/id`, `calculation/id`, `proof/id`, `search/id` or `rule/project/name`. On the command line the same evidence is `pool/run/id`. The pair `from` and `at` must be unique within the claim. Use `at` to distinguish tests, assertions or rows. A citation has no id of its own. Keep challenges beside support. Connect another dossier's result through its claim and an argument.

A link goes from sender to receiver. Put rights in authority. In an example give each row exactly one cell per column. List the behavior's own claim ids in first-use order.

## Authority

| Record | Required fields | Other fields |
| --- | --- | --- |
| `authority` | `contracts` (`contract[]`), `rights` (`right[]`), `settings` (`setting[]`), `acts` (`act[]`) |  |
| `contract` | `id` (`symbol`), `title`, `source` (`citation`) |  |
| `right` | `id` (`member`), `title`, `allows`, `asked` (`citation`) | `read`, `per`, `same_as` (`delegation`), `outside`, `decider` (`decider`), `given` (`change[]`), `taken` (`change[]`) |
| `delegation` | `at` | `right` (`rightName`) |
| `decider` | `who`, `people` |  |
| `change` | `by` (`caller[!]`), `with`, `at` (`citation`) | `effect`, `needs`, `while` (`condition[!]`), `waits` (`wait`) |
| `setter` | `by` (`caller[!]`), `with`, `at` (`citation`), `effect` | `needs`, `while` (`condition[!]`), `waits` (`wait`), `after` (`rightName`), `to` (`count` or `top`) |
| `wait` | `setting` (`rightName`), `for` |  |
| `setting` | `id` (`member`), `kind` (`limit` or `rate` or `price` or `delay` or `stop` or `address` or `list` or `code` or `record`), `title`, `meaning`, `if_wrong`, `read`, `set` (`setter[]`), `used_by` (`consumer[]`) | `per`, `default`, `unit`, `decimals` (`count`), `fields` (`text[!]`), `words` (`text[!]`), `top` |
| `consumer` | `by` (`rightName`), `at` (`citation`), `for` |  |
| `act` | `id` (`member`), `title`, `by` (`caller[!]`), `at` (`citation`) | `covers` (`text[!]`), `sets` (`write[+]`), `effect`, `needs`, `while` (`condition[!]`), `waits` (`wait`), `after` (`rightName`), `carries` (`contractName`), `only` |
| `write` | `setting` (`rightName`), `with`, `effect` | `needs`, `to` (`count` or `top`) |

Use one set of ids for all four lists. Distinguish versions by contract id. A `member` starts with a local contract symbol and a dotted name. Preserve any final index or signature, such as `Vat.ilks.line` or `End.cage(bytes32)`. A `rightName` or `contractName` may include an owner prefix. An `authorityMember` or `authorityContract` must include it. Within a field `vat/Vat.ward` resolves to `vat/authority/Vat.ward`. Use the full address for lookup.

- Give each right at least one of `read`, `same_as` and `outside`. A delegated right names the other right and how to find its instance. In a read template `{who}` is the candidate, `{per}` the index and `{this}` the deployed contract. Templates describe questions. Never execute them as code.
- `decider` ends the search where the chain cannot tell who decides. Say who does, such as `Voters`, and what it takes, such as `a vote`. `outside` explains in words what else can change the holder, and the answer repeats it. A delegation without a `right` hands the decision to the account stored at `at`, as a messenger does for its sender on another network.
- Include `given` and `taken` together for direct changes. Include inherited calls and exclude construction. Two empty lists assert no direct changes. Omitting both makes no assertion.
- A `caller` is a right, `anybody` or `self`. One entry in `by` suffices. Additional conditions still apply. `waits` names a delay setting and what it limits. With `after` it is the time from the preparing act to this one. Without `after` it is the time between two uses. Begin `for` with a short name such as `a raise` if the wait limits only part of the call.
- `needs` tells a reader every condition. `while` repeats those that a reading can settle, so that a closed way is not offered as an open one. Write `X` for a setting that must not be zero, `not X` for one that must be, and `X >= Y` for two amounts. `Y` can also be a level such as `3`, or `top` for the largest number. A right of the same contract must have a holder. A right of another contract must belong to this one. The answer to “who can stop this account” also counts whoever can throw such a switch, if it closes every use. For that the setting has the kind `stop`, or the condition names a level or `top`. Add `to` where a call can write one value only, such as `"to":1` for a halt that cannot lift itself or `"to":"top"` for a wait without end.
- A reference can pick one index in square brackets, as in `Roles.member[0x07da68f5]`. Use it where a call always writes or asks for the same entry.
- `unit` and `decimals` turn a raw number into an amount. Use `seconds`, `blocks`, `days`, `%`, a token or `time` for a date. `growth per second` shows as a rate for one year. `text`, `account` and `yes or no` read a word as letters, an address or a mark. `fields` names several numbers in one raw answer, and a unit in round brackets counts for that number alone. `words` says what 0, 1 and so on stand for, and `top` what the largest number stands for, such as `no limit`. `default` names the index whose value counts where this one is zero.
- Start `allows`, `effect` and an act’s `title` with a verb. The answers build sentences from them. Put who may do how much into the first sentence, and leave conditions to the second. Name an amount as `{Dial.step}` or `{Dial.bounds lowest}`, and the answer shows its value at the reading.
- A setting lists direct setters and consumers. A fixed value can have no setter. A consumer names a code function that reads the value. It need not be an act.
- List downstream writes on the act that causes them. `carries` names whose rights a forwarded call uses. The reading has to show that the calling contract holds a right there. `only` restricts the calls. Derive [who can act](../../methods/authority.md) from the selected reading. Never store the computed routes.

## Evidence

| Record | Required fields | Other fields |
| --- | --- | --- |
| `evidence` | `evidence` (`evidenceItem[+]`) |  |
| `evidenceItem` | `id` (`slug`), `kind` (`run` or `calculation` or `proof`), `title` (`sentence`), `shows`, `assumptions` (`text[]`), `limits` (`text[]`), `files` (`source[!]`), `command` (`text[+]`), `output` (`path`) | `tools` (`source[!]`), `readings` (`readingAddress[!]`), `project` (`path`), `module` (`leanName`), `declaration` (`leanName`) |

Use one id per kind in the dossier. List the entry point first in `files`. Put shared programs used only to run or compile the test in `tools`. The receipt pins both lists. A review compares only the bytes in `files`. Keep fixtures and code that computes the answer in `files`. Give the executable and each literal argument separately in `command`. Keep the output distinct from inputs. List used readings in chronological order. Record the actual result in `shows`. A citation explains its particular use.

Only a proof takes `project`, `module` and `declaration`. It needs all three. Use `lake -d <project> build <module>` from the repository root. Keep the Lean configuration, toolchain, imports and source among the inputs. Inspect the full type and permitted axioms.

## Prover Projects

| Record | Required fields | Other fields |
| --- | --- | --- |
| `projects` | `projects` (`project[+]`) |  |
| `project` | `id` (`slug`), `title` (`sentence`), `provenance`, `version`, `compiler`, `source` (`source`), `spec` (`path`), `config` (`path`), `assumptions` (`text[]`), `limits` (`text[]`), `rules` (`rule[+]`), `sanity` (`text[!]`) | `dependencies` (`source[!]`), `places` (`{pin or folder to path}`), `origin` (`projectOrigin`) |
| `rule` | `name` (`symbol`), `title` (`sentence`), `kind` (`rule` or `invariant`), `lines` (`lineRange`) | `methods` (`text[!]`), `requires` (`symbol[!]`), `origin` (`ruleOrigin`) |
| `projectOrigin` | `file`, `blob` (`commit`) |  |
| `ruleOrigin` | `name`, `kind`, `line` (`positive`) | `file`, `blob` (`commit`), `use_line` (`positive`), `note` |

Name the exact build, compiler settings, specification and configuration. `source` is the contract under discussion, or a contract of your own that inherits it and only makes its internals visible. List the original file among the `dependencies` then. The prover finds a pinned file under its path in the pin. If the imports expect it elsewhere, name the folder in `places`. For example `{"@tokens/contracts": "lib/tokens/contracts"}` moves every file below `contracts` of that pin. List declarations in specification order, preserving case and line ranges. Inherit the project origin or identify the originating file and Git blob together. Use `use_line` for an import or use in the parent.

Require every selected method, prerequisite and configured sanity check in one build. For an invariant require construction and preservation. Reject repeated names, cyclic prerequisites and mixed or partial results. A declaration without selected methods has an empty method result list. Preserve violations and inconclusive outcomes. See [One step](../../methods/one-step.md).

## Searches

| Record | Required fields | Other fields |
| --- | --- | --- |
| `searches` | `searches` (`search[+]`) |  |
| `search` | `id` (`slug`), `title` (`sentence`), `question`, `looks_for` (`target[+]`), `spec` (`path`), `model` (`symbol`), `bounds`, `start` (`start`), `steps` (`step[+]`), `replays` (`replay[]`) | `extension` (`path`), `maximum_states` (`positive`) |
| `target` | `id` (`slug`), `predicate` (`spockName`), `event`, `value` (`boolean`), `expect` (`never` or `possible`) |  |
| `start` | `kind` (`made-up`, `recorded` or `reading`), `description` | `reading` (`readingAddress`), `files` (`source[!]`), `init` (`spockName`), `bind` (`{symbol to text}`), `trace` (`path`), `assumptions` (`text[+]`), `unknowns` (`text[+]`), `requirements` (`requirementAddress[!]`) |
| `step` | `action` (`spockName`), `kind` (`call` or `setup` or `time`), `does`, `omits` (`text[]`) | `calls` (`call[+]`), `operation` (`operationAddress`) |
| `call` | `function`, `claim` (`claimAddress`) |  |
| `replay` | `path` (`hash`), `run` (`runAddress`), `test`, `calls` (`text[+]`), `outcome` |  |

Keep search ids unique across the dossier. Identify the native specification, an optional distinct extension and the model. State bounds on values, actors, scheduling and omitted choices. Each target has a unique id and describes one of three events.

- A failed invariant or step property is a harm with `value` set to `false`.
- A goal uses `possibly(P)` with `value` set to `true`. Some path reaches a state where `P` holds.
- A dead end is a harm. It uses `always(possibly(P))` with `value` set to `false`. The path ends at the first state from which no path can reach `P`. A model in which a state can have no next action needs `deadlock = false`.

Both formulas take one state predicate `P` and no step bound. The `predicate` field can name the property or `P`. The `value` field applies to the whole formula. An imported name can leave out the path of its file if it stays unique. `expect` describes what the author expects to find. Report the actual result separately.

- A `recorded` start requires `files` with measured values, network and block. Keep the checkpoint files in their native form. Omit `reading`. Only the program that measures who holds what makes a reading.
- A `reading` start requires its address and either bindings or a trace. Bind each model symbol to an input key or exact JSON Pointer. Use `path#/pointer` for ambiguity. Compare initializer, bindings and trace when supplied. Record synthetic changes, assumptions and unknowns. List any setup tests the search depends on in `requirements`. Before relying on the search, check that each has a current receipt saying `holds` for that reading. A `made-up` start forbids `reading` and `requirements`.
- List each reachable action once. A step also covers the actions that it calls. `call` requires its ordered calls. Each function needs an independently supported claim. `time` and `setup` forbid calls. Describe omissions even when a shared operation supplies the step.
- Match `replays[].path` to the retained trace hash. Give the contract run, test, callers in order and matching assertion. Record independent tests in [reviews.json](#reviews). See [Open search](../../methods/open-search.md).

## Properties and Arguments

| Record | Required fields | Other fields |
| --- | --- | --- |
| `property` | `title` (`sentence`), `statement`, `standing` (`description` or `conjecture` or `expectation` or `proposal` or `requirement`), `scope`, `origin` (`origin`) | `adopted` (`adoption`), `see` (`linkTo[+]`) |
| `origin` | `source`, `relation` (`independent` or `implementation` or `unknown`), `basis` |  |
| `adoption` | `name`, `source` |  |
| `linkTo` | `address` (`address`), `label` |  |
| `assumption` | `title` (`sentence`), `statement` |  |
| `arguments` | `arguments` (`argument[+]`) |  |
| `argument` | `id` (`slug`), `conclusion` (`conclusion`), `role` (`supports` or `challenges` or `qualifies`), `evidence` (`claimOrEvidence[!]`), `assumptions` (`localAssumption[]`), `reasoning`, `limit` | `result` (`holds` or `violated` or `open`), `scenario` (`scenario`) |
| `localAssumption` | `id` (`slug`), `kind` (`restriction` or `external` or `provider` or `measurement` or `open`), `statement` | `shared` (`assumptionAddress`), `source` (`conditionAddress`), `basis` |
| `scenario` | `title`, `outcome` (`breaks` or `blocked` or `conditional`), `steps` (`text[+]`), `result` | `remedy` |

A property's stem names it. Record whose expectation it is, its full scope and the origin's relation to the implementation. A property with standing `requirement` needs `adopted` with the deciding body and source. `see` helps navigation.

For a claim conclusion, cite claims by full address, including claims from other dossiers. Direct evidence addresses must belong to the dossier making the case. Omit `result` and `scenario`. For a property conclusion, cite **claims only** and supply **both** fields when supporting or challenging it. A qualifying argument may omit both and never decides a property. The scenario's `result` tells how a case ends. The argument's `result` proposes an answer for the whole property.

Keep the precise assumption local even if `shared` names a common statement. A `provider` or `measurement` needs a source. A requirement as `provider` has to hold. As `measurement` it can also fail, because the statement then says what was found, and another count asks for a new judgment. A `conditionAddress` can name a claim, run, proof, calculation, reading or requirement. Keep evidence in reasoning order. Reject circular support. Only a current, reviewed argument covering the entire statement can decide it. Unanswered objections and needed open assumptions block `holds`. See [Properties](../../methods/properties.md).

## Readings

| Record | Required fields | Other fields |
| --- | --- | --- |
| `reading` | `id` (`key`), `kind` (`observed` or `simulated`), `networks` (`readingBlocks`), `files` (`source[!]`), `contracts` (`{account to authorityContract}`), `holders` (`holding[]`), `complete` (`completeness[]`), `no` (`holding[]`), `values` (`value[]`), `accounts` (`{account to accountDetail}`) | `base` (`readingAddress`), `plan` (`path`), `calls` (`plannedCall[+]`), `receipts` (`path[!]`), `omissions` (`text[]`) |
| `block` | `block` (`count`), `hash` (`blockHash`), `time` (`time`) |  |
| `holding` | `right` (`authorityMember`), `on` (`account`), `who` (`account`) | `per` |
| `completeness` | `right` (`authorityMember`), `on` (`account`), `how` | `per` |
| `value` | `setting` (`authorityMember`), `on` (`account`), `value` (`scalar`) | `per` |
| `accountDetail` | `kind` (`key` or `safe` or `contract` or `outside`) | `needs` (`positive`), `owners` (`account[!]`), `modules` (`account[*]`), `guard` (`account`) |
| `plannedCall` | `from` (`account`), `to` (`account`), `data` (`rawBytes`), `value` (`money`) |  |

Match `id` to the filename. `readingBlocks` maps each included network to one block. A network starts with a lowercase letter and uses lowercase letters, digits and hyphens. An `onChain` identifier keeps native case, except Ethereum-style addresses use `0x` and 40 lowercase hex digits. An `account` adds the network, as in `ethereum:0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b`. Every account's network must be present.

Keep raw answers and derivations in acquisition order. Bind `on` to the right contract version. Sort by right or setting, instance and index, then holder if present. Supply `per` exactly when the definition has an index. Qualify single account indexes and address values by network. Keep a compound index together, as in `TYPE/account`. Its final part may name an account. Keep zero and false. Reject duplicate values, repeated holders and contradictory answers.

Some contracts give a right to everybody, often by naming the zero address. Write that holder as `<network>:anybody`. Answers then say “Anybody”. Check in the code that zero really means everybody.

`no` records explicit negatives. `complete` explains how all holders were covered for that exact key. Only absence from a complete list or an explicit negative establishes a no. Omit unknown classifications.

Only a Safe has `owners`, `needs`, `modules` or `guard`. It needs both the owners and the threshold. Preserve distinct owners in returned order. The threshold cannot exceed their count. List every enabled module. Use `[]` if the check found none. Omit `modules` if nobody checked. A module can act without owner signatures. Record a guard by account only. Keep both modules and guard on the Safe's network.

A reading that comes from no plan is `observed`, also for an invented deployment as in the pool. Give an invented network a name that nobody takes for a real one. Only a simulated reading takes the five other fields. All five are required. Keep the observed base's checkpoints, the exact plan and one native receipt per ordered call. `data` is `0x` followed by pairs of lowercase hex digits. `value` is an unsigned decimal string of raw native units without redundant leading zeros. State all omissions. Confirm execution later with a separate observed reading.

## Setup Requirements

| Record | Required fields | Other fields |
| --- | --- | --- |
| `requirement` | `id` (`slug`), `says`, `protects`, `property` (`propertyAddress`), `ask` (`callable`), `for` |  |

Match `id` to the filename. `property` identifies the expectation protected. `for` names the expected population. `ask` names a file directly in `dossiers/` and an object that it exports, for example `requirements.mjs#twoKeys` in the teaching pool. The object supplies two functions.

1. `cases({authority, deployments})` gets the owner-indexed inventories without holders. Return `{expected, complete, missing}`. Give distinct keys in case order. Sort missing descriptions by network and case.
2. `test(key, reading, ask)` returns `{result, note}` once per expected key. `ask("who", "controls/Pool.limit", {on, per})` gives the answer of [dossier ask](ask.md) with its rows and with what stays `unknown`. So a test can say that only the agreed people decide. Keep missing answers as `not read`. Reject duplicate and extra keys. Check completeness and owners separately from the function's answer. The reading is locked. A test that tries to change it fails.

A receipt covers the file that `ask` names with every local file that it imports. Most projects need one file. Give a requirement a file of its own if its data changes often, such as numbers from a rule book. Then a new version leaves the other receipts current. Import the data that a test needs, for example `import agreed from "./agreed.json" with {type:"json"}`. A file that the code opens in another way goes unnoticed when it changes.

Use the [case key](#receipts) even when a join fails. Any known failure wins. Otherwise zero cases, missing networks, incomplete lists, unknown owners or unread cases give `not read`. Only complete coverage with every case passing gives `holds`. Compare the union of both expected populations across a change.

## Shared Operations and Guidance

| Record | Required fields | Other fields |
| --- | --- | --- |
| `component` | `title` (`sentence`), `source` (`path`), `purpose`, `operations` (`operation[+]`) | `type` (`spockName`), `state` (`{symbol to text}`), `omits` (`omission[+]`) |
| `operation` | `name` (`symbol`), `title`, `effect` | `condition`, `refusal`, `calls` (`text[!]`), `claims` (`claimAddress[!]`), `steps` (`substep[+]`) |
| `substep` | `title` | `detail`, `via` (`operationAddress`) |
| `omission` | `calls` (`text[!]`), `reason` |  |
| `guidance` | `kind` (`term` or `unit` or `authority` or `time` or `evidence` or `modeling` or `convention`), `title` (`sentence`), `summary`, `owner`, `scope`, `guidance` (`text[+]`), `limits` (`text[]`), `review_when` (`text[+]`), `sources` (`citation[*]`), `references` (`address[*]`) |  |

The stem names each file. Match an operation to its native receiver and declaration. Give `calls` and `claims` together. One claim can cover several functions. Pair them precisely on each search step. Order substeps by execution. Reject loops through `via`. Give each group of omitted calls its reason.

Guidance records a convention, its owner, scope, exceptions and when to revisit it. It can affect the interpretation of a claim. It cannot establish the claim by itself.

## Receipts

| Record | Required fields | Other fields |
| --- | --- | --- |
| `receipt` | `subject` (`receiptSubject`), `time` (`time`), `tools` (`tool[+]`), `options` (`text[]`), `inputs` (`dependency[+]`), `outputs` (`artifact[]`), `outcome` (`finished` or `unfinished` or `failed` or `unavailable`), `note` | `proof` (`proofResult`), `targets` (`targetResult[+]`), `rules` (`ruleResult[+]`), `sanity` (`testResult[+]`), `setup` (`setupResult`) |
| `tool` | `name`, `version` |  |
| `dependency` | `kind` (`record` or `file`), `name` (`address or source`), `hash` (`hash`) |  |
| `artifact` | `path` (`path`), `hash` (`hash`) |  |
| `proofResult` | `module` (`leanName`), `declaration` (`leanName`), `type`, `axioms` (`text[*]`) |  |
| `targetResult` | `id` (`slug`), `states` (`count`), `complete` (`boolean`), `reached` (`boolean`), `paths` (`witness[]`) |  |
| `witness` | `trace` (`artifact`), `steps` (`count`) |  |
| `ruleResult` | `name` (`symbol`), `result` (`verified` or `violated` or `inconclusive` or `missing`), `methods` (`testResult[]`) |  |
| `testResult` | `name`, `result` (`passed` or `failed` or `inconclusive` or `missing`) |  |
| `setupResult` | `reading` (`readingAddress`), `complete` (`boolean`), `missing` (`text[]`), `cases` (`caseResult[]`) |  |
| `caseResult` | `key` (`caseKey`), `result` (`holds` or `fails` or `not read`), `note` |  |
| `caseKey` | `on` (`account`), `item` (`authorityMember`) | `per`, `subject` |

The owner keeps one file per operation, such as `receipts/run-exercise.json` or `receipts/search-funded.json`. A requirement keeps one per reading, such as `dossiers/receipts/requirement-two-keys@today.json`. Each save replaces the file even on failure. Git keeps the history. Only search paths and prover reports with their inputs need `receipts/data/<stem>/`.

A `receiptSubject` names a run, calculation, proof, search, prover **project** or requirement. Execution outcome and findings are separate. A run or calculation pins the bytes at its declared `output`. A proof adds `proof`, a search `targets`, a project `rules` and `sanity`, and a requirement `setup`. Omit result fields of other kinds. Partial attempts may keep partial detail.

Keep targets and declarations in their listed order. A reached target keeps only its shortest path. An unreached target has none. Count steps after the initial state. A witness can establish possibility before completion. Exclusion needs exhaustion. For setup, sort distinct `(on, item, per, subject)` keys by network, deployment, member, index and subject. Missing optional fields have distinct markers.

List the subject first, then every transitive input sorted by kind and name. A requirement, and a command that starts `dossier`, can rest on any authority record. Their receipts name all of them as one input, `authority`, together with the deployments and the cited code. A record dependency names an address. A file dependency names a source. Hash exact file bytes and RFC 8785 canonical JSON for the addressed record. For search execution exclude `replays`. Include used pins, imports, helpers, settings, tool versions and options. Check output bytes too. A missing unpinned input or a changed dependency withdraws the affected answer.

## Reviews

Each dossier keeps one `reviews.json`. The workspace uses `dossiers/reviews.json` for shared subjects. An argument belongs to the dossier that makes it. Each map has one entry per address in ascending order. Omit unused maps. Git keeps the history.

| Record | Required fields | Other fields |
| --- | --- | --- |
| `reviews` | At least one map | `read` (subject to review), `attacked` (search to attack) |
| `review` | `judgment` (`accept` or `object`), `as` (`author` or `reader`), `time`, `words` (hash), `below` (name to hash) | `because` can be omitted only for an accepted claim without an objection |
| `attack` | `time`, `prior`, `runs` (`runAddress[!]`), `found`, `words` (hash) | |

A review hashes the subject record in `words`. For a run, calculation or proof, this omits the `tools` list. Only the receipt pins that list and the bytes of those programs. Each entry of `below` hashes one direct input. For evidence, compare its files with the latest receipt. For a claim, compare the cited words. For an argument, compare its citations, assumptions and conclusion. The subject includes any local assumptions. A property is never signed.

| Cited subject | Words the reader compares |
| --- | --- |
| Run, calculation or proof | `title`, `shows`, `assumptions`, `limits` |
| Search | `title`, `question`, `looks_for`, `bounds`, `start.description` |
| Rule | Its title and the project's assumptions and limits |
| Claim | `statement`, `when`, `exception`, `gap` |
| Shared assumption, requirement or property | `statement`, `says`, or `statement` and `scope`, respectively |
| Reading | The hash of the reading file |

An independent test uses the search record without `replays` for its `words`. Give the material seen beforehand, contract runs and findings. [Sign](sign.md) shows what the code covers. The code stays out of the file. A new judgment must answer any objection in `because`. Never edit a receipt, review or digest by hand.
