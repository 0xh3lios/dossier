import { existsSync } from "node:fs";
import { posix } from "node:path";
import { digest, json, pretty, read, replace, resolveFile } from "./files.ts";
import { modelAddress, modelPath } from "./structure.ts";
import { foundation, inspectLean, Unavailable } from "./lean.ts";
import type { Catalog, EvidenceRecord, EvidenceReceipt, EvidenceView, Support } from "./types.ts";

export type EvidencePlan = {
  record: EvidenceRecord;
  files: Map<string,string>;
  inputs: Record<string,string>;
  problems: string[];
  view: EvidenceView;
};

export function evidencePath(view: EvidenceView) {
  return posix.dirname(view.manifest) + "/results/evidence/" + view.id + ".json";
}

export function evidenceFiles(f: EvidenceRecord) {
  return f.kind === "theorem" ? f.files : [...f.files, f.output];
}

export function supported(v: EvidenceView) {
  return v.status === "proved" || v.status === "executed" || v.status === "calculated";
}

const positive = { theorem: "proved", execution: "executed", calculation: "calculated" } as const;

function valid(f: EvidenceRecord, receipt: EvidenceReceipt, recordDigest: string) {
  if (!receipt.inputs || !receipt.recordedAt || !receipt.basis.trim()) return false;
  if (receipt.status === "failed" || receipt.status === "unavailable") return true;
  if (receipt.status !== positive[f.kind]) return false;
  if (f.kind !== "theorem") return !receipt.proof;
  const p = receipt.proof;
  // Keep the old declaration readable after a rename. A changed record
  // makes this receipt stale before it can supply support.
  return p && p.type.trim() && p.version && p.toolchain && p.declaration.trim() && p.module.trim() &&
    (receipt.inputs["@record"] !== recordDigest || (p.declaration === f.declaration && p.module === f.module)) &&
    Array.isArray(p.axioms) && p.axioms.every(a => foundation.includes(a));
}

export function prepareEvidence(root: string, owner: string, manifest: string, record: EvidenceRecord): EvidencePlan {
  const address = "evidence/" + owner + "/" + record.id;
  const inputs: Record<string,string> = { "@record": digest(record) };
  const files = new Map<string,string>();
  const problems: string[] = [];
  for (const file of evidenceFiles(record)) {
    try {
      const data = read(root, file);
      if (!data.trim()) throw new Error("Empty file");
      files.set(file, data);
      inputs[file] = digest(data);
    } catch (error) { problems.push(file + " · " + String(error)); }
  }
  const view: EvidenceView = { ...record, owner, manifest, address, status: "open", changed: [...problems], usedBy: [] };
  const path = evidencePath(view);
  try {
    if (existsSync(resolveFile(root, path))) {
      const {receipt, checksum} = json(read(root, path), path) as {receipt: EvidenceReceipt; checksum: string};
      if (!receipt || receipt.address !== address || digest(receipt) !== checksum || !valid(record, receipt, inputs["@record"])) {
        throw new Error("Invalid evidence receipt " + path);
      }
      view.receipt = receipt;
      view.status = receipt.status;
      for (const k of new Set([...Object.keys(receipt.inputs), ...Object.keys(inputs)])) {
        if (receipt.inputs[k] !== inputs[k]) view.changed.push(k);
      }
    }
  } catch (e) { view.changed.push(String(e)); }
  if (view.changed.length) view.status = view.receipt ? "stale" : "unavailable";
  return {record, view, problems, inputs, files};
}

// Host commands remain with the host. An attestation records the caller's
// review of concrete output. Only Lean gets a native declaration inspection.
export function saveEvidence(root: string, plan: EvidencePlan, action: "prove" | "attest", basis?: string, failed = false) {
  const { record, inputs, view, files, problems } = plan;
  if ((action === "prove") !== (record.kind === "theorem")) throw new Error("Use prove for a theorem and attest for a host exercise");
  if (action === "attest" && !basis?.trim()) throw new Error("Describe the observed host outcome and limits with --basis");
  const receipt: EvidenceReceipt = { address:view.address, inputs, recordedAt:new Date().toISOString(),
    status: failed ? "failed" : positive[record.kind], basis: basis ?? "Lean checked the named theorem and reported its type and axioms." };
  if (problems.length) {
    receipt.status = "unavailable";
    receipt.basis = problems.join("\n");
  } else if (record.kind === "theorem") {
    try {
      receipt.proof = inspectLean(record, files);
      const extra = receipt.proof.axioms.filter(a => !foundation.includes(a));
      if (extra.length) throw new Error("Unsupported axioms: " + extra.join(", "));
    } catch (e) {
      receipt.status = e instanceof Unavailable ? "unavailable" : "failed";
      receipt.basis = String(e);
    }
  }
  replace(root, evidencePath(view), pretty({receipt, checksum:digest(receipt)}));
}

export function useEvidence(plans: Map<string,EvidencePlan>, address: string, links?: Support[]) {
  const inputs: Record<string,string> = {};
  const problems: string[] = [];
  for (const link of links ?? []) {
    const view = plans.get(link.record)?.view;
    if (view && !view.usedBy.includes(address)) view.usedBy.push(address);
    if (!view || !supported(view)) problems.push(link.record + " · " + (view?.status ?? "missing"));
    if (view?.receipt) {
      const {recordedAt, ...result} = view.receipt;
      inputs[link.record] = digest({link, result});
    }
  }
  return {inputs, problems};
}

export function forScope(catalog: Catalog, selected: Catalog, selector?: string): Catalog {
  const addresses = new Set<string>();
  if (selector && modelPath(selector)) {
    for (const d of selected.dossiers) for (const c of d.models?.components ?? [])
      for (const op of c.operations) addresses.add(modelAddress(d.id,"components",c.id)+"/"+op.name);
  }
  for (const d of selected.dossiers) for (const m of d.modules) for (const b of m.behaviors) {
    if (b.support?.length) addresses.add(b.address);
    for (const p of b.propositions ?? []) addresses.add(b.address + "/propositions/" + p.id);
    for (const c of b.checks) addresses.add(c.address);
  }
  for (const i of selected.investigations) {
    addresses.add("investigations/" + i.id);
    for (const c of [...i.references, ...i.checks]) addresses.add(c.address);
  }
  const evidence = catalog.evidence?.filter(v => v.owner === selector || v.usedBy.some(a => addresses.has(a)));
  return evidence?.length ? {...selected, evidence} : selected;
}

export function evidenceText(v: EvidenceView) {
  const p = v.receipt?.proof;
  return [v.address + "  " + v.status + "  " + v.title, v.statement,
    ...v.assumptions.map(a => "  Assumes  " + a),
    ...v.limits.map(a => "  Limit  " + a),
    v.kind === "theorem" ? "Lean  " + v.declaration + "  " + v.project + "/" + v.module.replaceAll(".", "/") + ".lean" : v.method + " · " + v.output,
    ...v.changed.map(a => "  Changed  " + a),
    v.receipt && (v.status === "stale" ? "Previous receipt" : "Saved receipt") + "  " + v.receipt.status + "  " + v.receipt.recordedAt,
    ...p ? [p.module + " · " + p.declaration, p.type, p.toolchain + "  Axioms  " + (p.axioms.join(", ") || "none")] : [],
    v.receipt?.basis, ...v.usedBy.map(a => "  Used by  " + a),
  ].filter(Boolean).join("\n");
}
