import { existsSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { dirname, posix, resolve } from "node:path";
import { json, pretty, read, resolveFile, write } from "./files.ts";
import { selectModules } from "./conditions.ts";
import { readDossier } from "./owner.ts";
import { investigation, sourceRef } from "./schema.ts";
import { collectionFor, configuration, workspaceFile } from "./layout.ts";
import { pinnedLicenses, resolveSource, sourcesFile } from "./sources.ts";
import { evidencePath, evidenceFiles } from "./evidence.ts";
import { reviewFile } from "./guidance.ts";
import { recordPath } from "./assessment.ts";
import { catalogAt, load, receiptPath } from "./workspace.ts";
import type { Workspace } from "./workspace.ts";

// Build a normal workspace with just the participating checks. Never replace an
// earlier decision, include a withdrawn finding, or export a generated spec.
export function freeze(ws: Workspace, id: string, out: string): string {
  const study = ws.catalog.investigations.find(i => i.id === id);
  if (!study) throw new Error("Unknown investigation: " + id);
  if (!study.comparison) throw new Error("Need current conclusive results and any outstanding assessments");
  const target = resolve(out);
  if (existsSync(target)) throw new Error("Output already exists: " + target);
  const tmp = mkdtempSync(dirname(target) + "/.freeze-");
  try {
    const roots = configuration(ws.root);
    const original = ws.locations.get("investigations/" + id)!;
    // Every new bundle has a workspace boundary. Only standalone metadata
    // moves into the central collection. Cited inputs stay at their paths.
    const studyPath = roots ? original : "dossiers/" + original;
    const comparison = investigation(json(read(ws.root, original), original));
    if (comparison.conclusion?.comparison !== study.comparison) delete comparison.conclusion;
    write(tmp, studyPath, pretty(comparison));
    const rows = [...study.references, ...study.checks];
    const files = new Set<string>();
    const cite = (ref: string) => {
      const { path } = sourceRef(ref);
      files.add(path);
      const license = dirname(path) + "/LICENSE";
      if (!path.startsWith("@") && dirname(path) !== "." && existsSync(resolveFile(ws.root, license))) files.add(license);
    };
    const copyRecord = (file: string) => write(tmp, roots || file.startsWith("dossiers/") ? file : "dossiers/" + file, read(ws.root, file));
    for (const g of catalogAt(ws, "investigations/" + id).guidance ?? []) {
      const entry = ws.locations.get("guidance/" + g.id)!;
      copyRecord(entry);
      copyRecord(reviewFile(entry));
      for (const ref of g.sources) cite(ref);
    }
    const used = new Set(study.references.map(c => c.address));
    const owners = new Set(study.references.map(c => c.address.split("/")[0]));
    const facts = catalogAt(ws, "investigations/" + id).evidence ?? [];
    for (const f of facts) {
      owners.add(f.owner);
      copyRecord(evidencePath(f));
      for (const file of evidenceFiles(f)) files.add(file);
    }
    // Independent investigations can name a deployment without a baseline.
    for (const row of rows) for (const installation of row.deploymentOwners ?? []) owners.add(installation.dossier);
    // Preserve physical paths for every repository-relative input. Only name
    // the concrete collections that participate in this comparison.
    const manifests = [studyPath, ...[...owners].map(owner => ws.locations.get(owner)!)];
    const collections = new Set(manifests.map(path => collectionFor(roots ?? ["dossiers"], posix.dirname(posix.dirname(path)))));
    collections.delete("dossiers");
    write(tmp, workspaceFile, pretty({ version: 1, collections: [...collections].sort() }));
    for (const owner of owners) {
      const manifest = ws.locations.get(owner)!;
      const d = readDossier(ws.root,manifest);
      if (d.facts) d.facts = d.facts.filter(f => facts.some(v => v.owner === owner && v.id === f.id));
      if (d.deploymentFiles) {
        const selected = new Set(rows.flatMap(c => ws.plans.get(c.address)!.deploymentIds ?? []));
        for (const [name, file] of Object.entries(d.deploymentFiles)) {
          if (selected.has(name)) files.add(file);
          else delete d.deploymentFiles[name];
        }
      }
      if (!study.references.some(c => c.address.startsWith(owner + "/"))) delete d.guidance;
      for (const m of d.modules) {
        for (const b of m.behaviors) {
          // The handoff selects checks. Do not carry unselected proposition
          // citations, examples or verification projects into the comparison.
          delete b.propositions;
          delete b.example;
          b.checks = b.checks.filter(c => used.has([owner, m.id, b.id, c.id].join("/")));
        }
        m.behaviors = m.behaviors.filter(b => b.checks.length);
      }
      const modules = d.modules.filter(m => m.behaviors.length);
      write(tmp, manifest, pretty(selectModules(d, modules)));
    }
    for (const row of rows) {
      const plan = ws.plans.get(row.address)!;
      copyRecord(receiptPath(row.address, plan.manifest));
      if (row.applicability.status === "linked") copyRecord(recordPath(row.address, "assessments", plan.manifest));
      for (const ref of plan.sources) cite(ref);
      for (const file of plan.files.keys()) files.add(file);
      for (const file of [...row.evidence ?? [], ...row.implementationEvidence ?? []]) files.add(file);
      if (row.snapshot) files.add(row.snapshot);
      if (row.mapping) files.add(row.mapping);
      if (row.startTrace) files.add(row.startTrace);
    }
    // A selected manifest in the bundle describes only this comparison. It
    // cannot also stand in for a byte-for-byte citation of the original file.
    const records = new Set([...ws.locations.values(), studyPath, workspaceFile]);
    // Archive selected pinned files under a non-cache checkout. The physical
    // location may change, while repository, commit, path and SHA-256 may not.
    const pins: Record<string, { repository: string; commit: string; checkout: string; files: Record<string, string> }> = Object.create(null);
    for (const file of files) {
      if (file.startsWith("@")) {
        const { pin, text } = resolveSource(ws.root, file);
        if (!pin) throw new Error("Missing source identity: " + file);
        const record = pins[pin.id] ??= { repository: pin.repository, commit: pin.commit,
          checkout: "archived-sources/" + pin.id, files: Object.create(null) };
        // Set iteration also visits newly selected notices once, with the same
        // identity and checksum validation as every other archived pin.
        for (const license of pinnedLicenses(ws.root, pin)) files.add(license);
        record.files[pin.path] = pin.sha256;
        write(tmp, record.checkout + "/" + pin.path, text);
        continue;
      }
      if (records.has(file) || file === sourcesFile) {
        throw new Error("Cannot freeze a workspace record as cited evidence: " + file +
          ". Cite an independent host source or a preserved copy outside the collections and review the affected work.");
      }
      write(tmp, file, read(ws.root, file));
    }
    if (Object.keys(pins).length) write(tmp, sourcesFile, pretty({ version: 1, sources: pins }));
    const copy = load(tmp);
    const saved = copy.catalog.investigations[0];
    if (copy.catalog.investigations.length !== 1 || saved.id !== study.id || copy.catalog.dossiers.length !== owners.size ||
        saved.comparison !== study.comparison || saved.conclusion !== study.conclusion ||
        copy.views.size !== rows.length || rows.some(r => pretty(r.result) !== pretty(copy.views.get(r.address)?.result))) {
      throw new Error("Could not reproduce the saved comparison from the copied inputs.");
    }
    renameSync(tmp, target);
    return target;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
