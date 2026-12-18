import * as Effect from "effect/Effect";
import { useEffect, useReducer, useState } from "react";
import type { Relation, SearchHit } from "../src/records.ts";
import type { Navigation } from "../src/navigation.ts";
import type { Catalog } from "../src/types.ts";
import { recordedTests } from "./code.ts";

type Request<A> = Effect.Effect<A, Error>;

function get<A>(url: string, read: (response: Response) => Promise<A>): Request<A> {
  return Effect.tryPromise({
    try: async signal => {
      const response = await fetch(url, { signal, cache: "no-store" });
      if (!response.ok) throw new Error(await response.text() || `Request failed (HTTP ${response.status}).`);
      return read(response);
    },
    catch: cause => cause instanceof Error ? cause : new Error(String(cause)),
  });
}

// A new request or refresh retires both the visible response and the running
// fiber. Interrupting the fiber cancels a pending delay or the fetch itself.
export function useRequest<A>(request: Request<A>) {
  const [version, refresh] = useReducer(n => n + 1, 0);
  const [result, setResult] = useState<{ request: Request<A>; version: number; data?: A; error?: Error }>();
  useEffect(() => Effect.runCallback(Effect.match(request, {
    onFailure: error => setResult({ request, version, error }),
    onSuccess: data => setResult({ request, version, data }),
  })), [request, version]);
  const current = result?.request === request && result.version === version ? result : undefined;
  return { data: current?.data, error: current?.error, loading: !current, refresh };
}

export const loadCatalog = get<Catalog & {navigation?: Navigation; focus?:string}>("/api/catalog?navigation=1", response => response.json());

export function useCatalog() {
  const { data: catalog, ...state } = useRequest(loadCatalog);
  return { catalog, ...state };
}

export type Filter = SearchHit["kind"] | "";
export const pageSize = 30;

export function connections(address: string, offset: number) {
  const params = new URLSearchParams({ address, offset: String(offset), limit: String(pageSize + 1) });
  return get<Relation[]>("/api/related?" + params, response => response.json()).pipe(
    Effect.map(rows => ({ rows: rows.slice(0, pageSize), more: rows.length > pageSize })),
  );
}

export function searchPage(q: string, kind: Filter, offset: number) {
  const params = new URLSearchParams({ q, offset: String(offset), limit: String(pageSize + 1) });
  if (kind) params.set("kind", kind);
  return get<SearchHit[]>("/api/search?" + params, response => response.json()).pipe(
    Effect.map(hits => ({ rows: hits.slice(0, pageSize), more: hits.length > pageSize })),
  );
}

// Actor links use exact, case-sensitive membership. Include each decision
// once, even when it refers to several of the actor's checks.
export function participantMatches(catalog: Catalog, name: string) {
  const rows: SearchHit[] = [];
  const checks = new Set<string>();
  for (const dossier of catalog.dossiers) for (const section of dossier.modules) {
    for (const behavior of section.behaviors) {
      if (!behavior.participants?.includes(name)) continue;
      for (const check of behavior.checks) checks.add(check.address);
      rows.push({ kind: "behavior", title: behavior.title, address: behavior.address, manifest: dossier.manifest ?? "",
        summary: behavior.description, status: behavior.checks.length ? "modeled" : "unchecked" });
    }
  }
  for (const study of catalog.investigations) {
    if (study.references.some(check => checks.has(check.address))) {
      rows.push({ kind: "investigation", title: study.title, address: "investigations/" + study.id, manifest: study.manifest ?? "",
        summary: study.objective, status: study.conclusionStale ? "withdrawn" : study.conclusion ? "retained" : "open" });
    }
  }
  return { rows, more: false };
}

export function sourceIdentity(headers: Headers) {
  const repository = headers.get("X-Dossier-Repository");
  const commit = headers.get("X-Dossier-Commit");
  const hash = headers.get("X-Dossier-SHA256");
  if (repository && commit && hash) return { repository: decodeURIComponent(repository), commit, hash };
}

export function sourceUrl(path: string) {
  return "/api/source?path=" + encodeURIComponent(path.split("#")[0]);
}

export function loadTests(path:string, digest:string) {
  return get(sourceUrl(path), async response => recordedTests(await response.text(),digest));
}

export function loadSource(path: string) {
  return get(sourceUrl(path), async response => {
    const rows = (await response.text()).replace(/\r?\n$/, "").split(/\r?\n/);
    const range = path.match(/#L(\d+)(?:-L(\d+))?$/);
    const first = Number(range?.[1] ?? 0);
    const last = Number(range?.[2] ?? first);
    const missing = last > rows.length;
    const highlight = first && !missing ? { first, last } : undefined;
    return { rows, highlight, missing, pin: sourceIdentity(response.headers) };
  });
}
