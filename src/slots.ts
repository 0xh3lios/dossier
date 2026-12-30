import parser from "@solidity-parser/parser"
import type { ContractDefinition, StateVariableDeclaration } from "@solidity-parser/parser/dist/src/ast-types.js"
import { requireThat } from "./schema.ts"

// No layout in these builds. Only accept a prefix whose storage can be
// derived unambiguously from the same sources compared to the build.
export function fieldSlot(inputs: Map<string,{contents:string}>, file:string, name:string, field:string) {
  const why = "Cannot establish the storage slot for " + name + "." + field
  const units = [...inputs].filter(([key]) => key.endsWith(".sol"))
    .map(([key,v]) => ({key, tree:parser.parse(v.contents)}))
  const types = new Set<string>(), twice = new Set<string>(), ambiguous = new Set<string>()
  for (const {tree} of units) parser.visit(tree,{
    // Several interfaces of one name are all addresses. A struct of that name is not.
    ContractDefinition(n) { if (types.has(n.name)) twice.add(n.name); types.add(n.name) },
    StructDefinition(n) { ambiguous.add(n.name) },
    EnumDefinition(n) { ambiguous.add(n.name) },
    ImportDirective(n) {
      if (n.symbolAliases) for (const [,alias] of n.symbolAliases) if (alias) ambiguous.add(alias)
    }
  })
  const candidates = units.find(u => u.key === file)?.tree.children.filter(n => n.type === "ContractDefinition" && n.name === name)
  const c = candidates?.[0]
  // A parent without variables of its own, such as LibNote, moves no slot.
  const defined = new Map(units.flatMap(u => u.tree.children).flatMap(n => n.type === "ContractDefinition" ? [[n.name,n] as const] : []))
  const plain = (parent:string,seen:string[] = []):boolean => {
    const p = defined.get(parent)
    return !!p && !ambiguous.has(parent) && !twice.has(parent) && !seen.includes(parent) && p.baseContracts.every(b => plain(b.baseName.namePath,[...seen,parent])) &&
      p.subNodes.every(n => n.type !== "StateVariableDeclaration" || (n as StateVariableDeclaration).variables.every(v => v.isDeclaredConst))
  }
  requireThat(candidates?.length === 1 && c?.type === "ContractDefinition",why)
  // One parent may hold variables. They come first.
  const line = (c:ContractDefinition,seen:string[] = []):ContractDefinition[] => {
    const full = c.baseContracts.map(b => b.baseName.namePath).filter(b => !plain(b)), parent = defined.get(full[0])
    requireThat(!c.storageLayout && !seen.includes(c.name) && (!full.length ||
      full.length === 1 && parent && !twice.has(full[0]) && !ambiguous.has(full[0])),why)
    return parent ? [...line(parent,[...seen,c.name]),c] : [c]
  }
  const nodes = line(c).flatMap(x => x.subNodes)
  requireThat(nodes.filter(n => n.type === "StateVariableDeclaration" &&
    (n as StateVariableDeclaration).variables.some(v => v.name === field)).length === 1,why)
  let slot = 0, offset = 0
  for (const node of nodes) {
    if (node.type !== "StateVariableDeclaration") continue
    for (const v of (node as StateVariableDeclaration).variables) {
      if (v.isDeclaredConst) continue
      const t = v.typeName
      requireThat(t && !v.isImmutable && !v.isTransient,why)
      let size = 0, address = false
      if (t.type === "Mapping" || t.type === "ArrayTypeName" && !t.length) size = 32
      if (t.type === "UserDefinedTypeName" && types.has(t.namePath) && !ambiguous.has(t.namePath)) {
        address = true
        size = 20
      }
      if (t.type === "ElementaryTypeName") {
        address = t.name === "address"
        if (address) size = 20
        if (t.name === "bool" || t.name === "byte") size = 1
        if (t.name === "bytes" || t.name === "string") size = 32
        if (/^bytes\d+$/.test(t.name)) size = +t.name.slice(5)
        if (/^u?int\d*$/.test(t.name)) size = Number(t.name.replace(/^u?int/,"") || 256) / 8
      }
      requireThat(Number.isInteger(size) && size > 0 && size <= 32,why)
      if (offset + size > 32) { slot++; offset = 0 }
      if (v.name === field) {
        requireThat(address && offset === 0,why)
        return slot
      }
      offset += size
    }
  }
  throw Error(why)
}
