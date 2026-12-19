import { lstatSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { read, resolveFile } from "./files.ts";

// Advisory reading lives outside the workspace evidence graph. Resolve every
// address from this inventory, never from a caller-supplied file path.
export const skills = ["workspace","explore","author","observe","investigate","review"];
const plugin = resolve(import.meta.dirname, "..");
const word = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
type Options = { address?:string; skill?:string; topic?:string };
type Entry = {
  address:string; origin:"plugin"|"project"; path:string;
  title:string; summary:string; skills:string[]; topics:string[]; body?:string;
};

function names(root:string, path:string, folders:boolean) {
  const dir = resolveFile(root,path);
  const stat = lstatSync(dir,{throwIfNoEntry:false});
  if (!stat) return [];
  if (!stat.isDirectory()) throw new Error("Expected directory " + path);
  return readdirSync(dir,{withFileTypes:true})
    .filter(e => folders ? e.isDirectory() && word.test(e.name)
      : e.isFile() && e.name.endsWith(".md") && word.test(e.name.slice(0,-3)))
    .map(e => e.name).sort();
}

function parse(root:string, path:string, address:string, full:boolean):Entry {
  const stat = lstatSync(resolveFile(root,path));
  if (!stat.isFile() || stat.size > 32_768) throw new Error("Expected a Markdown page up to 32 KiB at " + path);
  const text = read(root,path).replace(/\r\n/g,"\n").trim();
  const fields = /^---\nskills: ([a-z0-9 -]+)\ntopics: ([a-z0-9 -]+)\n---\n+(# ([^\n]+)\n\n([^\n]+)\n\n[\s\S]+)$/.exec(text);
  if (!fields) throw new Error("Expected skills, topics, title, summary and body in " + path);
  const roles = fields[1].split(" "), topics = fields[2].split(" ");
  if (roles.some(s=>!skills.includes(s)) || topics.some(t=>!word.test(t)) ||
      new Set(roles).size !== roles.length || new Set(topics).size !== topics.length) {
    throw new Error("Invalid or repeated skill or topic in " + path);
  }
  return {address,origin:address.startsWith("project/") ? "project" : "plugin",
    path,skills:roles,topics,title:fields[4],summary:fields[5],...(full ? {body:fields[3]} : {})};
}

export function methods(root:string, {address,skill,topic}:Options = {}) {
  if (skill !== undefined && !skills.includes(skill)) throw new Error("Choose a skill from " + skills.join(", "));
  if (topic !== undefined && !word.test(topic)) throw new Error("Use one lowercase topic such as rounding");
  if (address !== undefined && (skill || topic)) throw new Error("Use an exact address or discovery filters");
  const items:Entry[] = [];
  const issues:string[] = [];
  function pages(base:string, dir:string, prefix:string) {
    for (const file of names(base,dir,false)) {
      const id = prefix + "/" + file.slice(0,-3);
      if (address !== undefined && address !== id) continue;
      try {
        const page = parse(base,dir + "/" + file,id,address !== undefined);
        if ((!skill || page.skills.includes(skill)) && (!topic || page.topics.includes(topic))) items.push(page);
      } catch (err) {
        if (address !== undefined || !prefix.startsWith("project/")) throw err;
        issues.push(String(err));
      }
    }
  }
  if (!address || address.startsWith("method/")) pages(plugin,"methods","method");
  for (const [prefix,base,dir] of [["tactic",plugin,"tactics"],["project",root,"dossiers/tactics"]]) {
    if (address && !address.startsWith(prefix + "/")) continue;
    for (const group of names(base,dir,true)) pages(base,dir + "/" + group,prefix + "/" + group);
  }
  if (address !== undefined && !items.length) throw new Error("Unknown method or tactic. List methods to see available addresses.");
  return {items,issues};
}

export function methodsText({items,issues}:ReturnType<typeof methods>) {
  return ["Advisory reading · project tactics are local suggestions, never evidence or permission.",
    ...issues, ...items.map(i=>i.address + "  " + (i.body ? "\n" + i.body :
      i.title + "  [" + i.topics.join(", ") + "]\n  " + i.summary)),
    ...(!items.length ? ["No match. List methods without filters to see the available topics."] : [])].join("\n");
}
