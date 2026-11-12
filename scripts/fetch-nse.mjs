// Fetch a real NSE market snapshot:
//  - Nifty 500 constituents from niftyindices.com (official CSV)
//  - 10 years of daily OHLCV from Yahoo Finance's NSE feed
//  - major NSE / BSE index levels
//
// Writes server/data/nse/market.json.gz. Run: node scripts/fetch-nse.mjs
// This is end-of-day data for a study, not a live feed.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "server", "data", "nse");
const UA = "Mozilla/5.0";

const INDEXES = [
  { code: "NIFTY50", yahoo: "^NSEI", name: "Nifty 50", kind: "broad", exchange: "NSE" },
  { code: "NIFTY100", yahoo: "^CNX100", name: "Nifty 100", kind: "broad", exchange: "NSE" },
  { code: "NIFTY200", yahoo: "^CNX200", name: "Nifty 200", kind: "broad", exchange: "NSE" },
  { code: "NIFTY500", yahoo: "^CRSLDX", name: "Nifty 500", kind: "broad", exchange: "NSE" },
  { code: "NIFTYMIDCAP50", yahoo: "^NSEMDCP50", name: "Nifty Midcap 50", kind: "broad", exchange: "NSE" },
  { code: "NIFTYSMLCAP100", yahoo: "^CNXSC", name: "Nifty Smallcap 100", kind: "broad", exchange: "NSE" },
  { code: "NIFTYBANK", yahoo: "^NSEBANK", name: "Nifty Bank", kind: "sector", exchange: "NSE" },
  { code: "NIFTYIT", yahoo: "^CNXIT", name: "Nifty IT", kind: "sector", exchange: "NSE" },
  { code: "NIFTYPHARMA", yahoo: "^CNXPHARMA", name: "Nifty Pharma", kind: "sector", exchange: "NSE" },
  { code: "NIFTYAUTO", yahoo: "^CNXAUTO", name: "Nifty Auto", kind: "sector", exchange: "NSE" },
  { code: "NIFTYFMCG", yahoo: "^CNXFMCG", name: "Nifty FMCG", kind: "sector", exchange: "NSE" },
  { code: "NIFTYMETAL", yahoo: "^CNXMETAL", name: "Nifty Metal", kind: "sector", exchange: "NSE" },
  { code: "NIFTYENERGY", yahoo: "^CNXENERGY", name: "Nifty Energy", kind: "sector", exchange: "NSE" },
  { code: "NIFTYREALTY", yahoo: "^CNXREALTY", name: "Nifty Realty", kind: "sector", exchange: "NSE" },
  { code: "NIFTYPSUBANK", yahoo: "^CNXPSUBANK", name: "Nifty PSU Bank", kind: "sector", exchange: "NSE" },
  { code: "NIFTYINFRA", yahoo: "^CNXINFRA", name: "Nifty Infrastructure", kind: "thematic", exchange: "NSE" },
  { code: "NIFTYFINSERV", yahoo: "^CNXFIN", name: "Nifty Financial Services", kind: "sector", exchange: "NSE" },
  { code: "NIFTYCONSDUR", yahoo: "^CNXCONSUM", name: "Nifty Consumer Durables", kind: "sector", exchange: "NSE" },
  { code: "NIFTYMEDIA", yahoo: "^CNXMEDIA", name: "Nifty Media", kind: "sector", exchange: "NSE" },
  { code: "SENSEX", yahoo: "^BSESN", name: "BSE Sensex", kind: "broad", exchange: "BSE" },
];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((x) => x.length)) rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url, tries = 4) {
  for (let a = 1; a <= tries; a++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "application/json,text/csv,*/*" },
        signal: AbortSignal.timeout(30000),
      });
      if (res.status === 429 || res.status === 503) {
        await sleep(4000 * a);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      if (a === tries) throw e;
      await sleep(800 * a);
    }
  }
  throw new Error("unreachable");
}

let yahooHost = 1;
async function yahooDaily(symbol) {
  const host = yahooHost++ % 2 === 0 ? "query2" : "query1";
  const url = `https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol,
  )}?range=10y&interval=1d&includeAdjustedClose=true`;
  const text = await fetchText(url, 5);
  const body = JSON.parse(text);
  const result = body?.chart?.result?.[0];
  if (!result) throw new Error(body?.chart?.error?.description || "no chart result");
  const ts = result.timestamp || [];
  const q = result.indicators?.quote?.[0] || {};
  const adj = result.indicators?.adjclose?.[0]?.adjclose || null;
  const bars = [];
  for (let i = 0; i < ts.length; i++) {
    const o = q.open?.[i];
    const h = q.high?.[i];
    const l = q.low?.[i];
    const c = q.close?.[i];
    const v = q.volume?.[i];
    if (![o, h, l, c].every((x) => typeof x === "number" && Number.isFinite(x) && x > 0)) continue;
    const d = new Date(ts[i] * 1000 + 19800000).toISOString().slice(0, 10);
    const f = adj && typeof adj[i] === "number" && c > 0 ? adj[i] / c : 1;
    bars.push({
      d,
      o: +(o * f).toFixed(2),
      h: +(h * f).toFixed(2),
      l: +(l * f).toFixed(2),
      c: +(c * f).toFixed(2),
      v: Math.max(0, Math.round(v || 0)),
    });
  }
  return bars;
}

function industryFor(name, sector) {
  const n = name.toLowerCase();
  switch (sector) {
    case "Financial Services":
      if (/bank/.test(n)) {
        const psu =
          /state bank|bank of|punjab national|canara|union bank|indian bank|central bank|uco|indian overseas|maharashtra|andhra|karnataka|kerala/.test(
            n,
          );
        return psu ? "PSU Bank" : "Private Bank";
      }
      if (/insurance/.test(n)) return "Insurance";
      if (/asset management|\bamc\b|mutual fund/.test(n)) return "Asset Management";
      if (/capital markets|securities|broking|stock exchange|depository|rating/.test(n))
        return "Capital Markets";
      if (/finance|financial|credit|leasing|housing|investment/.test(n)) return "NBFC";
      return "Financial Services";
    case "Information Technology":
      if (/software|digital|platform|cloud|saas/.test(n)) return "Software";
      return "IT Services";
    case "Healthcare":
      if (/hospital|healthcare|clinic/.test(n)) return "Hospitals";
      if (/diagnostic|pathlab|lab/.test(n)) return "Diagnostics";
      if (/pharma|labs|biotech|life sciences/.test(n)) return "Pharmaceuticals";
      return "Healthcare";
    case "Automobile and Auto Components":
      if (/auto|motor|vehicle|car|bike|scooter/.test(n) && !/component|part|tyre|bearing|forge/.test(n))
        return "Automobiles";
      return "Auto Components";
    case "Fast Moving Consumer Goods":
      if (/food|beverage|dairy|tea|coffee|sugar|agro/.test(n)) return "Food & Beverages";
      if (/personal|care|beauty|cosmetic/.test(n)) return "Personal Care";
      return "FMCG";
    case "Capital Goods":
      if (/defen|aerospace|aero/.test(n)) return "Defence";
      if (/electrical|electric|energy|power|cable|transformer|switch/.test(n))
        return "Electrical Equipment";
      return "Capital Goods";
    case "Metals & Mining":
      if (/steel|iron/.test(n)) return "Steel";
      if (/aluminium|copper|zinc|metal/.test(n)) return "Metals & Mining";
      return "Mining";
    case "Power":
      if (/solar|wind|renew|green|clean/.test(n)) return "Renewables";
      return "Power";
    case "Oil Gas & Consumable Fuels":
      return "Oil & Gas";
    case "Chemicals":
      return "Chemicals";
    case "Construction Materials":
      return "Cement";
    case "Construction":
      return "Construction";
    case "Realty":
      return "Realty";
    case "Telecommunication":
      return "Telecom";
    case "Media Entertainment & Publication":
      return "Media";
    case "Textiles":
      return "Textiles";
    case "Consumer Durables":
      return "Consumer Durables";
    case "Consumer Services":
      if (/hotel|resort|leisure|travel/.test(n)) return "Hotels & Leisure";
      if (/retail|store|mart|fashion/.test(n)) return "Retail";
      return "Consumer Services";
    case "Services":
      if (/port|logistic|shipping|transport/.test(n)) return "Logistics";
      if (/education|training/.test(n)) return "Education";
      return "Services";
    case "Diversified":
      return "Diversified";
    default:
      return sector || "Diversified";
  }
}

function alignTo(dates, bars) {
  const map = new Map(bars.map((b) => [b.d, b]));
  const o = new Array(dates.length);
  const h = new Array(dates.length);
  const l = new Array(dates.length);
  const c = new Array(dates.length);
  const v = new Array(dates.length);
  // Stocks listed after 2016 get a flat pre-history at their first close;
  // this keeps the master calendar aligned without inventing returns.
  let firstIdx = -1;
  for (let i = 0; i < dates.length; i++) {
    if (map.has(dates[i])) {
      firstIdx = i;
      break;
    }
  }
  if (firstIdx < 0) return null;
  const firstBar = map.get(dates[firstIdx]);
  let last = firstBar;
  for (let i = 0; i < firstIdx; i++) {
    o[i] = firstBar.c;
    h[i] = firstBar.c;
    l[i] = firstBar.c;
    c[i] = firstBar.c;
    v[i] = 0;
  }
  for (let i = firstIdx; i < dates.length; i++) {
    const b = map.get(dates[i]);
    if (b) last = b;
    o[i] = b ? b.o : last.c;
    h[i] = b ? b.h : last.c;
    l[i] = b ? b.l : last.c;
    c[i] = b ? b.c : last.c;
    v[i] = b ? b.v : 0;
  }
  return { o, h, l, c, v };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log("Fetching Nifty 500 constituents…");
  const csv = await fetchText("https://www.niftyindices.com/IndexConstituent/ind_nifty500list.csv");
  const rows = parseCsv(csv);
  const head = rows.shift();
  const iName = head.indexOf("Company Name");
  const iInd = head.indexOf("Industry");
  const iSym = head.indexOf("Symbol");
  const iIsin = head.indexOf("ISIN Code");
  const list = rows
    .filter((r) => r[iSym] && r[iIsin])
    .map((r) => ({
      name: r[iName].trim(),
      sector: r[iInd].trim(),
      sym: r[iSym].trim(),
      isin: r[iIsin].trim(),
    }));
  console.log(`  ${list.length} constituents`);

  console.log("Fetching the Nifty 50 calendar…");
  const nifty = await yahooDaily("^NSEI");
  const dates = nifty.map((b) => b.d);
  console.log(`  ${dates.length} sessions · ${dates[0]} → ${dates.at(-1)}`);

  const RAW = path.join(OUT_DIR, "raw");
  fs.mkdirSync(RAW, { recursive: true });
  const stocks = [];
  const failures = [];
  let done = 0;
  const queue = list.slice();
  const workers = Array.from({ length: 3 }, async () => {
    while (queue.length) {
      const row = queue.shift();
      try {
        const rawFile = path.join(RAW, `${row.sym.replace(/[^A-Za-z0-9_-]/g, "_")}.json`);
        let bars;
        if (fs.existsSync(rawFile)) {
          bars = JSON.parse(fs.readFileSync(rawFile, "utf8"));
        } else {
          bars = await yahooDaily(`${row.sym}.NS`);
          fs.writeFileSync(rawFile, JSON.stringify(bars));
        }
        const aligned = alignTo(dates, bars);
        if (!aligned) throw new Error("no overlapping history");
        const turn = [];
        for (let i = dates.length - 60; i < dates.length; i++) {
          if (i >= 0) turn.push(aligned.c[i] * aligned.v[i]);
        }
        turn.sort((a, b) => a - b);
        const medianTurn = turn[turn.length >> 1] || 0;
        const band = medianTurn > 5e8 ? "fo" : medianTurn > 1e8 ? "20% band" : "5% band";
        stocks.push({
          ...row,
          industry: industryFor(row.name, row.sector),
          band,
          weight: Math.round(medianTurn),
          ...aligned,
        });
      } catch (e) {
        failures.push([row.sym, String(e.message || e)]);
      }
      done++;
      if (done % 25 === 0) console.log(`  ${done}/${list.length} · ok ${stocks.length} · failed ${failures.length}`);
      await sleep(260);
    }
  });
  await Promise.all(workers);

  if (stocks.length < 300) {
    console.error("Too many failures:", failures.slice(0, 20));
    process.exitCode = 1;
    return;
  }

  console.log("Fetching index levels…");
  const indices = [];
  for (const def of INDEXES) {
    try {
      const bars = await yahooDaily(def.yahoo);
      const aligned = alignTo(dates, bars);
      if (aligned) indices.push({ ...def, ...aligned });
      else console.log(`  skip ${def.code}: no overlap`);
    } catch (e) {
      console.log(`  skip ${def.code}: ${e.message}`);
    }
    await sleep(250);
  }
  console.log(`  ${indices.length} indices`);

  const fetchedAt = new Date().toISOString();
  const payload = {
    source: "NSE end-of-day via Yahoo Finance; constituents from niftyindices.com",
    fetchedAt,
    asOf: dates[dates.length - 1],
    dates,
    stocks: stocks.sort((a, b) => a.sym.localeCompare(b.sym)),
    indices,
    failures,
  };
  const json = JSON.stringify(payload);
  fs.writeFileSync(path.join(OUT_DIR, "market.json.gz"), zlib.gzipSync(json, { level: 9 }));
  fs.writeFileSync(path.join(OUT_DIR, "meta.json"), JSON.stringify({
    source: payload.source,
    fetchedAt,
    asOf: payload.asOf,
    stocks: stocks.length,
    indices: indices.length,
    failures: failures.length,
  }, null, 2));
  console.log(
    `Wrote ${(zlib.gzipSync(json, { level: 9 }).length / 1e6).toFixed(1)} MB · ${stocks.length} stocks · ${indices.length} indices · ${failures.length} failures`,
  );
  if (failures.length) console.log("First failures:", failures.slice(0, 10));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
