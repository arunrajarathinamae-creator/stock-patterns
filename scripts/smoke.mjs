#!/usr/bin/env node
// End-to-end smoke test: boots the API on a private port, exercises every
// endpoint, validates the contract shape, and exits non-zero on any failure.

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = Number(process.env.SMOKE_PORT) || 20000 + Math.floor(Math.random() * 2000);
const BASE = `http://127.0.0.1:${PORT}`;
const DIST_INDEX = path.join(ROOT, "web", "dist", "index.html");
const hasDist = fs.existsSync(DIST_INDEX);

let checks = 0;
function check(cond, message) {
  checks++;
  if (!cond) throw new Error(message);
}
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const child = spawn(process.execPath, ["server/index.mjs"], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT) },
  stdio: ["ignore", "pipe", "pipe"],
});
let stdout = "";
let stderr = "";
child.stdout.on("data", (d) => {
  stdout += String(d);
});
child.stderr.on("data", (d) => {
  stderr += String(d);
});

async function fetchJSON(pathname, init) {
  const res = await fetch(`${BASE}${pathname}`, init);
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`${pathname} did not return JSON (status ${res.status}): ${text.slice(0, 160)}`);
  }
  return { res, body };
}

async function get(pathname) {
  const { res, body } = await fetchJSON(pathname);
  check(res.status === 200, `${pathname} status ${res.status}`);
  check(body.ok === true, `${pathname} missing ok:true`);
  return body;
}

async function expectStatus(pathname, status, init) {
  const { res, body } = await fetchJSON(pathname, init);
  check(res.status === status, `${pathname} expected ${status}, got ${res.status}`);
  check(body.ok === false, `${pathname} error response must be ok:false`);
  return body;
}

async function main() {
  let ready = false;
  for (let i = 0; i < 300; i++) {
    try {
      const res = await fetch(`${BASE}/api/meta`);
      if (res.ok) {
        ready = true;
        break;
      }
    } catch {
      /* server still building */
    }
    if (child.exitCode != null) break;
    await sleep(100);
  }
  if (!ready) {
    throw new Error(`server did not become ready\nstdout:\n${stdout}\nstderr:\n${stderr}`);
  }
  const startupMs = (() => {
    const m = stdout.match(/built in (\d+)ms/);
    return m ? Number(m[1]) : null;
  })();
  console.log(`startup: ${startupMs == null ? "?" : `${startupMs}ms`} | port ${PORT}`);

  /* ------------------------------ meta ------------------------------ */
  const meta = await get("/api/meta");
  check(/^\d{4}-\d{2}-\d{2}$/.test(meta.asOf), `meta.asOf is ${meta.asOf}`);
  check(meta.health.universe >= 300 && meta.health.universe <= 1000, `meta.health.universe is ${meta.health.universe}`);
  check(
    meta.counts.forming >= Math.round(meta.health.universe * 0.15) &&
      meta.counts.forming <= Math.round(meta.health.universe * 0.6),
    `forming count ${meta.counts.forming}`,
  );
  check(
    meta.counts.fresh >= Math.round(meta.health.universe * 0.01) &&
      meta.counts.fresh <= Math.round(meta.health.universe * 0.08),
    `fresh count ${meta.counts.fresh}`,
  );
  check(
    meta.counts.climbing >= Math.round(meta.health.universe * 0.015) &&
      meta.counts.climbing <= Math.round(meta.health.universe * 0.1),
    `climbing count ${meta.counts.climbing}`,
  );
  check(
    meta.counts.played >= Math.round(meta.health.universe * 0.02) &&
      meta.counts.played <= Math.round(meta.health.universe * 0.15),
    `played count ${meta.counts.played}`,
  );
  check(
    meta.counts.forming + meta.counts.fresh + meta.counts.climbing + meta.counts.played + meta.counts.base ===
      meta.health.universe,
    "stage counts do not sum to the universe",
  );
  check(meta.screens.length >= 10, "meta.screens too short");
  check(meta.sectors.length >= 10 && meta.sectors.length <= 30, `meta.sectors length ${meta.sectors.length}`);
  check(typeof meta.regime === "string" && meta.regime.length > 0, "meta.regime missing");
  console.log(
    `meta: ${meta.health.universe} stocks | ${meta.regime} | stages ${meta.counts.forming}/${meta.counts.fresh}/${meta.counts.climbing}/${meta.counts.played}/${meta.counts.base} | leaders ${meta.health.leaders}`,
  );

  /* ----------------------------- stocks ----------------------------- */
  const all = await get("/api/stocks?screen=all&per=100&page=1");
  check(all.total === meta.health.universe, `all stocks total ${all.total}`);
  check(all.per === 100 && all.page === 1, "stocks paging metadata wrong");
  check(all.rows.length === 100, `stocks row page length ${all.rows.length}`);
  const row = all.rows[0];
  for (const key of [
    "isin", "sym", "name", "sector", "industry", "price", "chg", "asOf", "o", "h", "l",
    "volume", "mcap", "rs", "dma50", "dma150", "dma200", "vs50", "vs150", "vs200",
    "fromHigh", "aboveLow", "inUptrend", "leader", "stage", "stageLabel", "base",
    "bases", "pivot", "squats", "shakeouts", "poweringUp", "coolingOff", "band",
    "spark", "announcements", "earnings",
  ]) {
    check(key in row, `StockRow missing ${key}`);
  }
  check(row.asOf === meta.asOf, "row.asOf wrong");
  check(row.spark.length === 110, `spark length ${row.spark.length}`);
  check(row.h >= Math.max(row.o, row.price) && row.l <= Math.min(row.o, row.price), "row OHLC inconsistent");
  check(row.pivot === (row.base ? row.base.pivot : null), "row.pivot !== base.pivot");
  check(row.stage === "base" ? row.base === null : row.base !== null, "stage/base mismatch");
  if (row.base) {
    const expectedDepth = Math.round(((row.base.pivot - row.base.lo) / row.base.pivot) * 10000) / 100;
    check(Math.abs(expectedDepth - row.base.depth) < 0.02, "base.depth inconsistent");
    check(row.base.weeks >= 1, "base.weeks < 1");
  }
  check(row.bases.length <= 8, "more than 8 bases returned");
  check(row.announcements.length <= 2, "too many row announcements");

  const stageCountTotals = {};
  for (const key of ["forming", "fresh", "climbing", "played", "base", "vcp", "leaders", "high52", "pullback", "squat", "powering"]) {
    const r = await get(`/api/stocks?screen=${key}&per=1`);
    check(r.counts && typeof r.counts.forming === "number", `${key} response missing counts`);
    check(Array.isArray(r.rows), `${key} rows missing`);
    stageCountTotals[key] = r.total;
    if (["forming", "fresh", "climbing", "played", "base"].includes(key)) {
      check(r.total === r.counts[key], `${key} total ${r.total} != counts ${r.counts[key]}`);
    }
    if (r.rows[0]) check(r.rows[0].stage === key || !["forming", "fresh", "climbing", "played", "base"].includes(key), `${key} returned wrong stage`);
  }
  console.log(`screens: ${Object.entries(stageCountTotals).map(([k, v]) => `${k}=${v}`).join(" ")}`);

  const freshRows = await get("/api/stocks?screen=fresh&per=100");
  check(
    freshRows.total >= Math.round(meta.health.universe * 0.01) &&
      freshRows.total <= Math.round(meta.health.universe * 0.08),
    `fresh total ${freshRows.total}`,
  );
  check(
    freshRows.rows.every((r) => r.base && r.base.out && r.base.end && ["extended", "broken"].includes(r.base.status)),
    "fresh row has no genuine breakout base",
  );
  check(freshRows.rows.every((r) => r.price > r.pivot * 1.005), "fresh row is not above its pivot by 0.5%");
  const freshDistances = freshRows.rows.map((r) => ((r.price / r.pivot - 1) * 100));
  console.log(
    `fresh: ${freshRows.total} rows · above pivot ${Math.min(...freshDistances).toFixed(2)}%–${Math.max(...freshDistances).toFixed(2)}%`,
  );

  const climbingRows = await get("/api/stocks?screen=climbing&per=100");
  check(climbingRows.rows.every((r) => r.price > r.pivot), "climbing row below its pivot");
  check(
    climbingRows.rows.every((r) => r.base && r.base.out && ["extended", "broken"].includes(r.base.status)),
    "climbing row has no breakout base",
  );

  const playedRows = await get("/api/stocks?screen=played&per=100");
  check(
    playedRows.rows.every((r) => r.base && ["extended", "broken"].includes(r.base.status)),
    "played row has an invalid base status",
  );

  for (const sort of ["rs", "chg", "price", "mcap", "name", "pivot"]) {
    const r = await get(`/api/stocks?screen=all&per=5&sort=${sort}&dir=${sort === "name" ? "asc" : "desc"}`);
    check(r.rows.length === 5, `sort ${sort} rows`);
  }
  const page1 = await get("/api/stocks?screen=all&per=5&page=1&sort=rs&dir=desc");
  const page2 = await get("/api/stocks?screen=all&per=5&page=2&sort=rs&dir=desc");
  check(page1.rows[0].isin !== page2.rows[0].isin, "paging returns the same rows");

  const sectorName = meta.sectors[0].group;
  const sectorFiltered = await get(`/api/stocks?screen=all&per=100&sector=${encodeURIComponent(sectorName)}`);
  check(sectorFiltered.total > 0, "sector filter returned no stocks");
  check(sectorFiltered.rows.every((r) => r.sector === sectorName), "sector filter leaked other sectors");

  const industries = await get("/api/industries");
  check(
    industries.industries.length >= 15 && industries.industries.length <= 80,
    `industries length ${industries.industries.length}`,
  );
  check(
    industries.industries.every(
      (i) => typeof i.uptrend === "number" && typeof i.above50 === "number" && typeof i.above200 === "number",
    ),
    "industry breadth percentages missing",
  );
  const industry = industries.industries[0];
  const industryFiltered = await get(`/api/stocks?screen=all&per=100&industry=${encodeURIComponent(industry.key)}`);
  check(industryFiltered.total === industry.n, `industry filter total ${industryFiltered.total} != ${industry.n}`);
  check(industryFiltered.rows.every((r) => r.industry === industry.label), "industry filter leaked");

  const q = row.sym.slice(0, 4).toLowerCase();
  const searched = await get(`/api/stocks?screen=all&per=100&q=${encodeURIComponent(q)}`);
  check(searched.total > 0, "q filter returned no rows");
  const annOnly = await get("/api/stocks?screen=all&per=100&ann=1");
  check(annOnly.rows.every((r) => r.announcements.length > 0), "ann=1 leaked a row without announcements");

  const bandCases = [
    ["fo", "fo"],
    ["20", "20% band"],
    ["5", "5% band"],
    ["20% band", "20% band"],
    ["5% band", "5% band"],
  ];
  for (const [input, expected] of bandCases) {
    const b = await get(`/api/stocks?screen=all&per=100&band=${encodeURIComponent(input)}`);
    check(b.total > 0, `band ${input} returned no stocks`);
    check(b.rows.every((r) => r.band === expected), `band ${input} leaked another band`);
  }
  const periodRows = await get("/api/stocks?screen=all&per=5&from=2024-01-01&to=2025-01-01");
  check(periodRows.total === meta.health.universe, "from/to changed the stock universe");
  check(periodRows.period?.from === "2024-01-01", "from/to were not echoed");

  /* --------------------------- stock detail ------------------------- */
  const leaders = await get("/api/stocks?screen=leaders&per=1");
  check(leaders.rows.length === 1, "no leader for detail test");
  const stock = leaders.rows[0];
  const detail = await get(`/api/stock/${encodeURIComponent(stock.isin)}`);
  for (const k of ["atr", "dryUp", "tightening", "upDownVol", "overhead"]) {
    check(typeof detail.measures[k] === "number", `measures.${k} missing`);
  }
  check(detail.peers.length >= 3 && detail.peers.length <= 8, `peers ${detail.peers.length}`);
  check(Array.isArray(detail.events), "events is not an array");
  check(detail.row.isin === stock.isin, "detail row mismatch");
  check(Array.isArray(detail.memberships), "memberships missing");
  check(detail.memberships.length >= 3 && detail.memberships.length <= 8, `memberships ${detail.memberships.length}`);
  check(detail.memberships.every((m) => typeof m === "string" && m.length > 0), "memberships not strings");

  /* ------------------------------ ohlc ------------------------------ */
  for (const range of ["1W", "1M", "3M", "6M", "YTD", "1Y", "2Y", "5Y", "MAX"]) {
    const oh = await get(`/api/ohlc/${encodeURIComponent(stock.isin)}?range=${range}`);
    check(oh.range === range, `ohlc range ${range}`);
    check(oh.bars.length > 0, `ohlc ${range} empty`);
    check(oh.bars[oh.bars.length - 1].d === meta.asOf, `ohlc ${range} last date`);
    if (range !== "MAX") {
      check(oh.bars.length > oh.visible.bars, `ohlc ${range} missing lead-in bars`);
      const firstVisible = oh.bars[oh.visible.offset];
      check(firstVisible && firstVisible.ma200 != null, `ohlc ${range} first visible ma200 null`);
    } else {
      check(oh.bars[0].ma50 == null, "MAX first bar ma50 should be null");
    }
  }
  const oh6 = await get(`/api/ohlc/${encodeURIComponent(stock.isin)}?range=6M`);
  check(oh6.visible.bars === 126, `6M visible bars ${oh6.visible.bars}`);
  check(oh6.bars.length === 346, `6M lead-in bars ${oh6.bars.length}`);
  const oh1w = await get(`/api/ohlc/${encodeURIComponent(stock.isin)}?range=1W`);
  check(oh1w.visible.bars === 5, `1W visible bars ${oh1w.visible.bars}`);
  const ohYtd = await get(`/api/ohlc/${encodeURIComponent(stock.isin)}?range=YTD`);
  check(
    ohYtd.visible.from >= `${meta.asOf.slice(0, 4)}-01-01` && ohYtd.visible.to === meta.asOf,
    "YTD visible range",
  );

  /* ------------------------------ cards ----------------------------- */
  const second = all.rows[1];
  const cards = await get(`/api/cards?isins=${encodeURIComponent(stock.isin)},${encodeURIComponent(second.isin)}&days=120`);
  check(cards.days.length === 120, `cards days ${cards.days.length}`);
  for (const isin of [stock.isin, second.isin]) {
    check(cards.data[isin], `cards missing ${isin}`);
    check(cards.data[isin].bars.length === 120, "cards bars length");
    check(cards.data[isin].bases.length >= 1 && cards.data[isin].bases.length <= 3, "cards bases");
  }

  /* ----------------------------- screens ---------------------------- */
  const screens = await get("/api/screens");
  check(screens.screens.length >= 10, "screens meta");
  check(screens.house && screens.house.trades > 0, "house summary missing");
  check(screens.screens.every((s) => s.key && s.label && typeof s.count === "number" && s.desc && s.rule), "screen metadata incomplete");

  /* ----------------------------- indices ---------------------------- */
  const indices = await get("/api/indices?group=all");
  check(indices.indices.length >= 20 && indices.indices.length <= 60, `indices length ${indices.indices.length}`);
  check(indices.indices.some((i) => i.kind === "broad"), "no broad indices");
  check(indices.indices.some((i) => i.kind === "sector"), "no sector indices");
  check(indices.indices.every((i) => i.members > 0 && i.sym && i.price > 0), "index row incomplete");
  check(indices.indices.every((i) => i.exchange === "NSE" || i.exchange === "BSE"), "index exchange invalid");
  check(
    indices.indices.every((i) => ["broad", "sector", "thematic", "strategy"].includes(i.kind)),
    "index kind invalid",
  );
  check(indices.indices.some((i) => i.exchange === "BSE") && indices.indices.some((i) => i.exchange === "NSE"), "index exchange mix");
  const nifty = indices.indices.find((i) => i.sym === "NIFTY50");
  check(nifty && nifty.price > 20000 && nifty.price < 35000, `Nifty 50 level ${nifty?.price}`);
  const indexDetail = await get(`/api/index/${encodeURIComponent(nifty.isin)}`);
  check(indexDetail.members.length === nifty.members, "index members length");
  check(indexDetail.row.sym === "NIFTY50", "index detail row");
  const indexAsStock = await get(`/api/stock/${encodeURIComponent(nifty.isin)}`);
  check(indexAsStock.row.sym === "NIFTY50", "index fallback on stock detail");
  check(indexAsStock.peers.length > 0, "index stock fallback peers");
  const indexOhlc = await get(`/api/ohlc/${encodeURIComponent(nifty.isin)}?range=1M`);
  check(indexOhlc.bars[indexOhlc.bars.length - 1].d === meta.asOf, "index ohlc last date");

  /* --------------------------- industries --------------------------- */
  const indDetail = await get(`/api/industry/${encodeURIComponent(industry.key)}`);
  check(indDetail.industry.key === industry.key, "industry detail key");
  check(indDetail.rows.length === industry.n, "industry detail rows");
  check(indDetail.rows.every((r, i, a) => i === 0 || a[i - 1].rs >= r.rs), "industry rows not sorted by rs");
  check(indDetail.subgroups.length >= 1, "industry subgroups missing");
  check(typeof indDetail.industry.rank === "number" && indDetail.industry.rank >= 1, "industry rank missing");

  /* ----------------------------- breadth ---------------------------- */
  for (const range of ["1M", "3M", "6M", "YTD", "1Y", "3Y", "5Y", "MAX"]) {
    const b = await get(`/api/breadth?range=${range}`);
    check(b.series.length > 0, `breadth ${range} empty`);
    check(b.series[b.series.length - 1].d === meta.asOf, `breadth ${range} latest date`);
    for (const key of ["uptrend", "above50", "above200", "fromHigh", "fromLow", "up", "down", "breakouts", "squats"]) {
      check(typeof b.latest[key] === "number", `breadth latest.${key} missing`);
    }
    for (const key of ["uptrend", "above50", "above200"]) {
      check(typeof b.latest.chg[key] === "number", `breadth chg.${key} missing`);
    }
  }

  /* --------------------- sectors / rotation ------------------------- */
  for (const win of ["1W", "1M", "3M", "6M"]) {
    const s = await get(`/api/sectors?window=${win}`);
    check(s.window === win, "sectors window");
    check(s.groups.length >= 10, "sector groups length");
    check(s.groups.every((g) => g.key && g.group && typeof g.rs === "number" && Array.isArray(g.trail)), "sector group incomplete");
  }
  const rotation = await get("/api/rotation");
  check(rotation.quadrants.length >= 10, "rotation quadrants");
  check(rotation.windows.length === 4, "rotation windows");
  const rot1w = await get("/api/rotation?window=1W");
  check(rot1w.window === "1W", "rotation 1W window");
  check(rot1w.quadrants.every((q) => typeof q.mom === "number"), "rotation 1W mom");
  const rotUnknown = await get("/api/rotation?window=xyz");
  check(rotUnknown.window === "1M", "rotation unknown window default");

  /* ----------------------------- backtest --------------------------- */
  const house = await get("/api/backtest/house");
  const h = house.result;
  check(h.from <= h.to && h.to === meta.asOf, "backtest dates");
  check(h.cagr >= 15 && h.cagr <= 35, `house CAGR ${h.cagr}`);
  check(h.maxDD >= 20 && h.maxDD <= 45, `house maxDD ${h.maxDD}`);
  check(h.curve.length >= 100 && h.curve.length <= 200, `house curve ${h.curve.length}`);
  check(h.years.length >= 10, "house years");
  check(h.tradeRows.length >= 25 && h.tradeRows.length <= 300, `house tradeRows ${h.tradeRows.length}`);
  check(h.tradeRows.every((t) => t.sym && t.name && t.entryDate && typeof t.ret === "number" && t.reason && t.base), "trade row incomplete");

  const t0 = performance.now();
  const { res: runRes, body: runBody } = await fetchJSON("/api/backtest/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ screen: "leaders", stop: 7, positions: 8, risk: 1.2 }),
  });
  const runMs = Math.round(performance.now() - t0);
  check(runRes.status === 200 && runBody.ok === true, "backtest/run failed");
  check(runBody.result.screen === "leaders", "backtest/run screen");
  check(runMs < 2000, `backtest/run took ${runMs}ms`);

  const runPost = (body) =>
    fetchJSON("/api/backtest/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const baseRun = {
    screen: "vcp",
    stop: 8,
    exit: "dma50",
    cost: 0.25,
    capital: 1000000,
    positions: 10,
    risk: 1,
    sizing: "risk",
    cap: 30,
    turnover: 10,
    benchmark: "nifty500",
  };
  const riskRun = (await runPost(baseRun)).body.result;
  const equalRun = (await runPost({ ...baseRun, sizing: "equal" })).body.result;
  check(equalRun.final !== riskRun.final, "sizing changes the result");
  const fixedRun = (await runPost({ ...baseRun, exit: "fixed20" })).body.result;
  check(fixedRun.config.exit === "fixed20", "fixed 20% exit is accepted");
  check(fixedRun.tradeRows.some((t) => t.reason === "20% target"), "fixed 20% exit is reported");
  const sensexRun = (await runPost({ ...baseRun, benchmark: "sensex" })).body.result;
  check(
    sensexRun.curve[sensexRun.curve.length - 1].bench !== riskRun.curve[riskRun.curve.length - 1].bench,
    "benchmark changes the benchmark line",
  );
  const periodRun = (await runPost({ ...baseRun, from: "2023-11-12", to: meta.asOf })).body.result;
  check(periodRun.from >= "2023-11-01" && periodRun.to === meta.asOf, "period range is applied");
  check(periodRun.trades < riskRun.trades, "period range reduces the trade count");
  const badStop = await runPost({ ...baseRun, stop: 2 });
  check(badStop.res.status === 400, "out-of-range stop is rejected");
  console.log(
    `backtest: house CAGR ${h.cagr}% · maxDD ${h.maxDD}% · ${h.trades} trades | POST ${runMs}ms | exits/sizing/benchmark/range ok`,
  );

  /* ------------------------------ search ---------------------------- */
  const topSearch = await get("/api/search?q=");
  check(topSearch.hits.length === 8, `empty search ${topSearch.hits.length}`);
  const prefix = await get(`/api/search?q=${encodeURIComponent(row.sym.slice(0, 3))}`);
  check(prefix.hits.length > 0, "prefix search empty");
  check(prefix.hits[0].sym.toUpperCase().startsWith(row.sym.slice(0, 3)), "prefix search did not prioritise symbol");

  /* -------------------------- announcements ------------------------ */
  const anns = await get("/api/announcements?limit=5");
  check(anns.items.length <= 5, "announcements limit");
  check(anns.items.every((a) => a.d && a.isin && a.sym && a.name && a.label && a.kind), "announcement incomplete");
  check(anns.items.every((a, i, arr) => i === 0 || arr[i - 1].d >= a.d), "announcements not sorted");

  /* ----------------------------- compare ---------------------------- */
  const compare = await get(`/api/compare?isins=${encodeURIComponent(stock.isin)},${encodeURIComponent(second.isin)}`);
  check(compare.days.length > 100, "compare days");
  check(compare.rows.length === 2, "compare rows");
  for (const isin of [stock.isin, second.isin]) {
    check(compare.series[isin].length === compare.days.length, "compare series length");
    check(Math.abs(compare.series[isin][0] - 100) < 0.011, "compare not normalised to 100");
  }

  /* --------------------------- error paths ------------------------- */
  await expectStatus("/api/does-not-exist", 404);
  await expectStatus("/api/industry/not-a-real-industry", 404);
  await expectStatus("/api/stock/INE000000000", 404);
  await expectStatus("/api/stocks?screen=not-real", 400);
  await expectStatus("/api/stocks?per=abc", 400);
  await expectStatus("/api/industry/%E0%A4%A", 400);
  await expectStatus("/api/ohlc/NOPE?range=6M", 404);
  await expectStatus(`/api/ohlc/${encodeURIComponent(stock.isin)}?range=9Y`, 400);
  await expectStatus("/api/compare?isins=", 400);
  await expectStatus("/api/backtest/run", 405);
  await expectStatus("/api/backtest/run", 400, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json",
  });
  await expectStatus("/api/backtest/run", 400, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ screen: "nope" }),
  });

  /* ------------------------- transport checks ---------------------- */
  const corsRes = await fetch(`${BASE}/api/meta`, { headers: { Origin: "http://localhost:5173" } });
  check(corsRes.headers.get("access-control-allow-origin") === "http://localhost:5173", "CORS header wrong");
  check(corsRes.headers.get("cache-control")?.includes("no-store"), "API cache-control missing");

  const optionsRes = await fetch(`${BASE}/api/meta`, {
    method: "OPTIONS",
    headers: { Origin: "http://localhost:5173" },
  });
  check(optionsRes.status === 204, `OPTIONS status ${optionsRes.status}`);

  const gzRes = await fetch(`${BASE}/api/stocks?screen=all&per=100`, {
    headers: { "Accept-Encoding": "gzip" },
  });
  check(gzRes.status === 200, "gzip request failed");
  check(gzRes.headers.get("content-encoding") === "gzip", "gzip not applied to large JSON");

  if (hasDist) {
    const rootRes = await fetch(`${BASE}/`);
    check(rootRes.status === 200, `SPA root ${rootRes.status}`);
    check((rootRes.headers.get("content-type") || "").includes("text/html"), "SPA root content type");
    const deepRes = await fetch(`${BASE}/stock/anything`);
    check(deepRes.status === 200, "SPA history fallback failed");
    check((deepRes.headers.get("content-type") || "").includes("text/html"), "history fallback content type");
  }

  console.log(`checks: ${checks} passed`);
  console.log(`SMOKE PASS · ${checks} checks · port ${PORT}`);
}

let failed = false;
try {
  await main();
} catch (err) {
  failed = true;
  console.error(`SMOKE FAIL: ${err.message}`);
  if (stdout) console.error(`server stdout:\n${stdout.trim()}`);
  if (stderr) console.error(`server stderr:\n${stderr.trim()}`);
}
child.kill("SIGTERM");
await sleep(100);
if (child.exitCode == null) child.kill("SIGKILL");
process.exit(failed ? 1 : 0);
