import { randomBytes } from "node:crypto"
import { createServer } from "node:http"
import { once } from "node:events"
import { resolve } from "node:path"
import { setImmediate } from "node:timers/promises"
import { raw, read } from "./files.ts"
import { commandLine } from "./commands.ts"
import { Answers } from "./answers.ts"
import { reader, source } from "./pages.ts"
import { catalog } from "./catalog.ts"
import { passage } from "./passages.ts"
import { load, type Workspace } from "./workspace.ts"
import { requireThat } from "./schema.ts"

const assets = new Map([["/","index.html"],["/index.html","index.html"],["/app.js","app.js"],["/style.css","style.css"],["/inter.woff2","inter.woff2"]])
const mime = {html:"text/html; charset=utf-8",js:"text/javascript; charset=utf-8",css:"text/css; charset=utf-8",woff2:"font/woff2"}
const options:Record<string,string[]> = {
  page:["tab"],directory:["reading","owner"],results:[],source:["full"],catalog:[],code:[],
  find:[],read:[],ask:["on","per","reading"],verify:["unread","standing","missingSources"],guide:[]
}

// Use the same checks as the terminal. Yield between batches and share one
// promise across simultaneous visits. A new snapshot gets its own lists.
async function review(answers:Answers, ids:string[], signal:AbortSignal, standing=false, missing=false) {
  const steps = answers.checks(ids,true,standing,missing)
  while (!signal.aborted) {
    const end = performance.now()+6
    do {
      const step = steps.next()
      if (step.done) return step.value
    } while (performance.now() < end)
    await setImmediate()
  }
  throw Error("The records changed. Ask again.")
}

export function snapshot(w:Workspace) {
  const answers = new Answers(w), views = reader(w,answers)
  const start = w.entries.has("workspace") && views.page("workspace")
  answers.prepareSearch()
  const control = new AbortController()
  const lists = review(answers,[],control.signal).then(rows => ({
    rows, full:Buffer.from(JSON.stringify(rows))
  }))
  let rows:Buffer | undefined
  // Cancellation can precede the first review request.
  lists.catch(() => {})
  async function answer(command:string,q:URLSearchParams) {
    requireThat(Object.hasOwn(options,command),"Choose a reader request")
    const args = q.getAll("arg"), flags:string[] = []
    for (const [key,value] of q) {
      requireThat(!value.startsWith("--"),"Supply a value without command options")
      if (key === "arg") continue
      requireThat(options[command].includes(key) && q.getAll(key).length === 1,"Check the reader parameters")
      if (command === "ask") flags.push("--"+key,value)
    }
    const arg = args[0], option = (key:string) => q.get(key) ?? undefined
    if (["read","source","page","code"].includes(command)) requireThat(args.length === 1,"Choose one address.")
    if (command === "find" || command === "results") requireThat(args.join(" ").trim(),"Supply search words.")
    switch (command) {
      case "page":
        requireThat(["behaviors","authority","evidence",undefined].includes(option("tab")),"Choose a dossier tab.")
        return arg === "workspace" && start ? start : views.page(arg,option("tab"))
      case "directory":
        requireThat(!args.length,"Choose a reading or dossier.")
        return views.directory(option("reading"),option("owner"))
      case "source":
        requireThat(!q.has("full") || q.get("full") === "yes","Use full=yes for the whole file.")
        return source(w,arg,q.has("full"))
      case "catalog": {
        requireThat(!args.length,"The catalog takes no address.")
        const {rows:{mistakes,run,handbook}} = await lists
        return rows ??= Buffer.from(JSON.stringify({...catalog(w,answers,views.chain),attention:{mistakes,run,handbook:handbook ?? []}}))
      }
      case "code":
        // The check of the whole file comes first. Only files that a record lists can be read.
        source(w,arg.split(/#|::/)[0])
        return passage(w,arg)
      case "results": return views.find(args)
      case "find": return answers.find(args)
      case "read": return answers.read(arg)
      case "verify": {
        requireThat(!q.has("unread") || q.get("unread") === "true","Use unread=true for the addresses.")
        requireThat(!q.has("standing") || q.get("standing") === "true","Use standing=true for the map.")
        requireThat(!q.has("missingSources") || q.get("missingSources") === "true","Use missingSources=true for the list.")
        if (!args.length && q.has("unread") && !q.has("standing") && !q.has("missingSources")) return (await lists).full
        const result = args.length || q.has("standing") || q.has("missingSources") ?
          await review(answers,args,control.signal,q.has("standing"),q.has("missingSources")) : (await lists).rows
        return q.has("unread") ? result : {...result,unread:result.unread.map(({dossier,count}) => ({dossier,count}))}
      }
      default: return commandLine([command,...args,...flags,"--root",w.root],w)
    }
  }
  return {w,answer,lists,close:() => control.abort()}
}

export async function serve(root:string,port=0,loaded?:Workspace) {
  requireThat(Number.isInteger(port) && port >= 0 && port <= 65535,"Choose a local port")
  let current = snapshot(loaded ?? load(root))
  let url = "", visit = 0
  const started = randomBytes(4).toString("hex")
  const server = createServer(async (req,res) => {
    const send = (code:number,data:unknown) => {
      const body = Buffer.isBuffer(data) ? data : JSON.stringify(data)
      res.writeHead(code,{"Content-Type":"application/json; charset=utf-8"})
      res.end(body)
    }
    res.setHeader("Cache-Control","no-store")
    res.setHeader("X-Content-Type-Options","nosniff")
    const policy = "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'"
    res.setHeader("Content-Security-Policy",policy)
    if (req.method !== "GET") return send(405,{error:"Use GET"})
    // People and the app's own browser also write localhost. Both names mean this computer only.
    const local = [url,url.replace("127.0.0.1","localhost")]
    if (!url || !local.includes("http://"+req.headers.host) || req.headers.origin && !local.includes(req.headers.origin))
      return send(403,{error:"Open "+url})
    try {
      const u = new URL(req.url!,url)
      const asset = assets.get(u.pathname)
      if (asset) {
        const folder = resolve(import.meta.dirname,"../explorer")
        let content:string | Buffer = raw(folder,asset)
        if (asset === "index.html") {
          // The controls add a style element of their own. Only this page may do that.
          const nonce = randomBytes(16).toString("base64")
          content = read(folder,asset).replace("<head>",`<head><meta property="csp-nonce" nonce="${nonce}">`)
          res.setHeader("Content-Security-Policy",policy+`; style-src 'self' 'nonce-${nonce}'`)
        }
        res.writeHead(200,{"Content-Type":mime[asset.split(".").at(-1) as keyof typeof mime]})
        res.end(content)
        return
      }
      const command = /^\/api\/(\w+)$/.exec(u.pathname)?.[1]
      if (!command || command !== "version" && !Object.hasOwn(options,command)) return send(404,{error:"Choose a reader request"})
      if (current.w.inputs.changed()) {
        const next = snapshot(load(root,current.w.inputs))
        current.close()
        current = next
        visit++
      }
      // An open page asks for this to learn that the files have changed.
      if (command === "version") return send(200,{version:started+"-"+visit})
      send(200,await current.answer(command,u.searchParams))
    } catch (err) { send(400,{error:err instanceof Error ? err.message : String(err)}) }
  })
  server.on("close",() => current.close())
  server.listen(port,"127.0.0.1")
  await once(server,"listening")
  const addr = server.address()
  requireThat(addr && typeof addr !== "string","Cannot start the local reader")
  url = "http://127.0.0.1:"+addr.port
  // The fixed port already serves other pages during preparation. Report
  // readiness once the first review page is as cheap as later visits.
  for (;;) {
    const first = current
    try { await first.lists }
    catch (error) {
      if (current !== first) continue
      server.close()
      throw error
    }
    if (current === first) break
  }
  return {url,server}
}
