---
name: author
description: Write or extend Dossier behaviors, claims, properties, arguments and contract authority. Choose and develop evidence for a new question, including tests, prover rules, searches and proofs.
---

# How Do I Write an Answer Someone Can Check?

See how this project works before you write. `dossier guide` lists its workflows in `dossiers/handbook` and what is still open there. If they are missing, lay them out and fill them in with [Handbook](../../methods/handbook.md).

Start with the decision and a case that would change it. For an independent account of intent, read the agreed sources first and preserve your interpretation before opening code or saved answers. Otherwise use `dossier find <words>` and `dossier read <address>` to locate the owner. For a new project see [new](../../docs/reference/new.md).

1. Trace the pinned entry point, caller, units, writes and refusal. For a whole dossier, compare the outline with the public interface, inherited calls and decisions made by other contracts. List omissions.
2. Write one behavior with a statement for its title. Separate claims that could fail independently. State each deciding condition beside its claim.
3. Open [Evidence](../../methods/evidence.md) to choose a test, rule, search, calculation or proof. Cite the exact result and what it shows. Give missing support a concrete `gap`.
4. Put rights in [Authority](../../methods/authority.md). Put a user's expectation and the case for it in [Properties](../../methods/properties.md).

Use `dossier verify <address>` after edits. Read the claim by itself. Add a line to the workflow if it would have led you wrong. Report what you ran, what you saved and what remains open. Distinguish evidence that stands from a comparison by a reader.
