---
name: build
description: Write the introductions and the reading order of the optional Dossier site, then build it. Use when somebody wants to share the dossiers as a website or asks for a friendlier first page.
---

# What Does a Newcomer Need to Read First?

The site works without you. `dossier build` arranges the records and lists the parts that somebody could still write. Your job is those parts. The records stay as they are.

1. Run `dossier build` once. It names the list, `dossiers/.build/parts.json`.
2. Choose the parts. If the user asked for some dossiers only, go straight to step 3 and leave the order as it is. For a whole site begin with `dossier build --part outline`. Group behaviors by what a reader wants to know and give a topic the title of a task or a question. The other parts follow the outline.
3. Run `dossier build --part <part or dossier>`. It gives the records with every claim and its state, the properties that rest on them, what to write, where it appears and a file to start from. Read all of it.
4. Write the ordinary case first, then the condition that changes it. Link the claims behind it, as in `[no order clears the debt](pool/claims/payment/claims/full)`. Copy the `basis` along. It says which state of the records you have read.
5. Run the same command again. It checks the links, the fields and whether the records have changed. Only you can check the sentences. Compare each one with the claim that it links. When every part is right, run `dossier build` and open the site. Follow one link from each part that you wrote.

Say no more than the claims say.

- **An open claim** is a question. Say what the records claim, that it is open and why, as in “The records say no, but nobody has run the calculation yet.” The site marks a link to an open record, also after your text was written. Do not run evidence for the site. If a `dossier run` would settle the claim, tell the user which.
- **A claim that stands** has current evidence. That is enough for an introduction. Tell the user if no second reader has read it.
- **A property** often answers what a newcomer asks. If it does not hold, say so.
- **A value from a chain** belongs in `facts` with its block and time. Take it from a reading or a file that the evidence cites, scaled as the record or the code says. If a claim already states the value, link the claim.
- **No answer in the records** means no sentence. Leave out who the project is for, or what a term means, if nothing says it. Tell the user what a newcomer will miss. A README can give a name. It is no evidence.

If your browser refuses a file from disk, serve the folder `site` with any static server and stop it afterwards.

Report the parts you wrote, the ones you left, what is open and where the site is. The pages show cited source lines, so ask whether those may be published. The folder ignores itself in Git. Only change its `.gitignore`, publish the site or copy it elsewhere when the user asks. See [build](../../docs/reference/build.md) for the files.
