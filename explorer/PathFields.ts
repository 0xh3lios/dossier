import { fieldValue, fields, type Path } from "./evidence.ts";

// Limit work to the visible range, including its predecessor for deletion
// and change detection. Never renumber the native states.
export function pathFields(steps: Path["steps"], first: number, last: number) {
  const names = new Set<string>();
  for (let index = Math.max(0, first - 1); index <= last; index++) {
    const state = steps[index].state;
    if (fields(state)) for (const name of Object.keys(state)) names.add(name);
  }
  return [...names];
}

export function fieldHistory(steps: Path["steps"], first: number, last: number, name: string) {
  let previous = fieldValue(steps[first - 1], name);
  const entries = [];
  for (let index = first; index <= last; index++) {
    const value = fieldValue(steps[index], name);
    entries.push({index, value, changed: index > 0 && value !== previous});
    previous = value;
  }
  return entries;
}

export function returnEdge(index: number, last: number, to?: number) {
  if (to === undefined || index < to || index > last) return;
  if (index === to) return index === last ? "self" : "target";
  return index === last ? "origin" : "through";
}
