// Saved model details are a reading aid. Neither search nor rendering needs Spock.
import { definitions, type NativeDefinition } from "./definitions.ts";
import { read } from "./files.ts";
import { index, program, visit, type Item } from "./ir.ts";

type Field = { name: string; type: string };
type Property = { name: string; kind: string };
type Action = { name: string; parameters: Field[]; guards: string[] };
export type NativeModel = {
  model: string;
  init: string;
  next: string;
  fields: Field[];
  definitions?: NativeDefinition[];
  expressions?: {property:string; role:"body"|"predicate"; source:string}[];
  constants: (Field & { value?: string })[];
  actions: Action[];
  properties: Property[];
  predicates: string[];
  assumptions: string[];
  deadlock: boolean;
  terminal?: string;
  // Historical receipts from Spock 0.17 carried test-opportunity counts.
  opportunities?: { actions: number; guards: number; writes: number };
  truncated: boolean;
};

type Data = Record<string, unknown>;
const record = (v: unknown): v is Data => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 1024;
const field = (v: unknown): v is Field => record(v) && text(v.name) && text(v.type);
const list = (v: unknown, test: (entry: unknown) => boolean) => Array.isArray(v) && v.every(test);

export function validDefinitions(value:unknown) {
  if (!Array.isArray(value) || !value.length) return false;
  return value.every(d => record(d) && text(d.name) && text(d.file) && d.file.endsWith(".spock") &&
    !/[\\:#\x00-\x1f]/.test(d.file) && !d.file.split("/").some(s => !s || s.startsWith(".") || s === "node_modules") &&
    typeof d.first === "number" && Number.isSafeInteger(d.first) && d.first >= 1 &&
    typeof d.last === "number" && Number.isSafeInteger(d.last) && d.last >= d.first &&
    (d.kind === "struct" ? list(d.fields,field) :
      (d.kind === "fn" || d.kind === "action") && list(d.parameters,field) &&
        list(d.calls,id=>typeof id === "number" && Number.isSafeInteger(id) && id >= 0 && id < value.length && value[id]?.kind !== "struct")));
}

export function validExpressions(value:unknown) {
  return list(value,e => record(e) && text(e.property) && (e.role === "body" || e.role === "predicate") && text(e.source));
}

// Validate both freshly collected summaries and optional data on older receipts.
// Unknown or malformed details cannot confer any status on the run.
export function validNative(v: unknown, model: unknown): v is NativeModel {
  if (!record(v) || !text(v.model) || v.model !== model) return false;
  if (v.opportunities !== undefined) {
    if (!record(v.opportunities)) return false;
    const { actions, guards, writes } = v.opportunities;
    if (![actions, guards, writes].every(n => typeof n === "number" && Number.isSafeInteger(n) && n >= 0)) return false;
  }
  if (v.expressions !== undefined && !validExpressions(v.expressions)) return false;
  return (v.definitions === undefined || validDefinitions(v.definitions)) && text(v.init) && text(v.next) && typeof v.deadlock === "boolean" && (v.terminal === undefined || text(v.terminal)) &&
    typeof v.truncated === "boolean" && list(v.fields, field) && list(v.assumptions, text) && list(v.predicates, text) &&
    list(v.constants, c => record(c) && (c.value === undefined || text(c.value)) && field(c)) &&
    list(v.actions, a => record(a) && text(a.name) && list(a.parameters, field) && list(a.guards, text)) &&
    list(v.properties, p => record(p) && text(p.name) && text(p.kind)) && JSON.stringify(v).length <= 65536;
}

// Spock 0.18 emits resolved model settings only as debug IR. Index references
// against its ordered declaration tables, never against the authored spec.
function settings(p: Record<string, Item>) {
  const model = p.model.fields;
  const action = (id: Item) => p.actions.items[index(id, "ActionId")].fields.name.tag;
  const fn = (id: Item) => p.fns.items[index(id, "FnId")].fields.name.tag;
  if (p.model.tag !== "Model" || !["true","false"].includes(model.deadlock.tag)
      || !["Some","None"].includes(model.terminal.tag)) return;
  const properties: Property[] = [];
  for (const [key, kind] of [["invariants","invariant"], ["step_properties","step property"], ["inductive","inductive"]]) {
    for (const id of model[key].items) properties.push({name:fn(id), kind});
  }
  const predicates = new Set<string>();
  for (const property of model.properties.items) {
    properties.push({name:property.fields.name.tag, kind:"temporal"});
    visit(property.fields.formula, item => {
      if (item.tag !== "State" || item.items[0]?.tag !== "FnId") return;
      const name = fn(item.items[0]);
      if (!/^predicate \d+$/.test(name)) predicates.add(name);
    });
  }
  return {
    init: action(model.init), next: action(model.next),
    assumptions: model.assumptions.items.map(fn), properties, predicates: [...predicates],
    deadlock: model.deadlock.tag === "true",
    terminal: model.terminal.tag === "Some" ? fn(model.terminal.items[0]) : undefined,
  };
}

// Only compiler-resolved identities and literal definitions are shown.
// Field names and type IDs belong to the selected program, including imports.
export function nativeModel(ir: string, root: string, spec: string, model: string,
  appended?: {file:string; offset:number}, includeDefinitions = false): NativeModel | undefined {
  const p = program(ir);
  const resolved = settings(p);
  if (!resolved) return;
  const files = p.files.items.map(file => file.tag);
  if (files[0] !== spec || p.model.fields.name.tag !== model) return;
  const types = p.types.items;
  const def = (id: Item) => types[index(id, "TypeId")].fields;
  const constants = p.consts.items.map(item => item.fields);
  function type(id: Item): string {
    const t = p.tys.items[index(id, "Ty")];
    if (t.tag === "Def") return def(t.items[0]).name.tag;
    if (t.tag === "Tuple") return "(" + t.items[0].items.map(type).join(", ") + ")";
    if (["Map", "Seq", "Set"].includes(t.tag)) return t.tag + "<" + t.items.map(type).join(", ") + ">";
    if (t.tag === "Range") {
      const bound = (ref: Item) => constants[index(ref, "ConstId")].name.tag;
      return bound(t.fields.lo) + "..=" + bound(t.fields.hi);
    }
    if (t.tag === "BitVec") {
      const {signedness, width} = t.items[0].fields;
      return (signedness.tag === "Signed" ? "i" : "u") + width.tag.slice(1);
    }
    if (t.tag === "Float") return t.items[0].tag.toLowerCase();
    return t.tag;
  }
  const field = ({fields: f}: Item) => ({name:f.name.tag, type:type(f.ty)});
  function literal(value: Item) {
    if (value.tag !== "Some") return;
    const kind = value.items[0].fields.kind;
    if (kind.tag === "Int" || kind.tag === "Bool") return kind.items[0].tag;
    if (kind.tag !== "Ctor" || kind.items[2].items.length) return;
    const variants = def(kind.items[0]).kind;
    if (variants.tag === "Variant") return variants.items[0].items[index(kind.items[1])].fields.name.tag;
  }

  // Action calls are already resolved. Walk the selected next action and
  // its callees, including both arms of a choice. A syntactic call path
  // does not establish reachability. Spans are UTF-8 byte offsets.
  const sources = new Map<string, Buffer>();
  function bytes(file:string) {
    if (!sources.has(file)) sources.set(file, Buffer.from(read(root, file)));
    return sources.get(file)!;
  }
  let truncated = false;
  function fragment(span: Item) {
    const file = files[index(span.fields.file)];
    if (!file?.endsWith(".spock")) return;
    const contents = bytes(file);
    const lo = index(span.fields.lo), hi = index(span.fields.hi);
    if (lo >= hi || hi > contents.length) return;
    return contents.subarray(lo,hi).toString("utf8");
  }
  const actions: Action[] = [];
  const pending = new Set([index(p.model.fields.next, "ActionId")]);
  for (const id of pending) {
    const {name, locals, params, body} = p.actions.items[id].fields;
    const guards = new Set<string>();
    visit(body, step => {
      if (step.tag === "Bind" && step.fields.action) pending.add(index(step.fields.action, "ActionId"));
      if (step.tag !== "If" || step.fields.otherwise?.tag !== "Stop") return;
      const source = fragment(step.fields.cond.fields.span);
      if (text(source)) guards.add(source);
      else truncated = true;
    });
    const parameters = locals.items.slice(0, index(params)).filter(v => v.fields.name.tag !== "self").map(field);
    actions.push({name:name.tag, parameters, guards:[...guards]});
  }
  const state = def(p.state).kind;
  if (state.tag !== "Struct") return;
  const summary = {
    model, ...resolved, fields: state.items[0].items.filter(f => !f.fields.name.tag.startsWith("#")).map(field),
    actions, truncated,
    constants: constants.map(c => ({name:c.name.tag, type:type(c.ty), value:literal(c.value)})),
  };
  if (!includeDefinitions) return validNative(summary,model) ? summary : undefined;
  // A large or unsupported definition graph cannot cost us the settings,
  // let alone the outcome. Earlier receipts remain readable without it.
  try {
    const expressions: NonNullable<NativeModel["expressions"]> = [];
    // A state predicate is only an operand of a temporal formula. Never
    // flatten the quantifier, path operator or its other predicates into it.
    function expression(property:string, fn:Item, role:"body"|"predicate") {
      const span = fn.fields.body?.fields.span;
      const source = span && fragment(span);
      if (text(source)) expressions.push({property,role,source});
    }
    for (const key of ["invariants","step_properties","inductive"]) {
      for (const id of p.model.fields[key].items) {
        const fn = p.fns.items[index(id,"FnId")];
        expression(fn.fields.name.tag,fn,"body");
      }
    }
    for (const property of p.model.fields.properties.items) {
      visit(property.fields.formula, item => {
        if (item.tag === "State" && item.items[0]?.tag === "FnId")
          expression(property.fields.name.tag,p.fns.items[index(item.items[0],"FnId")],"predicate");
      });
    }
    const detailed = {...summary, definitions:definitions(p,field,bytes,appended), expressions};
    if (validNative(detailed,model)) return detailed;
  } catch { /* Optional compiler information. */ }
  return validNative(summary, model) ? summary : undefined;
}
