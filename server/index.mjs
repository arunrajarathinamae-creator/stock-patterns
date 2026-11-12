// Stock Patterns API server. Dependency-free Node 20+ ESM.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import { buildUniverse } from "./lib/universe.mjs";
import { tradingCalendar, generateMarket } from "./lib/series.mjs";
import { deriveMarket } from "./lib/derive.mjs";
import { initBacktest } from "./lib/backtest.mjs";
import { createApi, sendJSON } from "./lib/api.mjs";
import { hasNseData, loadNseMarket } from "./lib/nse.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(__dirname);
const DIST = path.join(ROOT, "web", "dist");
const PORT = Number(process.env.PORT) || 8787;

const t0 = performance.now();
const MODE = process.env.BP_DATA || (hasNseData() ? "real" : "synthetic");
let dates;
let universe;
let series;
let deriveOpts = {};
let dataInfo = { mode: "synthetic", source: "Seeded synthetic market" };
if (MODE === "real") {
  const real = loadNseMarket();
  dates = real.dates;
  universe = real.universe;
  series = real.stocks;
  deriveOpts = { real: true, realIndices: real.realIndices };
  dataInfo = {
    mode: "real",
    source: real.source,
    fetchedAt: real.fetchedAt,
    failures: real.failures.length,
  };
} else {
  dates = tradingCalendar();
  universe = buildUniverse();
  series = generateMarket(universe, dates);
}
const state = deriveMarket(universe, series, dates, deriveOpts);
state.dataSource = dataInfo;
initBacktest(state);
const buildMs = Math.round(performance.now() - t0);
const AS_OF = dates[dates.length - 1];

const api = createApi(state);
const hasDist = fs.existsSync(path.join(DIST, "index.html"));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

function setCors(req, res) {
  const origin = req.headers.origin || "";
  const ok = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  res.setHeader("Access-Control-Allow-Origin", ok ? origin : "http://localhost:5173");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
  res.setHeader("Access-Control-Max-Age", "86400");
  res.setHeader("Vary", "Origin");
}

function sendText(req, res, status, text) {
  const body = Buffer.from(text);
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": body.length,
  });
  if (req.method === "HEAD") res.end();
  else res.end(body);
}

async function serveStatic(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    sendText(req, res, 405, "Method not allowed");
    return;
  }
  if (!hasDist) {
    sendText(req, res, 404, "Frontend not built. Run `npm run build` to create web/dist.");
    return;
  }
  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    sendText(req, res, 400, "Bad request");
    return;
  }
  let target = path.resolve(DIST, "." + (rel === "/" ? "/index.html" : rel));
  if (!target.startsWith(DIST)) {
    sendText(req, res, 403, "Forbidden");
    return;
  }
  try {
    const stat = await fs.promises.stat(target);
    if (stat.isDirectory()) target = path.join(target, "index.html");
  } catch {
    // SPA history fallback for extension-less routes.
    const last = rel.split("/").pop() || "";
    if (last.includes(".") && rel !== "/") {
      sendText(req, res, 404, "Not found");
      return;
    }
    target = path.join(DIST, "index.html");
  }
  let buf;
  try {
    buf = await fs.promises.readFile(target);
  } catch {
    sendText(req, res, 404, "Not found");
    return;
  }
  const ext = path.extname(target).toLowerCase();
  const headers = {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
  };
  const accept = String(req.headers["accept-encoding"] || "");
  const compressible = /text|javascript|json|svg|xml|font/.test(MIME[ext] || "");
  let out = buf;
  if (buf.length > 1024 && compressible && /\bgzip\b/i.test(accept)) {
    out = zlib.gzipSync(buf, { level: 6 });
    headers["Content-Encoding"] = "gzip";
    headers.Vary = "Accept-Encoding";
  }
  headers["Content-Length"] = out.length;
  res.writeHead(200, headers);
  if (req.method === "HEAD") res.end();
  else res.end(out);
}

const server = http.createServer(async (req, res) => {
  let url;
  try {
    url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  } catch {
    sendJSON(req, res, 400, { ok: false, error: "Bad request" });
    return;
  }
  setCors(req, res);

  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    try {
      await api(req, res, url);
    } catch (err) {
      console.error("[api] unhandled:", err && err.stack ? err.stack : err);
      if (!res.headersSent) sendJSON(req, res, 500, { ok: false, error: "Internal server error" });
      else res.end();
    }
    return;
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    await serveStatic(req, res, url);
  } catch (err) {
    console.error("[static] failed:", err && err.stack ? err.stack : err);
    if (!res.headersSent) sendText(req, res, 500, "Internal server error");
    else res.end();
  }
});

server.on("error", (err) => {
  console.error(`[api] server error: ${err && err.message ? err.message : err}`);
  process.exitCode = 1;
});

server.listen(PORT, () => {
  console.log(
    `[api] listening on http://localhost:${PORT} · ${MODE} data · asOf ${AS_OF} · universe ${universe.length} · indices ${state.indices.length} · built in ${buildMs}ms${hasDist ? " · serving web/dist" : " · web/dist not found"}`,
  );
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
