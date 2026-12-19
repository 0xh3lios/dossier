import type { CertoraDetail } from "./types.ts";

// These labels describe reported cases. Only the complete rule has a verdict.
export function methodLine(row:NonNullable<CertoraDetail["methods"]>[number]) {
  return [!row.selected && "unexpected", row.reported.length > 1 && "repeated",
    row.reported.join(", ") || "missing"].filter(Boolean).join(" · ");
}

export function detailLines(detail?:CertoraDetail) {
  if (!detail) return [];
  return [...detail.reasons, ...(detail.base ? ["Constructor · " + detail.base] : []),
    ...(detail.methods ?? []).map(row=>row.method + " · " + methodLine(row))];
}
