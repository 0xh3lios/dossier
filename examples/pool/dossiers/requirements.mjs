export const twoKeys = {
  cases({authority,deployments}) {
    const item = "controls/Pool.freezer"
    const known = authority.controls.rights.some(r => "controls/" + r.id === item)
    const expected = [], missing = []
    for (const d of deployments.controls) {
      const on = d.network + ":" + d.address
      if (!d.contract) missing.push(on + " has no contract version")
      if (d.contract === "controls/Pool" && known) expected.push({on,item})
    }
    if (!known) missing.push("Pool.freezer has no definition")
    expected.sort((a,b) => Buffer.compare(Buffer.from(a.on),Buffer.from(b.on)))
    return {expected,complete:!missing.length,missing:missing.sort()}
  },
  test({item,on},r) {
    const matches = x => x.on === on && x.right === item
    const holders = r.holders.filter(matches)
    let unknown = !r.complete.some(matches)
    if (!unknown && !holders.length) return {result:"fails",note:"The pool has no freezer."}
    for (const {who} of holders) {
      const d = r.accounts[who]
      if (d?.kind === "key" || d?.kind === "safe" && d.needs < 2)
        return {result:"fails",note:who + " can freeze with one signature."}
      const module = d?.modules?.find(m => r.accounts[m]?.kind === "key")
      if (module) return {result:"fails",note:module + " can freeze through the Safe without owner signatures."}
      if (d?.kind !== "safe" || d.modules?.length !== 0 || d.owners.some(o => r.accounts[o]?.kind !== "key")) unknown = true
    }
    return unknown ? {result:"not read",note:"Check the full freezer list and its signing keys."} :
      {result:"holds",note:"Every freezer needs at least two distinct keys."}
  }
}
