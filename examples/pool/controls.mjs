// A local teaching chain. Times are hours and a call sends no money.
export function execute(state, call) {
  if (call.to !== "pool:clock" || call.value !== "0") throw Error("Wrong destination or amount")
  if (["0x01","0x03","0x04"].includes(call.data) && call.from === state.council) {
    state.due = state.hour + state.delay
    state.pending = call.data
  } else if (call.data === "0x02" && state.due !== undefined && state.hour >= state.due) {
    if (state.pending === "0x01") state.freezer.needs = 1
    if (state.pending === "0x03") freeze(state,"pool:clock")
    if (state.pending === "0x04") setLimit(state,"pool:clock",0)
    delete state.pending
    delete state.due
  } else throw Error("This call is not ready")
  return {call,hour:state.hour,threshold:state.freezer.needs,accepted:true}
}

export function freeze(state, sender) {
  if (sender !== "pool:freezer" && sender !== "pool:clock") throw Error("Only the freezer or clock can freeze")
  state.operator = undefined
}

export function setLimit(state, sender, limit) {
  if (!sender || sender !== state.operator && sender !== "pool:clock") throw Error("Only the operator or clock can set the limit")
  state.limit = limit
}

export function simulate(initial,plan) {
  const state = structuredClone(initial)
  const receipts = plan.map(({hour,call}) => {
    if (hour < state.hour) throw Error("Time cannot go backwards")
    state.hour = hour
    return execute(state,call)
  })
  return {state,receipts}
}
