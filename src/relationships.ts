import type { BehaviorView, CheckView, DossierView, Relationship } from "./types.ts";

// A relationship is addressable beneath a behavior without occupying a check id.
export function relationshipPath(address?: string) {
  const match = address?.match(/^([^/]+\/[^/]+\/[^/]+)\/relationships\/([^/]+)$/);
  return match && { behavior: match[1], id: match[2] };
}

export function forCheck(links: Relationship[] | undefined, id: string) {
  const selected = links?.filter(r => !r.check || r.check === id);
  return selected?.length ? [...selected].sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : undefined;
}

// Derive context once for the CLI, the SQLite projection and the browser.
// Keep a native outcome attached only to the proposition that was evaluated.
export function describeRelationship(owner: Pick<DossierView, "revision">, b: BehaviorView, r: Relationship) {
  const c = r.check ? b.checks.find(check => check.id === r.check) : undefined;
  const address = b.address + "/relationships/" + r.id;
  const { check: _, ...entry } = r;
  return {
    ...entry, address, behavior: b.address, revision: owner.revision,
    sources: b.sources ?? [],
    support: [...new Set([...(b.support ?? []), ...(c?.support ?? [])].map(s => s.record))],
    ...(c && { proposition: proposition(c) }),
  };
}

function proposition(c: CheckView) {
  return {
    address: c.address, title: c.title, scope: c.scope, boundary: c.boundary,
    freshness: c.freshness, status: c.result?.status, applicability: c.applicability.status,
    checkpoint: c.observation && { kind: c.observation.kind, asOf: c.observation.asOf, snapshot: c.snapshot },
    evidence: [...c.implementationEvidence ?? [], ...c.evidence ?? []],
  };
}

export type RelationshipView = ReturnType<typeof describeRelationship>;
