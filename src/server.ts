import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { dossierId } from "./layout.ts";
import { readNavigation } from "./navigation.ts";
import { readCatalog, related, sourceDetails, search } from "./query.ts";

const assets = new Map([
  ["/", ["index.html", "text/html"]],
  ["/app.js", ["app.js", "text/javascript"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/lookup.css", ["lookup.css", "text/css"]],
  ["/check.css", ["check.css", "text/css"]],
]);

export async function explore(root: string, port: number, selector?: string) {
  const focus = selector === undefined ? undefined : dossierId(root, selector);
  const server = createServer((request, response) => {
    function send(status: number, body: string, type = "text/plain") {
      let policy = "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'";
      if (type === "text/html") {
        // React Aria uses this nonce for touch interaction and dialog scroll styles.
        const nonce = randomBytes(16).toString("base64");
        policy += `; style-src 'self' 'nonce-${nonce}'`;
        body = body.replace("<head>", `<head><meta name="csp-nonce" nonce="${nonce}">`);
      }
      response.writeHead(status, {
        "Content-Type": type + "; charset=utf-8", "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store", "Cross-Origin-Resource-Policy": "same-origin",
        "Content-Security-Policy": policy,
      });
      response.end(body);
    }
    try {
      const host = "127.0.0.1:" + request.socket.localPort;
      if (request.headers.host !== host) return send(403, "Use http://" + host);
      if (request.method !== "GET") return send(405, "Read-only Explorer");
      const url = new URL(request.url!, "http://" + host);
      const asset = assets.get(url.pathname);
      if (asset) return send(200, readFileSync(new URL("../explorer/" + asset[0], import.meta.url), "utf8"), asset[1]);
      const params = url.searchParams;
      if (url.pathname === "/api/catalog") {
        const catalog = readCatalog(root, params.get("address") ?? undefined, focus);
        const view = params.get("navigation") === "1" && !params.has("address")
          ? focus ? {...catalog, focus} : {...catalog, navigation:readNavigation(root, catalog.dossiers)} : catalog;
        return send(200, JSON.stringify(view), "application/json");
      }
      if (url.pathname === "/api/related") {
        const links = related(root, params.get("address") ?? "", {
          direct: true, focus,
          limit: params.has("limit") ? Number(params.get("limit")) : undefined,
          offset: params.has("offset") ? Number(params.get("offset")) : undefined,
        });
        return send(200, JSON.stringify(links), "application/json");
      }
      if (url.pathname === "/api/search") {
        const hits = search(root, params.get("q") ?? "", {
          focus, kind: params.get("kind") ?? undefined,
          limit: params.has("limit") ? Number(params.get("limit")) : undefined,
          offset: params.has("offset") ? Number(params.get("offset")) : undefined,
        });
        return send(200, JSON.stringify(hits), "application/json");
      }
      if (url.pathname === "/api/source") {
        const path = params.get("path");
        const source = path ? sourceDetails(root, path, focus) : undefined;
        if (source?.pin) {
          response.setHeader("X-Dossier-Repository", encodeURIComponent(source.pin.repository));
          response.setHeader("X-Dossier-Commit", source.pin.commit);
          response.setHeader("X-Dossier-SHA256", source.pin.sha256);
        }
        if (source) return send(200, source.text);
      }
      send(404, "Unknown workspace resource");
    } catch (error) {
      send(400, error instanceof Error ? error.message : String(error));
    }
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Expected a local server port");
  return { server, url: "http://127.0.0.1:" + address.port + "/" };
}
