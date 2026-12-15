// Saved model details are a reading aid. Neither search nor rendering needs Spock.
type Field = { name: string; type: string };
type Property = { name: string; kind: string };
type Action = { name: string; parameters: Field[]; guards: string[] };
export type NativeModel = {
  model: string;
  init: string;
  next: string;
  fields: Field[];
  constants: (Field & { value?: string })[];
  actions: Action[];
  properties: Property[];
  predicates: string[];
  assumptions: string[];
  deadlock: boolean;
  terminal?: string;
  opportunities: { actions: number; guards: number; writes: number };
  truncated: boolean;
};

type Data = Record<string, unknown>;
const record = (v: unknown): v is Data => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 1024;
const field = (v: unknown): v is Field => record(v) && text(v.name) && text(v.type);
const list = (v: unknown, test: (entry: unknown) => boolean) => Array.isArray(v) && v.every(test);

// Validate both freshly collected summaries and optional data on older receipts.
// Unknown or malformed details cannot confer any status on the run.
export function validNative(v: unknown, model: unknown): v is NativeModel {
  if (!record(v) || !text(v.model) || v.model !== model || !record(v.opportunities)) return false;
  const { actions, guards, writes } = v.opportunities;
  return [actions, guards, writes].every(n => typeof n === "number" && Number.isSafeInteger(n) && n >= 0) &&
    text(v.init) && text(v.next) && typeof v.deadlock === "boolean" && (v.terminal === undefined || text(v.terminal)) &&
    typeof v.truncated === "boolean" && list(v.fields, field) && list(v.assumptions, text) && list(v.predicates, text) &&
    list(v.constants, c => record(c) && (c.value === undefined || text(c.value)) && field(c)) &&
    list(v.actions, a => record(a) && text(a.name) && list(a.parameters, field) && list(a.guards, text)) &&
    list(v.properties, p => record(p) && text(p.name) && text(p.kind)) && JSON.stringify(v).length <= 65536;
}

// Spock 0.17 emits resolved model settings only as debug IR. Index references
// against its ordered declaration tables, never against the authored spec.
function settings(ir: string, name: string) {
  const model = /^    model: Model \{\n([\s\S]*?)^    \},/m.exec(ir)?.[1];
  if (!model?.startsWith('        name: ' + JSON.stringify(name) + ',')) return;
  const names = (kind: string) => Array.from(ir.matchAll(new RegExp(
    '^        ' + kind + ' \\{\\n            name: "([^"\\n]+)",', "gm")), m => m[1]);
  const functions = names("Function");
  const actions = names("Action");
  const ids = (key: string) => {
    const block = new RegExp("^        " + key + ": \\[(?:\\]|\\n([\\s\\S]*?)^        \\])", "m").exec(model);
    if (!block) throw new Error("Missing Spock setting " + key);
    return block[1] ?? "";
  };
  const refs = (key: string) => Array.from(ids(key).matchAll(/FnId\(\s*(\d+),/g), m => functions[Number(m[1])]);
  const temporal = ids("properties");
  const properties: Property[] = [];
  for (const [key, kind] of [["invariants","invariant"], ["step_properties","step property"], ["inductive","inductive"]]) {
    for (const fn of refs(key)) properties.push({name: fn, kind});
  }
  for (const m of temporal.matchAll(/^                name: "([^"\n]+)",/gm)) {
    properties.push({name: m[1], kind: "temporal"});
  }
  const predicates = Array.from(temporal.matchAll(/State\(\s*FnId\(\s*(\d+),/g), m => functions[Number(m[1])]);
  const terminal = /^        terminal: Some\(\s*FnId\(\s*(\d+),/m.exec(model);
  const deadlock = /^        deadlock: (true|false),/m.exec(model);
  if (!deadlock || (!terminal && !model.includes("        terminal: None,"))) return;
  return {
    init: actions[Number(/^        init: ActionId\(\s*(\d+),/m.exec(model)?.[1])],
    next: actions[Number(/^        next: ActionId\(\s*(\d+),/m.exec(model)?.[1])],
    assumptions: refs("assumptions"), properties, predicates: [...new Set(predicates)].filter(n => !/^predicate \d+$/.test(n)),
    deadlock: deadlock[1] === "true", terminal: terminal ? functions[Number(terminal[1])] : undefined,
  };
}

// Keep literal values exact. Other expressions require the model itself.
function literal(definition: unknown, types: unknown[]) {
  if (!record(definition) || !record(definition.kind)) return;
  const { Bool, Int, Ctor } = definition.kind;
  if (typeof Bool === "boolean") return String(Bool);
  if (Number.isSafeInteger(Int)) return String(Int);
  if (!Array.isArray(Ctor) || Ctor[2]?.length !== 0) return;
  const type = types[Ctor[0]];
  if (!record(type) || !record(type.definition) || !Array.isArray(type.definition.Variant)) return;
  const entry = type.definition.Variant[Ctor[1]];
  if (record(entry) && text(entry.name)) return entry.name;
}

export function nativeModel(data: unknown, ir: string, spec: string, model: string): NativeModel | undefined {
  if (!record(data) || data.schema_version !== 1 || data.spec !== spec || data.model !== model ||
      !Array.isArray(data.actions) || !Array.isArray(data.constants) || !Array.isArray(data.opportunities) ||
      !Array.isArray(data.type_definitions) || !Array.isArray(data.truncated)) return;
  const resolved = settings(ir, model);
  if (!resolved) return;
  const opportunities = { actions: 0, guards: 0, writes: 0 };
  const guards = new Map<string, Set<string>>();
  for (const o of data.opportunities) {
    if (o.kind === "action") opportunities.actions++;
    if (o.kind === "write") opportunities.writes++;
    if (o.kind === "guard") {
      opportunities.guards++;
      const expression = o.source?.text;
      if (text(expression)) {
        if (!guards.has(o.action)) guards.set(o.action, new Set());
        guards.get(o.action)!.add(expression);
      }
    }
  }
  const types = data.type_definitions;
  const summary = {
    model, ...resolved, fields: data.observation_fields, opportunities, truncated: data.truncated.length > 0,
    actions: data.actions.map(a => ({name: a.action, parameters: a.parameters, guards: [...guards.get(a.action) ?? []]})),
    constants: data.constants.map(c => ({name: c.name, type: c.type, value: literal(c.definition, types)})),
  };
  return validNative(summary, model) ? summary : undefined;
}
