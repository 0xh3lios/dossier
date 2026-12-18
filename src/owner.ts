import { posix } from "node:path";
import { json, read } from "./files.ts";
import { dossier, record, requireThat, slug } from "./schema.ts";
import type { Dossier } from "./types.ts";

// A small dossier can keep its sections inline. A larger dossier lists
// section ids in reading order. Discovery never guesses from directory order.
export function readDossier(root:string, manifest:string, paths?:Map<string,string>): Dossier {
  const value = json(read(root,manifest),manifest);
  record(value);
  if (Array.isArray(value.modules)) {
    value.modules = value.modules.map(section => {
      if (typeof section !== "string") return section;
      const id = slug(section);
      const file = posix.join(posix.dirname(manifest),"behaviors",id + ".json");
      const data = json(read(root,file),file);
      record(data);
      requireThat(data.id === id, file + " must declare section " + id);
      paths?.set(id,file);
      return data;
    });
  }
  return dossier(value);
}
