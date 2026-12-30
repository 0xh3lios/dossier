# How do I ask for a fresh reading?

Start with changed comparisons, then the claims behind a property. Draw a small sample of past readings last. From the project root, try one of these.

```sh
dossier packet pool --unread --out packets --key private/round.json
dossier packet properties/withdrawal-capacity --out cases --key private/cases.json
dossier packet --sample 20 --out sample --key private/sample.json
```

- Name subjects, pages, sections or dossiers. A property selects its arguments and the claims they cite. A rule selects its project. Claims, arguments and evidence go into separate packets.
- `--unread` selects subjects without a current acceptance by a reader. Without addresses it covers the workspace. `--sample n` draws up to `n` current readings at random without replacement. Use both to add a sample to the unread subjects.
- `--size n` sets the maximum number of subjects per packet. The default is 22. The command starts another packet near 12,000 words. Pages stay together when they fit. A single subject can run longer to keep its cited lines. Use an empty folder and a new key file outside it. Relative paths start at the workspace root.

A claim keeps its conditions, citations and the limits of its evidence. Named tests, local assertion helpers, rules and directly cited lines keep their full ranges. Overlapping lines point back to the first excerpt. A page names whole files and lists longer background ranges separately. When a citation gives no exact place, the packet previews at most two files and names the rest.

Give one Markdown file to a person or agent who has never seen the text. Keep the key and the workspace to yourself. Supply missing or cut lines on request. A citation that names its test in `at`, such as `Pool.t.sol · testRefusal`, shows exactly that test. Otherwise the packet suggests one that shares words with the citation. Check that it really tests the claim.

Each packet of five or more claims changes one statement. Check the original and changed words in the key against the lines. Discard an unfair change and make a fresh packet. If no supported statement can be reversed, choose another group.

[Preview the answers](sign.md) with `--key`. Ask a second reader to check each objection against the evidence. Correct the text or explain what the first reader missed. Send the original of each changed claim to a fresh reader. Read a subject again when it or its direct inputs change.
