import { isDeepStrictEqual } from "node:util";
import type { Catalog, CheckView } from "./types.ts";

type Role = {
  role: "standing" | "baseline" | "reference" | "local";
  investigation?: string;
  alternatives?: { group: string; change: string }[];
};
type Entry = {
  check: CheckView;
  roles: Role[];
  behavior?: string;
  sources?: string[];
  assumptions: string[];
  limitations: string[];
};

// A baseline remains a standing check even when several inquiries cite it.
// Group by authored selection. Staged models can all be named dossier_snapshot.
function entries(catalog: Catalog) {
  const rows = new Map<string, Entry>();
  for (const d of catalog.dossiers) for (const m of d.modules) for (const b of m.behaviors) {
    for (const check of b.checks) rows.set(check.address, {
      check, behavior: b.address, sources: b.sources, roles: [{role: "standing"}],
      assumptions: b.assumptions ?? [], limitations: [...d.limitations ?? [], ...b.limitations ?? []],
    });
  }
  for (const study of catalog.investigations) {
    const investigation = "investigations/" + study.id;
    const sources = [...new Set(study.references.flatMap(c => rows.get(c.address)?.sources ?? []))];
    for (const check of [...study.references, ...study.checks]) {
      const local = check.address.startsWith(investigation + "/");
      const ref = local ? check.id : check.address;
      const alternatives = study.groups?.flatMap(group => group.alternatives
        .filter(a => a.check === ref).map(a => ({group: group.id, change: a.change})));
      const row: Entry = rows.get(check.address) ?? {
        check, roles: [], sources: local ? sources : undefined, assumptions: local ? study.assumptions ?? [] : [],
        limitations: local ? study.limitations ?? [] : [],
      };
      row.roles.push({ role: local ? "local" : ref === study.baseline ? "baseline" : "reference",
        investigation, alternatives: alternatives?.length ? alternatives : undefined });
      rows.set(check.address, row);
    }
  }
  return rows;
}

function usage({check, roles, behavior, assumptions, limitations}: Entry) {
  const {address, title, intent, boundary, mode = "check", snapshot, mapping, startTrace, trace,
    bind, start, freshness, result, applicability} = check;
  const current = freshness === "current" ? result : undefined;
  const native = current?.native;
  return {
    address, roles, behavior, title, intent, boundary, mode, assumptions: [...assumptions, ...check.assumptions ?? []],
    limitations, maxStates: mode === "prove" ? undefined : check.maxStates ?? 100_000,
    snapshot, asOf: check.observation?.asOf, mapping, startTrace, trace, bind, start,
    status: current?.status ?? freshness, applicability: applicability.status, support:check.support, reasoning:applicability.reasoning?.status,
    implementation: applicability.implementation?.status, operation: applicability.operation?.status,
    details: !native ? "unavailable" : native.truncated ? "truncated" : "available",
    native: native && {
      init: native.init, next: native.next, terminal: native.terminal, deadlock: native.deadlock,
      fields: native.fields, constants: native.constants, actions: native.actions, assumptions: native.assumptions,
      properties: native.properties, predicates: native.predicates,
    },
  };
}

export function models(catalog: Catalog) {
  const groups = new Map<string, {
    spec: string; extension?: string; model: string; uses: ReturnType<typeof usage>[];
  }>();
  for (const row of entries(catalog).values()) {
    const {spec, extension, model} = row.check;
    const key = JSON.stringify([spec, extension, model]);
    if (!groups.has(key)) groups.set(key, {spec, extension, model, uses: []});
    groups.get(key)!.uses.push(usage(row));
  }
  return [...groups.values()];
}

export function modelsText(data: ReturnType<typeof models>) {
  return data.flatMap(group => [
    [group.spec, group.extension].filter(Boolean).join(" + ") + "  ·  " + group.model,
    ...group.uses.flatMap(c => {
      const roles = c.roles.map(r => [r.role, r.investigation].filter(Boolean).join(" ")).join(", ");
      const n = c.native;
      return [
        "  " + [c.address, roles, c.mode, c.status, c.applicability].join("  "),
        "    " + c.title,
        c.snapshot && "    " + [c.start?.basis ?? "Snapshot", c.snapshot, c.asOf, c.start?.usage,
          c.start?.compatibility && "start replay " + c.start.compatibility].filter(Boolean).join(" · "),
        c.details !== "available" && "    Native settings " + c.details,
        n && "    " + n.init + " → " + n.next + (n.terminal ? " · terminal " + n.terminal : "") + " · deadlock " + n.deadlock,
        n?.properties.length && "    Properties  " + n.properties.map(p => p.kind + " " + p.name).join(", "),
        n?.actions.length && "    Actions  " + n.actions.map(a => a.name).join(", "),
        n?.assumptions.length && "    Model assumptions  " + n.assumptions.join(", "),
        n?.constants.length && "    Constants  " + n.constants.map(k => k.name + "=" + (k.value ?? "?")).join(", "),
        c.start?.defaults.length && "    Unbound  " + c.start.defaults.join(", "),
        c.boundary && "    " + c.boundary,
        ...(c.start?.issues ?? []).map(issue => "    Review  " + issue),
      ].filter(Boolean);
    }),
  ]).join("\n") || "No model uses in this selection.";
}

// Use per-name rows so a changed amount is visible beside an unchanged binding.
// No result, path or native symbol by itself establishes equivalence.
function settings(row: Entry, warnings: string[]) {
  const c = row.check;
  const u = usage(row);
  const {native, start} = u;
  if (u.details !== "available") warnings.push(c.address + " · Native settings " + u.details + " (" + c.freshness + ").");
  if (native?.constants.some(k => k.value === undefined)) warnings.push(c.address + " · Some constant values are unavailable.");
  for (const issue of start?.issues ?? []) warnings.push(c.address + " · " + issue);
  const {values, ...checkpoint} = c.observation ?? {};
  const fields = new Map<string, unknown>(Object.entries({
    spec: c.spec, extension: c.extension, model: c.model, mode: u.mode, maxStates: u.maxStates,
    snapshot: c.snapshot, checkpoint: c.observation && checkpoint, mapping: c.mapping, trace: c.trace,
    startTrace: c.startTrace, basis: start?.basis, usage: start?.usage, expectedInit: start?.expectedInit,
    compatibility: start?.compatibility, mappingAssumptions: start?.assumptions, unknowns: start?.unknowns,
    init: native?.init, next: native?.next, terminal: native?.terminal, deadlock: native?.deadlock,
    fields: native?.fields, actions: native?.actions, properties: native?.properties, predicates: native?.predicates,
    modelAssumptions: native?.assumptions, assumptions: u.assumptions, limitations: u.limitations,
    intent: u.intent, proposition: u.title, boundary: u.boundary, sources: row.sources,
    evidence: c.evidence, implementationEvidence: c.implementationEvidence,
    support: c.support, reasoning: c.applicability.reasoning?.status,
    status: u.status, applicability: u.applicability, implementation: u.implementation, operation: u.operation,
  }));
  for (const [name, key] of Object.entries(c.bind ?? {})) fields.set("bind." + name, key);
  for (const [key, value] of Object.entries(values ?? {})) fields.set("observed." + key, value);
  for (const {name, type, value} of native?.constants ?? []) fields.set("constant." + name, {type, value});
  if (c.freshness === "current") for (const [input, hash] of Object.entries(c.result?.inputs ?? {})) {
    if (input.startsWith("file:")) fields.set(input, hash);
  }
  return fields;
}

export function compare(catalog: Catalog, left: string, right: string) {
  const rows = entries(catalog);
  const warnings: string[] = [];
  const inspect = (address: string) => {
    const row = rows.get(address);
    if (!row) throw new Error("Expected an exact check address: " + address);
    return settings(row, warnings);
  };
  const a = inspect(left);
  const b = inspect(right);
  for (const study of catalog.investigations) {
    if (!study.groupIssues?.length) continue;
    const addresses = new Set([...study.references, ...study.checks].map(c => c.address));
    if (addresses.has(left) && addresses.has(right)) {
      for (const issue of study.groupIssues) warnings.push("investigations/" + study.id + " · " + issue);
    }
  }
  const differences = [...new Set([...a.keys(), ...b.keys()])].flatMap(field => {
    const l = a.get(field), r = b.get(field);
    return isDeepStrictEqual(l, r) ? [] : [{field, left: l ?? null, right: r ?? null}];
  });
  warnings.push("Matching settings alone cannot establish equal state spaces or transfer a result.");
  return {left, right, differences, warnings: [...new Set(warnings)]};
}

export function compareText(data: ReturnType<typeof compare>) {
  const display = (value: unknown) => value === null ? "—" : typeof value === "string" ? value : JSON.stringify(value);
  return [data.left + "  →  " + data.right,
    ...data.differences.map(d => "  " + d.field + "  " + display(d.left) + "  →  " + display(d.right)),
    ...data.warnings,
  ].join("\n");
}
