import { read } from "./files.ts";
import { resolveSource } from "./sources.ts";
import { relationshipKinds } from "./types.ts";
import type { RelationshipView } from "./relationships.ts";
import { kinds } from "./records.ts";
import type { SearchHit, Relation } from "./records.ts";
import { query } from "./store.ts";
import type { Catalog, CheckView, InvestigationView } from "./types.ts";
import { catalogAt, load } from "./workspace.ts";

export function readCatalog(root: string, selector?: string, focus?: string): Catalog {
  return query(root, db => {
    const catalog: Catalog = { dossiers: [], investigations: [] };
    const [first, second] = selector?.split("/") ?? [];
    // Use the same final selector as live verification. Only decode owners
    // contributing to this selection, including the investigation's context.
    const clauses = ["address GLOB 'guidance/*'"];
    if (first !== "guidance") clauses.push("address GLOB 'evidence/*'");
    const params: string[] = [];
    if (first === "investigations") {
      const study = second ? "investigations/" + second : undefined;
      clauses.push(study ? "address=?" : "address GLOB 'investigations/*'");
      clauses.push("address IN (SELECT substr(dst, 1, instr(dst, '/') - 1) FROM edges " +
        "WHERE relation IN ('baseline','uses')" + (study ? " AND src=?" : "") + ")");
      if (study) params.push(study, study);
    } else if (selector && first !== "guidance") {
      clauses.push("address=?");
      params.push(first);
    }
    const where = selector ? " WHERE " + clauses.join(" OR ") : "";
    const rows = db.prepare("SELECT * FROM owners" + where + " ORDER BY rowid").all(...params);
    const studies: (Omit<InvestigationView, "references"> & { references: string[] })[] = [];
    for (const row of rows) {
      const address = String(row.address);
      const record = JSON.parse(String(row.body));
      if (address.startsWith("investigations/")) studies.push(record);
      else if (address.startsWith("guidance/")) (catalog.guidance ??= []).push(record);
      else if (address.startsWith("evidence/")) (catalog.evidence ??= []).push(record);
      else catalog.dossiers.push(record);
    }
    if (studies.length) {
      const checks = new Map<string, CheckView>();
      for (const d of catalog.dossiers) for (const m of d.modules) for (const b of m.behaviors) {
        for (const c of b.checks) checks.set(c.address, c);
      }
      for (const study of studies) {
        const references = study.references.map(address => {
          const row = checks.get(address);
          if (!row) throw new SyntaxError("Missing indexed reference: " + address);
          return row;
        });
        catalog.investigations.push({ ...study, references });
      }
    }
    if (first === "guidance") {
      if (selector === "guidance") return catalog;
      const entry = catalog.guidance?.find(g => "guidance/" + g.id === selector);
      if (!entry) throw new Error("Unknown address: " + selector);
      return { ...catalog, guidance: [entry] };
    }
    return catalogAt({ catalog }, selector);
  }, focus);
}

// The index cannot grant read access to arbitrary paths or formerly cited files.
export function sourceDetails(root: string, path: string, focus?: string) {
  const ws = load(root, undefined, focus);
  if (!ws.sources.has(path)) return;
  // The two retained files are readable only by explicit selection.
  // Never make arbitrary generated receipts available as source inputs.
  if (ws.catalog.dossiers.some(d=>d.certora?.some(r=>path===r.inputs || path===r.report)))
    return {location:path,text:read(root,path),pin:undefined};
  return resolveSource(root,path);
}

export function readSource(root: string, path: string): string | undefined {
  return sourceDetails(root, path)?.text;
}

type Page = { limit?: number; offset?: number; focus?: string };
function page({ limit = 30, offset = 0 }: Page) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) throw new Error("Expected limit 1–200");
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("Expected a nonnegative offset");
  return [limit, offset];
}

export function search(root: string, text: string, options: Page & {kind?: string} = {}): SearchHit[] {
  const {kind} = options;
  if (kind !== undefined && !kinds.some(k => k === kind)) throw new Error("Expected kind " + kinds.join(", "));
  const bounds = page(options);
  const words = text.trim().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (!words.length && text.trim()) return [];
  const match = words.map(w => '"' + w + '"*').join(" AND ");
  return query(root, db => {
    const rows = db.prepare("SELECT r.* FROM records r" +
      (match ? " JOIN words ON words.rowid=r.rowid WHERE words MATCH ?" : " WHERE 1") +
      (kind ? " AND r.kind=?" : "") + " ORDER BY " +
      (match ? "(r.address=? COLLATE NOCASE) DESC, bm25(words, 8, 4, 2, 1), " : "") +
      "r.rowid LIMIT ? OFFSET ?").all(...(match ? [match] : []), ...(kind ? [kind] : []),
        ...(match ? [text.trim()] : []), ...bounds);
    return rows.map(row => Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null)) as SearchHit);
  }, options.focus);
}

export function relationships(root: string, participant?: string,
  options: Page & {direction?: string; kind?: string} = {}): RelationshipView[] {
  const { direction = "both", kind } = options;
  if (!["both", "in", "out"].includes(direction)) throw new Error("Expected direction in, out or both");
  if (!participant && direction !== "both") throw new Error("A direction requires a participant key");
  if (kind !== undefined && !relationshipKinds.some(k => k === kind)) throw new Error("Expected relationship kind " + relationshipKinds.join(", "));
  const bounds = page(options);
  const where: string[] = [], args: string[] = [];
  if (participant) {
    if (direction === "both") {
      where.push("(sender=? OR recipient=?)");
      args.push(participant, participant);
    } else {
      where.push(direction === "out" ? "sender=?" : "recipient=?");
      args.push(participant);
    }
  }
  if (kind) { where.push("kind=?"); args.push(kind); }
  return query(root, db => db.prepare("SELECT body FROM relationships" +
    (where.length ? " WHERE " + where.join(" AND ") : "") + " ORDER BY address LIMIT ? OFFSET ?")
    .all(...args, ...bounds).map(row => JSON.parse(String(row.body)) as RelationshipView));
}

export function related(root: string, address: string, options: Page & { direct?: boolean } = {}): Relation[] {
  const bounds = page(options);
  return query(root, db => {
    if (address.startsWith("participant:")) {
      const rows = db.prepare('SELECT src AS "from", relation, dst AS "to" FROM edges WHERE src=? OR dst=? ' +
        'ORDER BY src, relation, dst LIMIT ? OFFSET ?').all(address, address, ...bounds);
      return rows.map(row => ({ from: String(row.from), relation: String(row.relation), to: String(row.to) }));
    }
    const file = address.startsWith("file:");
    if (file ? !db.prepare("SELECT 1 FROM edges WHERE dst=?").get(address) :
      !db.prepare("SELECT 1 FROM records WHERE address=?").get(address)) throw new Error("Unknown address: " + address);
    // Only validated record IDs reach GLOB. File names always use equality.
    const subtree = address + "/*";
    const rows = db.prepare('SELECT src AS "from", relation, dst AS "to" FROM edges WHERE ' +
      (file ? "dst=?" : options.direct ? "src=? OR dst=?" : "src=? OR dst=? OR src GLOB ? OR dst GLOB ?") +
      " ORDER BY src, relation, dst LIMIT ? OFFSET ?")
      .all(...(file ? [address] : options.direct ? [address, address] : [address, address, subtree, subtree]), ...bounds);
    return rows.map(row => ({ from: String(row.from), relation: String(row.relation), to: String(row.to) }));
  }, options.focus);
}
