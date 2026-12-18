import { index, visit, type Item } from "./ir.ts";

type Field = { name: string; type: string };
export type NativeDefinition = {
  file: string;
  first: number;
  last: number;
  name: string;
} & ({kind:"struct"; fields:Field[]} |
  {kind:"action"|"fn"; parameters:Field[]; calls:number[]});

// The compiler resolves method receivers, overloads and imports. Record only
// the static call closure of the selected initializer and next action. A
// function in a conditional branch can be present without ever executing.
// Indices refer to this receipt's array, never to another compilation.
export function definitions(p: Record<string,Item>, field: (v:Item)=>Field, bytes: (name:string)=>Buffer,
  appended?: {file:string; offset:number}): NativeDefinition[] {
  const out: NativeDefinition[] = [];
  const routines = new Map<Item,number>();
  const structures = new Set([index(p.state,"TypeId")]);
  const offsets = new Map<string,number[]>();
  function location({fields:{name,span}}:Item) {
    const file = p.files.items[index(span.fields.file)].tag;
    const lo = index(span.fields.lo), hi = index(span.fields.hi);
    if (!file.endsWith(".spock") || lo >= hi || hi > bytes(file).length) throw new Error("Invalid definition span");
    if (!offsets.has(file)) {
      const starts = [0], b = bytes(file);
      for (let i=0; i<b.length; i++) if (b[i] === 10) starts.push(i+1);
      offsets.set(file,starts);
    }
    const starts = offsets.get(file)!;
    const first = starts.findLastIndex(offset => offset <= lo) + 1;
    const last = starts.findLastIndex(offset => offset < hi) + 1;
    // The staging step appends an extension to the original file. Preserve
    // authored coordinates, including UTF-8, instead of linking into a copy.
    const part = file === p.files.items[0].tag && appended && first > appended.offset ? appended : undefined;
    const prefix = file.slice(0,-6).replaceAll("/", "::") + "::";
    const symbol = name.tag.startsWith(prefix) ? name.tag.slice(prefix.length) : name.tag;
    return {file:part?.file ?? file, first:first - (part?.offset ?? 0), last:last - (part?.offset ?? 0), name:symbol};
  }
  const seen = new Set<number>();
  function types(item:Item) {
    if (item.tag === "TypeId") structures.add(index(item,"TypeId"));
    if (item.tag !== "Ty") return;
    const id = index(item,"Ty");
    if (seen.has(id)) return;
    seen.add(id);
    visit(p.tys.items[id],types);
  }
  function reserve(routine:Item) {
    if (!routines.has(routine)) routines.set(routine,routines.size);
    return routines.get(routine)!;
  }
  const action = (id:Item) => p.actions.items[index(id,"ActionId")];
  reserve(action(p.model.fields.init));
  reserve(action(p.model.fields.next));
  for (const [routine] of routines) {
    const {params,locals,body,ret} = routine.fields;
    const calls = new Set<number>();
    visit(locals,types);
    if (ret) visit(ret,types);
    visit(body, value => {
      if (value.tag === "Call" && value.items[0]?.tag === "FnId")
        calls.add(reserve(p.fns.items[index(value.items[0],"FnId")]));
      if (value.tag === "Bind" && value.fields.action) calls.add(reserve(action(value.fields.action)));
    });
    out.push({...location(routine), kind:ret ? "fn" : "action",
      parameters:locals.items.slice(0,index(params)).filter(v=>v.fields.name.tag !== "self").map(field),
      calls:[...calls]});
  }
  for (const id of structures) {
    const item = p.types.items[id];
    if (item.fields.kind.tag !== "Struct") continue;
    const fields = item.fields.kind.items[0];
    visit(fields,types);
    out.push({...location(item),kind:"struct",fields:fields.items.filter(v=>!v.fields.name.tag.startsWith("#")).map(field)});
  }
  return out;
}
