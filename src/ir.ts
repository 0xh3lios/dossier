// A reader for the pinned compiler's "spock x ir" debug output. This is
// optional navigation data. Don't evaluate expressions or infer a verdict.
// Require the complete tree and keep numbers as text except for indices.
export type Item = {tag: string; fields: Record<string, Item>; items: Item[]};

export function program(text: string) {
  const tokens = text.match(/"(?:[^"\\]|\\.)*"|-?\w+|[^\s]/g) ?? [];
  let at = 0;
  const take = (expected: string) => {
    if (tokens[at++] !== expected) throw new Error("Unexpected Spock IR at " + at);
  };
  function parse(): Item {
    const tag = tokens[at++];
    if (!tag) throw new Error("Truncated Spock IR");
    const item: Item = {tag, fields: Object.create(null), items: []};
    if (tag.startsWith('"')) {
      item.tag = JSON.parse(tag);
      return item;
    }
    if (tag === "[" || tag === "(" || tokens[at] === "(") {
      if (tag !== "[" && tag !== "(") take("(");
      const end = tag === "[" ? "]" : ")";
      while (tokens[at] !== end) {
        item.items.push(parse());
        take(",");
      }
      take(end);
      return item;
    }
    if (!/^-?\w+$/.test(tag)) throw new Error("Unknown Spock IR token");
    if (tokens[at] === "{") {
      take("{");
      while (tokens[at] !== "}") {
        const field = tokens[at++];
        if (!/^\w+$/.test(field) || field in item.fields) throw new Error("Invalid Spock IR field");
        take(":");
        item.fields[field] = parse();
        take(",");
      }
      take("}");
    }
    return item;
  }
  const result = parse();
  if (at !== tokens.length || result.tag !== "Program") throw new Error("Missing or ambiguous Spock program");
  return result.fields;
}

export function index(id: Item, kind?: string) {
  const value = kind ? id.items[0].tag : id.tag;
  if ((kind && id.tag !== kind) || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error("Invalid Spock IR index");
  }
  return Number(value);
}

export function visit(item: Item, f: (value: Item) => void) {
  f(item);
  for (const child of item.items) visit(child, f);
  for (const child of Object.values(item.fields)) visit(child, f);
}
