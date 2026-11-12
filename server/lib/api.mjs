// JSON API. Every response is { ok: true, ... } on success.

import zlib from "node:zlib";
import { screenMatches, SCREEN_DEFS } from "./derive.mjs";
import { runBacktest, DEFAULT_CONFIG } from "./backtest.mjs";
import { slug } from "./universe.mjs";

const STAGE_KEYS = ["forming", "fresh", "climbing", "played", "base"];
const SCREEN_KEYS = new Set([...SCREEN_DEFS.map((s) => s.key), "all"]);
const RANGE_DAYS = { "1W": 5, "1M": 21, "3M": 63, "6M": 126, "1Y": 252, "2Y": 504, "5Y": 1260, MAX: null };
const RANGE_SET = new Set(["1W", "1M", "3M", "6M", "YTD", "1Y", "2Y", "5Y", "MAX"]);
const BREADTH_RANGES = new Set(["1M", "3M", "6M", "YTD", "1Y", "3Y", "5Y", "MAX"]);
const WINDOWS = { "1W": 5, "1M": 21, "3M": 63, "6M": 126, "1Y": 252 };

const r2 = (x) => Math.round((Number.isFinite(x) ? x : 0) * 100) / 100;
const r1 = (x) => Math.round((Number.isFinite(x) ? x : 0) * 10) / 10;
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function sendJSON(req, res, status, body, extraHeaders = {}) {
  const payload = Buffer.from(JSON.stringify(body));
  const accept = String(req.headers["accept-encoding"] || "");
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  };
  let out = payload;
  if (payload.length > 1024 && /\bgzip\b/i.test(accept)) {
    out = zlib.gzipSync(payload, { level: 6 });
    headers["Content-Encoding"] = "gzip";
    headers.Vary = "Accept-Encoding";
  }
  headers["Content-Length"] = out.length;
  res.writeHead(status, headers);
  if (req.method === "HEAD") res.end();
  else res.end(out);
}

function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new ApiError(413, "Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function intParam(sp, name, def, lo, hi) {
  const raw = sp.get(name);
  if (raw == null || raw === "") return def;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new ApiError(400, `Invalid ${name}`);
  return clamp(Math.floor(n), lo, hi);
}

function pickRange(sp, allowed, def) {
  const raw = (sp.get("range") || def).toUpperCase();
  if (!allowed.has(raw)) throw new ApiError(400, `Invalid range: ${raw}`);
  return raw;
}

function rangeStartIndex(range, dates, n) {
  if (range === "MAX") return 0;
  if (range === "YTD") {
    const year = dates[n - 1].slice(0, 4);
    const idx = dates.findIndex((d) => d >= `${year}-01-01`);
    return idx < 0 ? 0 : idx;
  }
  const days = RANGE_DAYS[range] || 126;
  return Math.max(0, n - days);
}

function normalizeBand(raw) {
  const v = String(raw || "").trim().toLowerCase();
  if (!v) return null;
  if (v === "fo" || v === "f&o" || v === "f and o" || v === "fno") return "fo";
  if (v === "20" || v === "20%" || v === "20% band" || v === "20 band" || v === "20band" || v === "20pct") {
    return "20% band";
  }
  if (v === "5" || v === "5%" || v === "5% band" || v === "5 band" || v === "5band" || v === "5pct") {
    return "5% band";
  }
  return null;
}

function parseIsins(sp, max = 40) {
  const raw = sp.get("isins") || "";
  const list = raw
    .split(",")
    .map((s) => decodeURIComponent(s.trim()))
    .filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const isin of list) {
    if (seen.has(isin)) continue;
    seen.add(isin);
    out.push(isin);
    if (out.length >= max) break;
  }
  return out;
}

function trailFromHist(hist, n, days, count = 6) {
  const from = Math.max(0, n - days);
  const to = n - 1;
  const out = [];
  for (let k = 0; k < count; k++) {
    const idx = Math.round(from + ((to - from) * k) / Math.max(1, count - 1));
    out.push(Math.round(hist[Math.max(0, Math.min(n - 1, idx))]));
  }
  return out;
}

function computeMeasures(s, row) {
  const n = s.c.length;
  const atrWindow = Math.min(14, n - 1);
  let trSum = 0;
  for (let k = n - atrWindow; k < n; k++) {
    const prev = s.c[k - 1] || s.c[k];
    const tr = Math.max(s.h[k] - s.l[k], Math.abs(s.h[k] - prev), Math.abs(s.l[k] - prev));
    trSum += tr;
  }
  const atr = trSum / Math.max(1, atrWindow);
  const avgVol = (from, to) => {
    let sum = 0;
    let count = 0;
    for (let k = Math.max(0, from); k <= to; k++) {
      sum += s.v[k];
      count++;
    }
    return count ? sum / count : 0;
  };
  const dryUp = avgVol(n - 10, n - 1) / (avgVol(n - 50, n - 1) || 1);
  const trAvg = (from, to) => {
    let sum = 0;
    let count = 0;
    for (let k = Math.max(1, from); k <= to; k++) {
      const prev = s.c[k - 1];
      sum += Math.max(s.h[k] - s.l[k], Math.abs(s.h[k] - prev), Math.abs(s.l[k] - prev));
      count++;
    }
    return count ? sum / count : 0;
  };
  const tightening = trAvg(n - 10, n - 1) / (trAvg(n - 40, n - 1) || 1);
  let upVol = 0;
  let downVol = 0;
  for (let k = Math.max(1, n - 50); k < n; k++) {
    if (s.c[k] >= s.c[k - 1]) upVol += s.v[k];
    else downVol += s.v[k];
  }
  const upDownVol = upVol / (downVol || 1);
  const overhead = row.base ? Math.max(0, ((row.base.pivot - row.price) / row.price) * 100) : 0;
  return {
    atr: r2(atr),
    dryUp: r2(dryUp),
    tightening: r2(tightening),
    upDownVol: r2(upDownVol),
    overhead: r2(overhead),
  };
}

function makeHits(rows) {
  return rows.map((r) => ({
    isin: r.isin,
    sym: r.sym,
    name: r.name,
    rs: r.rs,
    stage: r.stage,
    price: r.price,
    chg: r.chg,
  }));
}

export function createApi(state) {
  const n = state.dates.length;
  const asOf = state.asOf;

  function filterStocks(sp) {
    const sectorRaw = sp.get("sector") || "";
    const industryRaw = sp.get("industry") || "";
    const q = (sp.get("q") || "").trim().toLowerCase();
    const annOnly = sp.get("ann") === "1";
    const bandRaw = sp.get("band") || "";
    const band = bandRaw ? normalizeBand(bandRaw) : null;
    if (bandRaw && !band) throw new ApiError(400, `Invalid band: ${bandRaw}`);
    const sectorKey = sectorRaw ? slug(sectorRaw) : "";
    const industryKey = industryRaw ? slug(industryRaw) : "";
    return state.rows.filter((row) => {
      if (band && row.band !== band) return false;
      if (sectorKey && slug(row.sector) !== sectorKey) return false;
      if (industryKey && slug(row.industry) !== industryKey) return false;
      if (annOnly && !(row.announcements && row.announcements.length)) return false;
      if (q && !row.sym.toLowerCase().startsWith(q) && !row.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }

  function sortRows(rows, sort, dir) {
    const mult = dir === "asc" ? 1 : -1;
    const get = (r) => {
      if (sort === "name") return r.name.toLowerCase();
      if (sort === "pivot") return r.pivot;
      return r[sort];
    };
    return rows.slice().sort((a, b) => {
      const av = get(a);
      const bv = get(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "string" || typeof bv === "string") {
        return String(av).localeCompare(String(bv)) * mult;
      }
      return (av - bv) * mult;
    });
  }

  const routes = {
    async meta(req, res, url) {
      sendJSON(req, res, 200, {
        ok: true,
        asOf,
        dataSource: state.dataSource || null,
        regime: state.regime,
        health: state.health,
        counts: state.counts,
        screens: state.screens.map((s) => ({
          key: s.key,
          label: s.label,
          count: s.count,
          desc: s.desc,
          rule: s.rule,
        })),
        sectors: state.sectors.map((s) => ({
          key: s.key,
          group: s.group,
          n: s.n,
          rs5: s.rs5,
          mom5: s.mom5,
          leaders: s.leaders,
          breakouts: s.breakouts,
          med_rs: s.med_rs,
          avg_rs: s.avg_rs,
          pct_up: s.pct_up,
          trail: s.trail,
        })),
      });
    },

    async stocks(req, res, url) {
      const sp = url.searchParams;
      const screen = sp.get("screen") || "all";
      if (!SCREEN_KEYS.has(screen)) throw new ApiError(400, `Unknown screen: ${screen}`);
      const sort = sp.get("sort") || "rs";
      if (!["rs", "chg", "price", "mcap", "name", "pivot"].includes(sort)) {
        throw new ApiError(400, `Unknown sort: ${sort}`);
      }
      const dir = (sp.get("dir") || (sort === "name" ? "asc" : "desc")).toLowerCase();
      if (dir !== "asc" && dir !== "desc") throw new ApiError(400, `Invalid dir: ${dir}`);
      const page = intParam(sp, "page", 1, 1, 100000);
      const per = intParam(sp, "per", 24, 1, 100);
      const from = sp.get("from") || null;
      const to = sp.get("to") || null;

      const baseFiltered = filterStocks(sp);
      const counts = {};
      for (const k of STAGE_KEYS) counts[k] = baseFiltered.filter((r) => r.stage === k).length;
      const filtered = baseFiltered.filter((r) => screenMatches(r, screen));
      const sorted = sortRows(filtered, sort, dir);
      const start = (page - 1) * per;
      const body = {
        ok: true,
        total: sorted.length,
        page,
        per,
        counts,
        rows: sorted.slice(start, start + per),
        screen,
        sort,
        dir,
      };
      if (from || to) body.period = { from, to };
      sendJSON(req, res, 200, body);
    },

    async stock(req, res, url, param) {
      const s = state.stockByIsin.get(param);
      if (!s) {
        const idx = state.indexByIsin.get(param);
        if (!idx) throw new ApiError(404, `Unknown stock: ${param}`);
        sendJSON(req, res, 200, {
          ok: true,
          row: idx.row,
          measures: computeMeasures(idx, idx.row),
          peers: idx.memberStocks.slice(0, 8).map((m) => m.row),
          memberships: [idx.name],
          events: [
            {
              d: asOf,
              kind: "index",
              label: idx.name,
              detail: `Index of ${idx.members} constituents`,
            },
          ],
        });
        return;
      }
      sendJSON(req, res, 200, {
        ok: true,
        row: s.row,
        measures: computeMeasures(s, s.row),
        peers: state.peersByIsin.get(s.isin) || [],
        memberships: state.membershipsByIsin.get(s.isin) || [],
        events: s.eventsFull || [],
      });
    },

    async ohlc(req, res, url, param) {
      const entity = state.stockByIsin.get(param) || state.indexByIsin.get(param);
      if (!entity) throw new ApiError(404, `Unknown instrument: ${param}`);
      const range = pickRange(url.searchParams, RANGE_SET, "6M");
      const visibleStart = rangeStartIndex(range, state.dates, n);
      const start = Math.max(0, visibleStart - 220);
      const bars = [];
      for (let k = start; k < n; k++) {
        let oo = r2(entity.o[k]);
        let hh = r2(entity.h[k]);
        let ll = r2(entity.l[k]);
        const cc = r2(entity.c[k]);
        hh = Math.max(hh, oo, cc);
        ll = Math.min(ll, oo, cc);
        bars.push({
          d: state.dates[k],
          o: oo,
          h: hh,
          l: ll,
          c: cc,
          v: Math.round(entity.v[k]),
          rs: entity.rs ? entity.rs[k] : 50,
          ma50: k >= 49 ? r2(entity.ma50[k]) : null,
          ma150: k >= 149 ? r2(entity.ma150[k]) : null,
          ma200: k >= 199 ? r2(entity.ma200[k]) : null,
        });
      }
      sendJSON(req, res, 200, {
        ok: true,
        isin: entity.isin,
        range,
        bars,
        visible: {
          from: state.dates[visibleStart],
          to: state.dates[n - 1],
          bars: n - visibleStart,
          offset: visibleStart - start,
        },
      });
    },

    async cards(req, res, url) {
      const sp = url.searchParams;
      const isins = parseIsins(sp, 120);
      const days = intParam(sp, "days", 110, 20, 260);
      const start = Math.max(0, n - days);
      const dayList = state.dates.slice(start);
      const data = {};
      for (const isin of isins) {
        const entity = state.stockByIsin.get(isin) || state.indexByIsin.get(isin);
        if (!entity) continue;
        const bars = [];
        for (let k = start; k < n; k++) {
          let oo = r2(entity.o[k]);
          let hh = r2(entity.h[k]);
          let ll = r2(entity.l[k]);
          const cc = r2(entity.c[k]);
          hh = Math.max(hh, oo, cc);
          ll = Math.min(ll, oo, cc);
          bars.push({ d: state.dates[k], o: oo, h: hh, l: ll, c: cc, v: Math.round(entity.v[k]) });
        }
        const row = entity.row;
        data[isin] = {
          bars,
          bases: row ? row.bases.slice(-3) : [],
          pivot: row ? row.pivot : null,
        };
      }
      sendJSON(req, res, 200, { ok: true, days: dayList, data });
    },

    async screens(req, res) {
      const h = state.houseResult;
      sendJSON(req, res, 200, {
        ok: true,
        screens: state.screens,
        house: h
          ? {
              screen: h.screen,
              label: h.label,
              trades: h.trades,
              cagr: h.cagr,
              final: h.final,
              multiple: h.multiple,
              maxDD: h.maxDD,
              winRate: h.winRate,
              profitFactor: h.profitFactor,
            }
          : null,
      });
    },

    async indices(req, res, url) {
      const group = (url.searchParams.get("group") || "all").toLowerCase();
      if (!["all", "broad", "sector", "thematic"].includes(group)) {
        throw new ApiError(400, `Unknown index group: ${group}`);
      }
      const order = { broad: 0, sector: 1, thematic: 2 };
      const items = state.indices
        .filter((i) => group === "all" || i.kind === group)
        .slice()
        .sort((a, b) => order[a.kind] - order[b.kind] || b.mcap - a.mcap);
      sendJSON(req, res, 200, {
        ok: true,
        indices: items.map((i) => ({
          ...i.row,
          members: i.members,
          kind: i.kind,
          exchange: i.exchange,
        })),
      });
    },

    async index(req, res, url, param) {
      const entity = state.indexByIsin.get(param);
      if (!entity) throw new ApiError(404, `Unknown index: ${param}`);
      sendJSON(req, res, 200, {
        ok: true,
        row: entity.row,
        members: entity.memberStocks.map((m) => m.row),
        kind: entity.kind,
      });
    },

    async industries(req, res) {
      sendJSON(req, res, 200, {
        ok: true,
        industries: state.industries.map((i) => ({
          key: i.key,
          label: i.label,
          group: i.group,
          n: i.n,
          rs: i.rs,
          medRs: i.medRs,
          avgRs: i.avgRs,
          pctUp: i.pctUp,
          leaders: i.leaders,
          breakouts: i.breakouts,
          trail: i.trail,
          mom: i.mom,
          mom5: i.mom5,
          uptrend: i.uptrend,
          above50: i.above50,
          above200: i.above200,
        })),
      });
    },

    async industry(req, res, url, param) {
      const key = String(param || "").toLowerCase();
      let item = state.industries.find((i) => i.key === key);
      let kind = "industry";
      if (!item) {
        item = state.sectors.find((i) => i.key === key);
        kind = "sector";
      }
      if (!item) throw new ApiError(404, `Unknown industry: ${key}`);
      const rankList = kind === "industry" ? state.industries : state.sectors;
      const rank = rankList.findIndex((i) => i.key === item.key) + 1;
      const rows = item.members.map((m) => m.row).slice().sort((a, b) => b.rs - a.rs);
      const subgroups =
        kind === "industry"
          ? state.industries
              .filter((i) => i.group === item.group)
              .slice()
              .sort((a, b) => b.rs - a.rs)
              .map((i) => ({ key: i.key, label: i.label, n: i.n, rs: i.rs }))
          : state.industries
              .filter((i) => i.group === item.group)
              .slice()
              .sort((a, b) => b.rs - a.rs)
              .map((i) => ({ key: i.key, label: i.label, n: i.n, rs: i.rs }));
      const stateLabel =
        item.mom >= 2 ? "Powering up" : item.mom <= -2 ? "Cooling off" : "Neutral";
      const fromHigh = rows.map((r) => r.fromHigh);
      const stats = {
        pctNearHigh: Math.round((rows.filter((r) => r.fromHigh >= -2).length / rows.length) * 100),
        pctAbove50: Math.round((rows.filter((r) => r.vs50 > 0).length / rows.length) * 100),
        medFromHigh: r1(fromHigh.slice().sort((a, b) => a - b)[fromHigh.length >> 1] || 0),
        medRs: item.medRs,
        leaders: item.leaders,
        breakouts: item.breakouts,
      };
      sendJSON(req, res, 200, {
        ok: true,
        kind,
        industry: {
          key: item.key,
          label: item.label,
          group: item.group,
          n: item.n,
          rs: item.rs,
          medRs: item.medRs,
          avgRs: item.avgRs,
          rank,
          of: rankList.length,
          state: stateLabel,
          mom: item.mom,
          mom5: item.mom5,
          pctUp: item.pctUp,
          leaders: item.leaders,
          breakouts: item.breakouts,
          trail: item.trail,
        },
        subgroups,
        rows,
        stats,
      });
    },

    async breadth(req, res, url) {
      const range = pickRange(url.searchParams, BREADTH_RANGES, "6M");
      let series;
      if (range === "1M") series = state.breadthDaily.slice(-21);
      else if (range === "3M") series = state.breadthDaily.slice(-63);
      else if (range === "6M") series = state.breadthDaily.slice(-126);
      else if (range === "YTD") {
        const year = asOf.slice(0, 4);
        series = state.breadthDaily.filter((p) => p.d.startsWith(year));
      } else if (range === "1Y") series = state.breadthWeekly.slice(-52);
      else if (range === "3Y") series = state.breadthWeekly.slice(-156);
      else if (range === "5Y") series = state.breadthWeekly.slice(-260);
      else series = state.breadthWeekly;
      if (!series.length) series = state.breadthDaily.slice(-1);
      const first = series[0];
      const latest = state.latestBreadth;
      const chg = {
        uptrend: r1(latest.uptrend - first.uptrend),
        above50: r1(latest.above50 - first.above50),
        above200: r1(latest.above200 - first.above200),
        fromHigh: r1(latest.fromHigh - first.fromHigh),
        fromLow: r1(latest.fromLow - first.fromLow),
      };
      sendJSON(req, res, 200, {
        ok: true,
        asOf,
        universe: state.rows.length,
        range,
        series,
        latest: { ...latest, chg },
      });
    },

    async sectors(req, res, url) {
      const win = (url.searchParams.get("window") || "1M").toUpperCase();
      if (!WINDOWS[win]) throw new ApiError(400, `Invalid window: ${win}`);
      const days = WINDOWS[win];
      const groups = state.sectors
        .map((s) => ({
          key: s.key,
          group: s.group,
          n: s.n,
          rs: s.medRs,
          medRs: s.medRs,
          mom: Math.round(s.hist[n - 1] - s.hist[Math.max(0, n - 1 - days)]),
          leaders: s.leaders,
          breakouts: s.breakouts,
          pctUp: s.pctUp,
          trail: trailFromHist(s.hist, n, days, 6),
        }))
        .sort((a, b) => b.rs - a.rs);
      sendJSON(req, res, 200, { ok: true, window: win, groups });
    },

    async rotation(req, res, url) {
      const raw = (url.searchParams.get("window") || "1M").toUpperCase();
      const win = WINDOWS[raw] ? raw : "1M";
      const days = WINDOWS[win];
      const groups = state.sectors.map((s) => ({
        key: s.key,
        group: s.group,
        rs: s.medRs,
        mom: Math.round(s.hist[n - 1] - s.hist[Math.max(0, n - 1 - days)]),
        n: s.n,
      }));
      sendJSON(req, res, 200, {
        ok: true,
        window: win,
        quadrants: groups,
        windows: ["1W", "1M", "3M", "6M"],
      });
    },

    async backtestHouse(req, res) {
      sendJSON(req, res, 200, { ok: true, result: state.houseResult });
    },

    async backtestRun(req, res) {
      if (req.method !== "POST") throw new ApiError(405, "Use POST");
      let body;
      try {
        body = JSON.parse((await readBody(req)) || "{}");
      } catch (err) {
        if (err instanceof ApiError) throw err;
        throw new ApiError(400, "Invalid JSON body");
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new ApiError(400, "Invalid JSON body");
      }
      const cfg = { ...DEFAULT_CONFIG };
      if (body.screen !== undefined) {
        if (!SCREEN_KEYS.has(body.screen)) throw new ApiError(400, `Unknown screen: ${body.screen}`);
        cfg.screen = body.screen;
      }
      const number = (key, lo, hi, int = false) => {
        if (body[key] === undefined || body[key] === null || body[key] === "") return;
        const v = Number(body[key]);
        if (!Number.isFinite(v)) throw new ApiError(400, `Invalid ${key}`);
        if (v < lo || v > hi) throw new ApiError(400, `${key} must be between ${lo} and ${hi}`);
        cfg[key] = int ? Math.round(v) : v;
      };
      number("stop", 3, 15);
      number("cost", 0, 2);
      number("capital", 50000, 1_000_000_000);
      number("positions", 1, 20, true);
      number("risk", 0.25, 3);
      number("cap", 5, 100);
      number("turnover", 1, 100);
      if (body.exit !== undefined) {
        const exit = String(body.exit);
        if (!["dma20", "dma50", "fixed20", "trail", "stop"].includes(exit))
          throw new ApiError(400, `Invalid exit: ${exit}`);
        cfg.exit = exit;
      }
      if (body.sizing !== undefined) {
        const sizing = String(body.sizing);
        if (!["risk", "equal"].includes(sizing)) throw new ApiError(400, `Invalid sizing: ${sizing}`);
        cfg.sizing = sizing;
      }
      if (body.benchmark !== undefined) {
        const benchmark = String(body.benchmark);
        if (!["nifty500", "nifty50", "sensex"].includes(benchmark))
          throw new ApiError(400, `Invalid benchmark: ${benchmark}`);
        cfg.benchmark = benchmark;
      }
      const dateArg = (key) => {
        if (body[key] === undefined || body[key] === null || body[key] === "") return;
        const value = String(body[key]);
        const parsed = new Date(`${value}T00:00:00Z`);
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          Number.isNaN(parsed.getTime()) ||
          parsed.toISOString().slice(0, 10) !== value
        ) {
          throw new ApiError(400, `Invalid ${key} date`);
        }
        cfg[key] = value;
      };
      dateArg("from");
      dateArg("to");
      const firstDate = state.dates[0];
      const lastDate = state.dates[state.dates.length - 1];
      if (cfg.from && (cfg.from < firstDate || cfg.from > lastDate))
        throw new ApiError(400, `from must be between ${firstDate} and ${lastDate}`);
      if (cfg.to && (cfg.to < firstDate || cfg.to > lastDate))
        throw new ApiError(400, `to must be between ${firstDate} and ${lastDate}`);
      if (cfg.from && cfg.to && cfg.from > cfg.to)
        throw new ApiError(400, "from must be on or before to");
      const result = runBacktest(state, cfg);
      sendJSON(req, res, 200, { ok: true, result });
    },

    async search(req, res, url) {
      const q = (url.searchParams.get("q") || "").trim().toLowerCase();
      let hits;
      if (!q) {
        hits = state.rows.slice().sort((a, b) => b.rs - a.rs).slice(0, 8);
      } else {
        const prefix = state.rows
          .filter((r) => r.sym.toLowerCase().startsWith(q))
          .sort((a, b) => b.rs - a.rs);
        const seen = new Set(prefix.map((r) => r.isin));
        const name = state.rows
          .filter((r) => !seen.has(r.isin) && r.name.toLowerCase().includes(q))
          .sort((a, b) => b.rs - a.rs);
        hits = prefix.concat(name).slice(0, 12);
      }
      sendJSON(req, res, 200, { ok: true, hits: makeHits(hits) });
    },

    async announcements(req, res, url) {
      const limit = intParam(url.searchParams, "limit", 20, 1, 100);
      sendJSON(req, res, 200, { ok: true, items: state.announcements.slice(0, limit) });
    },

    async compare(req, res, url) {
      const sp = url.searchParams;
      const isins = parseIsins(sp, 8);
      if (!isins.length) throw new ApiError(400, "isins is required");
      const range = pickRange(sp, RANGE_SET, "1Y");
      const start = rangeStartIndex(range, state.dates, n);
      const dayList = state.dates.slice(start);
      const series = {};
      const rows = [];
      for (const isin of isins) {
        const entity = state.stockByIsin.get(isin) || state.indexByIsin.get(isin);
        if (!entity) continue;
        const baseClose = entity.c[start] || 1;
        const vals = [];
        for (let k = start; k < n; k++) vals.push(r2((entity.c[k] / baseClose) * 100));
        series[isin] = vals;
        rows.push(entity.row);
      }
      sendJSON(req, res, 200, { ok: true, range, days: dayList, series, rows });
    },

    async health(req, res) {
      sendJSON(req, res, 200, {
        ok: true,
        asOf,
        universe: state.rows.length,
        indices: state.indices.length,
      });
    },
  };

  async function handle(req, res, url) {
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    const parts = pathname.split("/").filter(Boolean);
    if (parts[0] !== "api") return false;
    try {
      const head = parts[1] || "";
      let param = "";
      if (parts[2]) {
        try {
          param = decodeURIComponent(parts[2]);
        } catch {
          throw new ApiError(400, "Invalid URL parameter");
        }
      }
      if (head === "meta" && parts.length === 2) return await routes.meta(req, res, url), true;
      if (head === "stocks" && parts.length === 2) return await routes.stocks(req, res, url), true;
      if (head === "stock" && parts.length === 3) return await routes.stock(req, res, url, param), true;
      if (head === "ohlc" && parts.length === 3) return await routes.ohlc(req, res, url, param), true;
      if (head === "cards" && parts.length === 2) return await routes.cards(req, res, url), true;
      if (head === "screens" && parts.length === 2) return await routes.screens(req, res, url), true;
      if (head === "indices" && parts.length === 2) return await routes.indices(req, res, url), true;
      if (head === "index" && parts.length === 3) return await routes.index(req, res, url, param), true;
      if (head === "industries" && parts.length === 2) return await routes.industries(req, res, url), true;
      if (head === "industry" && parts.length === 3) return await routes.industry(req, res, url, param), true;
      if (head === "breadth" && parts.length === 2) return await routes.breadth(req, res, url), true;
      if (head === "sectors" && parts.length === 2) return await routes.sectors(req, res, url), true;
      if (head === "rotation" && parts.length === 2) return await routes.rotation(req, res, url), true;
      if (head === "backtest" && param === "house" && parts.length === 3) {
        return await routes.backtestHouse(req, res, url), true;
      }
      if (head === "backtest" && param === "run" && parts.length === 3) {
        return await routes.backtestRun(req, res, url), true;
      }
      if (head === "search" && parts.length === 2) return await routes.search(req, res, url), true;
      if (head === "announcements" && parts.length === 2) {
        return await routes.announcements(req, res, url), true;
      }
      if (head === "compare" && parts.length === 2) return await routes.compare(req, res, url), true;
      if (head === "health" && parts.length === 2) return await routes.health(req, res, url), true;
      sendJSON(req, res, 404, { ok: false, error: `Unknown API endpoint: ${pathname}` });
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        sendJSON(req, res, err.status, { ok: false, error: err.message });
      } else {
        console.error("[api] handler failed:", err && err.stack ? err.stack : err);
        sendJSON(req, res, 500, { ok: false, error: "Internal server error" });
      }
      return true;
    }
  }

  return handle;
}
