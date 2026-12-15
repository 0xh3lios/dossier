import type { Condition, Dossier } from "./types.ts";

// The meaning belongs to each linked behavior. Sibling links are navigation,
// so selecting or freezing one consumer preserves its review fingerprint.
export function conditionsByBehavior(conditions?: Condition[]) {
  const byBehavior = new Map<string, Omit<Condition, "behaviors">[]>();
  for (const { behaviors, ...meaning } of conditions ?? []) {
    for (const ref of behaviors) {
      const list = byBehavior.get(ref) ?? [];
      list.push(meaning);
      byBehavior.set(ref, list);
    }
  }
  return byBehavior;
}

// Only a whole owner can describe progress against its target. Participant
// filters, single checks and frozen comparisons carry partial inventories.
export function selectModules<T extends Dossier>(dossier: T, modules: T["modules"], whole?: "dossier" | "section"): T {
  // A frozen or filtered view cannot refer to a proposition it omits.
  if (modules.some(m => m.behaviors.some(b => b.relationships?.length))) {
    modules = modules.map(m => ({ ...m, behaviors: m.behaviors.map(b => !b.relationships ? b : ({
      ...b, relationships: b.relationships.filter(link => !link.check || b.checks.some(c => c.id === link.check)),
    })) }));
  }
  const view = { ...dossier, modules };
  if (whole !== "dossier") delete view.coverageGoal;
  if (!whole) view.modules = view.modules.map(({coverageGoal: _, ...section}) => section);
  if (!dossier.conditions) return view;
  const selected = new Set(modules.flatMap(m => m.behaviors.map(b => m.id + "/" + b.id)));
  view.conditions = dossier.conditions.flatMap(c => {
    const behaviors = c.behaviors.filter(ref => selected.has(ref));
    return behaviors.length ? [{ ...c, behaviors }] : [];
  });
  return view;
}
