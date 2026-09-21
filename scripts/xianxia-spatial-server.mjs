import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  commitXianxiaChoice,
  createXianxiaAgencySession,
  proposeXianxiaChoice,
} from "../dist/src/genres/xianxia/agency.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.join(here, "..", "browser", "xianxia-spatial.html");
const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 8788);

if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}
if (!new Set(["127.0.0.1", "localhost", "::1"]).has(host) && process.env.XIANXIA_ALLOW_EXTERNAL !== "1") {
  throw new Error("Spatial Xianxia refuses non-loopback binding without XIANXIA_ALLOW_EXTERNAL=1");
}

let session = createXianxiaAgencySession();
let scene = 1;
let latestBeat = null;

function state() {
  const protagonist = session.graph.node(session.ids.protagonistId);
  const rival = session.graph.node(session.ids.rivalId);
  const location = session.graph.node(session.ids.locationId);
  if (!protagonist || !rival || !location) throw new Error("Xianxia seed projection is incomplete");

  return {
    schema: "XianxiaSpatialProjection/v1",
    worldId: session.worldId,
    scene,
    protagonist: {
      id: protagonist.id,
      name: protagonist.name,
      qi: Number(protagonist.attributes.qi ?? 0),
      standing: Number(protagonist.attributes.standing ?? 0),
      secrecy: Number(protagonist.attributes.secrecy ?? 0),
      realm: String(protagonist.attributes.realm ?? "unknown"),
      lastAgencyChoice: protagonist.attributes.lastAgencyChoice ?? null,
    },
    rival: { id: rival.id, name: rival.name },
    location: { id: location.id, name: location.name },
    eventCount: session.graph.events().length,
    latestBeat,
    nonClaims: [
      "procedural browser renderer, not Unreal Engine 5",
      "single active locality, not whole-world materialisation",
      "in-memory local session",
    ],
  };
}

function json(response, status = 200) {
  return new Response(JSON.stringify(response), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function handle(req) {
  const url = new URL(req.url);
  if (req.method === "GET" && url.pathname === "/") {
    return new Response(await readFile(htmlPath), {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "content-security-policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'",
      },
    });
  }
  if (req.method === "GET" && url.pathname === "/api/state") return json(state());

  if (req.method === "POST" && url.pathname === "/api/reset") {
    session = createXianxiaAgencySession();
    scene = 1;
    latestBeat = null;
    return json(state());
  }

  if (req.method === "POST" && url.pathname === "/api/choice") {
    let body;
    try { body = await req.json(); } catch { return json({ ok: false, error: "invalid JSON" }, 400); }
    const choice = body?.choice;
    if (!["force", "guile", "restraint"].includes(choice)) {
      return json({ ok: false, error: "choice must be force, guile, or restraint" }, 400);
    }
    const sceneId = "scene:spatial:" + scene;
    const proposal = proposeXianxiaChoice(session, sceneId, choice, "player:browser", new Date().toISOString());
    latestBeat = commitXianxiaChoice(session, proposal, "player:browser", new Date().toISOString());
    scene += 1;
    return json(state());
  }

  return new Response("not found", { status: 404 });
}

const nodeServer = createServer(async (request, response) => {
  try {
    const body = request.method === "POST"
      ? await new Promise((resolve, reject) => {
          const chunks = [];
          request.on("data", chunk => chunks.push(chunk));
          request.on("end", () => resolve(Buffer.concat(chunks)));
          request.on("error", reject);
        })
      : null;

    const webRequest = new Request(`http://${host}:${port}${request.url ?? "/"}`, {
      method: request.method,
      headers: request.headers,
      body: body && body.length ? body : undefined,
    });
    const out = await handle(webRequest);
    response.writeHead(out.status, Object.fromEntries(out.headers.entries()));
    response.end(Buffer.from(await out.arrayBuffer()));
  } catch (error) {
    response.writeHead(500, { "content-type": "application/json" });
    response.end(JSON.stringify({ ok: false, error: String(error) }));
  }
});

nodeServer.listen(port, host, () => {
  console.log(`Xianxia spatial renderer: http://${host}:${port}/`);
});
