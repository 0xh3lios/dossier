import { order } from "../files.ts"
import { check, instant, requireThat } from "../schema.ts"

export type Review = {
  judgment: "accept" | "object"
  as: "author" | "reader"
  time: string
  because?: string
  words: string
  below: Record<string,string>
}
export type Attack = { prior:string, runs:string[], found:string, time:string, words:string }
export type Reviews = { read?:Record<string,Review>, attacked?:Record<string,Attack> }

export function reviews(value:unknown,file:string) {
  const data = check<Reviews>("reviews",value,file)
  for (const rows of [data.read,data.attacked]) {
    const keys = Object.keys(rows ?? {})
    keys.forEach((key,i) => {
      instant(rows![key].time,file)
      requireThat(!i || order(keys[i-1],key) < 0,file + ". Sort the subjects by address.")
    })
  }
  return data
}
