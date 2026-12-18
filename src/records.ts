import type { DatabaseSync } from "node:sqlite";
import { passageState, ruleAddress, ruleStatus, propositionPath } from "./propositions.ts";
import { describeRelationship } from "./relationships.ts";
import { compiled, modelAddress, modelPath, symbol } from "./structure.ts";
import { conditionsByBehavior } from "./conditions.ts";
import type { CheckView } from "./types.ts";
import type { Workspace } from "./workspace.ts";

export const kinds = ["dossier", "section", "behavior", "proposition", "certora", "component", "operation", "environment", "relationship", "check", "investigation", "guidance", "theorem", "execution", "calculation"] as const;
export type SearchHit = {
  address: string; kind: typeof kinds[number]; title: string; summary: string; manifest?: string;
  status: string; scope?: string; applicability?: string; implementation?: string; operation?: string; reasoning?: string;
};
export type Relation = { from: string; relation: string; to: string };

// SQLite is a projection of one successful catalog load. Search text deliberately
// excludes native reports. Only opening a record requires its detailed evidence.
export function project(db: DatabaseSync, ws: Workspace) {
  db.exec('CREATE TABLE owners (address TEXT PRIMARY KEY, body TEXT NOT NULL);' +
    'CREATE TABLE records (address TEXT PRIMARY KEY, kind TEXT, title TEXT, summary TEXT, manifest TEXT, status TEXT, scope TEXT, applicability TEXT, implementation TEXT, operation TEXT, reasoning TEXT);' +
    'CREATE TABLE edges (src TEXT, relation TEXT, dst TEXT, PRIMARY KEY(src, relation, dst));' +
    'CREATE INDEX incoming ON edges(dst);' +
    'CREATE TABLE relationships (address TEXT PRIMARY KEY, sender TEXT, recipient TEXT, kind TEXT, body TEXT NOT NULL);' +
    'CREATE INDEX by_sender ON relationships(sender, kind);' +
    'CREATE INDEX by_recipient ON relationships(recipient, kind);' +
    'CREATE VIRTUAL TABLE words USING fts5(address, title, summary, context, tokenize="unicode61");');
  const relationship = db.prepare("INSERT INTO relationships VALUES (?,?,?,?,?)");
  const owner = db.prepare("INSERT INTO owners VALUES (?,?)");
  const row = db.prepare("INSERT INTO records VALUES (?,?,?,?,?,?,?,?,?,?,?)");
  const terms = db.prepare("INSERT INTO words(rowid,address,title,summary,context) VALUES (?,?,?,?,?)");
  const edge = db.prepare("INSERT OR IGNORE INTO edges VALUES (?,?,?)");

  function add(hit: SearchHit, context: unknown) {
    const { address, kind, title, summary, manifest, status, scope, applicability } = hit;
    const result = row.run(address, kind, title, summary, manifest ?? null, status, scope ?? null, applicability ?? null,
      hit.implementation ?? null, hit.operation ?? null, hit.reasoning ?? null);
    terms.run(result.lastInsertRowid, address, title, summary,
      [kind, manifest, status, scope, applicability, status === "review" || applicability === "review" ? "needs review" : "", JSON.stringify(context)].join(" "));
  }
  function source(address: string, ref: string) {
    edge.run(address, "source", "file:" + ref.split("#")[0]);
  }
  function check(c: CheckView, manifest: string) {
    const { address, title, result, applicability, ...context } = c;
    const status = c.freshness === "current" ? result!.status : c.freshness;
    const native = c.freshness === "current" ? result?.native : undefined;
    const symbols = native && [native.init, native.next, native.terminal, ...native.assumptions, ...native.predicates,
      ...native.properties.map(p => p.name), ...native.fields.map(f => f.name),
      ...native.actions.flatMap(a => [a.name, ...a.parameters.map(p => p.name)]),
      ...native.constants.flatMap(c => [c.name, c.value])];
    add({ address, kind: "check", title, manifest, status, scope: c.scope,
      summary: c.boundary ?? c.model, applicability: applicability.status,
      implementation: applicability.implementation?.status, operation: applicability.operation?.status, reasoning: applicability.reasoning?.status }, [context, applicability, symbols]);
    const plan = ws.plans.get(address)!;
    for (const item of c.deploymentOwners ?? []) edge.run(address, "deployment", item.dossier);
    for (const id of plan.deploymentIds ?? []) {
      for (const owner of ws.catalog.dossiers) {
        const file = owner.deploymentFiles?.[id];
        if (file && (address.startsWith(owner.id + "/") || c.deploymentOwners?.some(d => d.dossier === owner.id))) {
          edge.run(address, "input", "file:" + file);
        }
      }
    }
    for (const ref of plan.sources) source(address, ref);
    for (const file of new Set([c.spec, c.trace, c.snapshot, c.mapping, c.startTrace, c.extension, ...plan.files.keys(), ...c.evidence ?? [], ...c.implementationEvidence ?? []])) {
      if (file) edge.run(address, "input", "file:" + file);
    }
  }
  for (const d of ws.catalog.dossiers) {
    const { id, title, summary, modules, certora, models, ...context } = d;
    const manifest = ws.locations.get(id)!;
    const conditions = conditionsByBehavior(d.conditions);
    const verification = manifest.slice(0,-"dossier.json".length) + "certora/runs.json";
    for (const run of certora ?? []) for (const r of run.rules) {
      const path = ruleAddress(id,run.id,r.name);
      add({address:path,kind:"certora",title:r.title,summary:run.title + " · " + r.name,
        status:ruleStatus(run,r),manifest:verification}, [run.spec,run.version,r.kind,r.methods,r.requires]);
      edge.run(id,"verification",path);
      for (const name of r.requires ?? []) edge.run(path,"requires",ruleAddress(id,run.id,name));
      for (const file of [run.report,run.inputs,...run.files]) source(path,file);
    }
    if (models) {
      const manifest = d.manifest!.slice(0,-"dossier.json".length) + "spock/models.json";
      const addresses = new Map<number,string>();
      const component = (name:string)=>modelAddress(id,"components",name);
      for (const c of models.components) {
        const address = component(c.id);
        add({address,kind:"component",title:c.title,summary:c.purpose,status:"documented",manifest},[c.type,c.source,c.state]);
        edge.run(id,"models",address);
        source(address,c.source);
        for (const op of c.operations) {
          const def = compiled(models.program,c,op);
          const path = address + "/" + op.name;
          const status = def ? "located" : "documented";
          add({address:path,kind:"operation",title:op.title,summary:op.effect,status,manifest},
            [c.title,symbol(c,op),c.source,op,def?.kind !== "struct" && def?.parameters]);
          edge.run(address,"defines",path);
          source(path,c.source);
          if (def) addresses.set(models.program!.definitions.indexOf(def),path);
          for (const step of op.steps ?? []) if (step.via) edge.run(path,"step",component(step.via));
        }
      }
      const program = models.program;
      if (program) {
        for (const [index,address] of addresses) {
          const def = program.definitions[index];
          if (def.kind !== "struct") for (const n of def.calls) {
            if (addresses.has(n)) edge.run(address,"calls",addresses.get(n)!);
          }
        }
        for (const [key,ref] of Object.entries(program.uses)) for (const n of ref.definitions) {
          if (addresses.has(n)) edge.run(id + "/" + key,"compiled-with",addresses.get(n)!);
        }
      }
      for (const e of models.environments) {
        const address = modelAddress(id,"environments",e.id);
        const status = models.issues?.["*"] || Object.keys(e.checks).some(k=>models.issues?.[k]) ? "review" : "documented";
        add({address,kind:"environment",title:e.title,summary:e.start,status,manifest},e);
        edge.run(id,"models",address);
        source(address,e.spec);
        for (const key of Object.keys(e.checks)) edge.run(id + "/" + key,"environment",address);
        for (const s of e.steps) if (s.via) edge.run(address,"step",component(s.via));
      }
    }
    owner.run(id, JSON.stringify(d));
    add({ address: id, kind: "dossier", title, summary, manifest, status: "" }, context);
    for (const file of Object.values(d.deploymentFiles ?? {})) edge.run(id, "input", "file:" + file);
    for (const section of modules) {
      const manifest = section.manifest ?? d.manifest!;
      const prefix = id + "/" + section.id;
      add({ address: prefix, kind: "section", title: section.title, summary: title, manifest, status: "" }, section.coverageGoal ?? []);
      edge.run(id, "contains", prefix);
      for (const b of section.behaviors) {
        const { address, title, description, checks, propositions, ...context } = b;
        add({ address, kind: "behavior", title, summary: description, manifest,
          status: checks.length ? "modeled" : "unchecked" }, [section.title, context, conditions.get(section.id + "/" + b.id)]);
        edge.run(prefix, "contains", address);
        for (const ref of b.sources ?? []) source(address, ref);
        for (const p of propositions ?? []) {
          const path = address + "/propositions/" + p.id;
          const status = passageState(d,b,ws.catalog.evidence ?? [],p);
          add({address:path, kind:"proposition", title:p.statement, summary:p.gap ?? p.when ?? b.title,
            status, manifest}, [title,p]);
          edge.run(address,"contains",path);
          for (const u of p.uses) {
            if ("check" in u) edge.run(path,u.role,address + "/" + u.check);
            if ("fact" in u) edge.run(path,u.role,"evidence/" + id + "/" + u.fact);
            if ("rule" in u) {
              const [run,name] = u.rule.split("/");
              edge.run(path,u.role,ruleAddress(id,run,name));
            }
          }
        }
        for (const r of b.relationships ?? []) {
          const link = describeRelationship(d, b, r);
          const a = link.address;
          const proof = link.proposition;
          const review = proof && (proof.freshness !== "current" || proof.applicability !== "linked");
          add({ address:a, kind:"relationship", title:r.title, manifest,
            summary:r.from + " → " + r.to + " · " + r.kind + (r.when ? " · " + r.when : ""),
            status:review ? "review" : "documented", scope:proof?.scope }, link);
          relationship.run(a, r.from, r.to, r.kind, JSON.stringify(link));
          edge.run(address, "describes", a);
          edge.run("participant:" + r.from, "origin", a);
          edge.run(a, "targets", "participant:" + r.to);
          if (proof) edge.run(a, "proposition", proof.address);
          for (const ref of link.sources) source(a, ref);
          for (const item of link.support) edge.run(a, "cites", item);
        }
        for (const c of checks) {
          edge.run(address, "contains", c.address);
          check(c, manifest);
        }
      }
    }
  }
  for (const i of ws.catalog.investigations) {
    const { id, title, objective, question: _provenance, references, checks, ...context } = i;
    const address = "investigations/" + id;
    const manifest = ws.locations.get(address)!;
    // Keep each native report in its standing dossier. A hundred decisions
    // referencing one check need a hundred addresses, not a hundred reports.
    owner.run(address, JSON.stringify({ ...i, references: references.map(c => c.address) }));
    add({ address, kind: "investigation", title, manifest, summary: objective,
      status: i.conclusionStale ? "withdrawn" : i.conclusion ? "retained" : "open" }, context);
    for (const ref of references) edge.run(address, i.baseline === ref.address ? "baseline" : "uses", ref.address);
    for (const c of checks) {
      edge.run(address, "contains", c.address);
      check(c, manifest);
    }
  }
  for (const {view:f} of ws.evidence.values()) {
    owner.run(f.address, JSON.stringify(f));
    add({ address:f.address, kind:f.kind, title:f.title, summary:f.statement, manifest:f.manifest, status:f.status }, f);
    edge.run(f.owner, "contains", f.address);
    for (const consumer of f.usedBy) if (!propositionPath(consumer)) edge.run(consumer, modelPath(consumer) ? "mathematics" : "support", f.address);
    for (const file of f.files) edge.run(f.address, "input", "file:" + file);
    if (f.kind !== "theorem") edge.run(f.address, "output", "file:" + f.output);
  }
  for (const g of ws.catalog.guidance ?? []) {
    const address = "guidance/" + g.id;
    owner.run(address, JSON.stringify(g));
    add({ address, kind: "guidance", title: g.title, summary: g.summary, status: g.status,
      manifest: g.manifest }, g);
    for (const consumer of g.usedBy) edge.run(consumer, "guidance", address);
    for (const ref of g.sources) source(address, ref);
  }
}
