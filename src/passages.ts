import { existsSync } from "node:fs";
import { posix } from "node:path";
import { savedCertora } from "./certora.ts";
import { json, read, resolveFile } from "./files.ts";
import { distinct, heading, record, requireThat, slug, text } from "./schema.ts";
import type { DossierView, EvidenceView, Example, Proposition } from "./types.ts";

export function validateExample(data: unknown, ids?: Set<string>) {
  record(data, "title kind origin start columns rows" + (ids ? " propositions" : ""));
  heading(data.title, "example title");
  requireThat(["sequence","comparison","branches"].includes(text(data.kind,"example kind")), "Expected a sequence, comparison or branches");
  text(data.origin, "example origin");
  if (data.kind === "branches" || data.start !== undefined) text(data.start,"common start");
  const columns = distinct(data.columns, "column");
  requireThat(columns.length >= 2 && Array.isArray(data.rows) && data.rows.length >= 2, "An example needs two columns and two rows");
  for (const row of data.rows) {
    requireThat(Array.isArray(row) && row.length === columns.length, "Wrong number of cells in example");
    row.forEach(cell => text(cell, "example cell"));
  }
  if (ids) for (const id of distinct(data.propositions, "example proposition")) requireThat(ids.has(id), "Unknown proposition in example: " + id);
}

// Keep the argument about a result outside the inputs to the result itself.
// The authored passages are indexed and resolved against the current catalog.
export function readPassages(root: string, d: DossierView, facts: EvidenceView[], sources: Set<string>) {
  const dir = posix.dirname(d.manifest!);
  const runs = posix.join(dir,"certora/runs.json");
  const rules = new Set<string>();
  if (existsSync(resolveFile(root,runs))) {
    try {
      const data = json(read(root,runs),runs);
      record(data,"version runs");
      requireThat(data.version === 1 && Array.isArray(data.runs) && data.runs.length, "Expected Certora selections version 1");
      const names = new Set<string>();
      d.certora = data.runs.map(raw => {
        const run = savedCertora(root, raw, d.revision, sources, dir);
        requireThat(!names.has(run.id), "Duplicate Certora run " + run.id);
        names.add(run.id);
        for (const r of run.rules) rules.add(run.id + "/" + r.name);
        return run;
      });
    } catch (error) {
      throw new Error(runs + ": " + (error instanceof Error ? error.message : String(error)));
    }
  }
  for (const m of d.modules) for (const b of m.behaviors) {
    if (b.propositions === undefined && b.example === undefined) continue;
    const key = m.id + "/" + b.id;
    try {
      requireThat(Array.isArray(b.propositions) && b.propositions.length, "Expected propositions for " + key);
      const ids = new Set<string>();
      const checks = new Set(b.checks.map(c => c.id));
      b.propositions = b.propositions.map((p: unknown) => {
        record(p, "id statement when exception consequence gap uses");
        const id = slug(p.id);
        requireThat(!ids.has(id), "Duplicate proposition " + key + "/" + id);
        ids.add(id);
        heading(p.statement, "proposition");
        for (const field of ["when","exception","consequence","gap"]) if (p[field] !== undefined) text(p[field], field);
        requireThat(Array.isArray(p.uses) && (p.uses.length || p.gap), "Name the missing evidence for " + id);
        for (const u of p.uses) {
          record(u, "role basis check fact rule location");
          requireThat(["supports","challenges","assumes","illustrates"].includes(text(u.role,"role")), "Unknown role for " + id);
          text(u.basis, "evidence use");
          if (u.location !== undefined) text(u.location, "evidence location");
          requireThat(["check","rule","fact"].filter(k => k in u).length === 1, "Choose one reference per use");
          if ("check" in u) {
            const ref = slug(u.check);
            requireThat(b.checks.some(c => c.id === ref), "Unknown local check " + key + "/" + ref);
            checks.delete(ref);
          } else if ("fact" in u) {
            const ref = "evidence/" + d.id + "/" + slug(u.fact);
            const fact = facts.find(f => f.address === ref);
            requireThat(fact, "Unknown evidence " + ref);
            const address = b.address + "/propositions/" + id;
            if (!fact.usedBy.includes(address)) fact.usedBy.push(address);
          } else requireThat(rules.has(text(u.rule,"Certora selection")), "Unknown Certora selection " + u.rule);
        }
        return p as Proposition;
      });
      requireThat(!checks.size, "Unrepresented checks on " + key + ": " + [...checks].join(", "));
      if (b.example !== undefined) validateExample(b.example, ids);
    } catch (error) {
      throw new Error((m.manifest ?? d.manifest) + " · " + key + ": " + (error instanceof Error ? error.message : String(error)));
    }
  }
}
