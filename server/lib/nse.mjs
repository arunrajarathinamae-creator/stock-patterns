// Real NSE data loader.
//
// Reads the snapshot created by scripts/fetch-nse.mjs, aligns every stock to
// the Nifty 50 calendar and reconstructs bases from actual OHLCV. The rest of
// the pipeline (rows, RS, breadth, sectors, indices, backtest) is shared with
// the synthetic engine.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import { INDEX_DEFS, slug } from "./universe.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const NSE_DIR = path.join(ROOT, "server", "data", "nse");
export const NSE_FILE = path.join(NSE_DIR, "market.json.gz");

export function hasNseData() {
  return fs.existsSync(NSE_FILE);
}

function average(arr, from, to) {
  let s = 0;
  let n = 0;
  for (let i = Math.max(0, from); i <= to && i < arr.length; i++) {
    s += arr[i];
    n++;
  }
  return n ? s / n : 0;
}

// A base is a consolidation below a swing high that either breaks out or
// fails. The detector is deliberately simple and transparent: it finds swing
// highs, measures the range below them and follows the outcome.
function detectBases(o, h, l, c, v) {
  const n = c.length;
  const bases = [];
  let lastEnd = 55;
  let i = 60;
  while (i < n - 1) {
    const from = Math.max(0, i - 10);
    const to = Math.min(n - 1, i + 10);
    let windowMax = 0;
    for (let k = from; k <= to; k++) windowMax = Math.max(windowMax, h[k]);
    if (h[i] < windowMax - 1e-9) {
      i++;
      continue;
    }
    const start = Math.max(lastEnd + 1, i - 55);
    if (i - start < 14) {
      i++;
      continue;
    }
    let lo = Infinity;
    for (let k = start; k < i; k++) lo = Math.min(lo, l[k]);
    const pivot = h[i] * 1.002;
    const depth = ((pivot - lo) / pivot) * 100;
    if (depth < 3 || depth > 32) {
      i++;
      continue;
    }
    const volBefore = average(v, start - 40, start - 1) || 1;
    let outIdx = null;
    let failIdx = null;
    for (let j = i + 1; j <= Math.min(n - 1, i + 90); j++) {
      if (c[j] > pivot && v[j] > volBefore * 1.05) {
        outIdx = j;
        break;
      }
      if (c[j] < lo * 0.985) {
        failIdx = j;
        break;
      }
    }

    if (outIdx == null && failIdx == null) {
      if (i < n - 90) {
        i = Math.min(n - 1, i + 30);
        continue;
      }
      // Still forming: derive volume dry-up and squat/shakeout counts.
      let squats = 0;
      let shakeouts = 0;
      let priorLow = lo * 1.02;
      for (let k = start; k < n; k++) {
        if (l[k] < priorLow && c[k] > lo * 1.02) {
          shakeouts++;
          if (v[k] < average(v, k - 20, k - 1) * 0.8) squats++;
        }
        priorLow = Math.min(priorLow, l[k]);
      }
      bases.push({
        n: bases.length + 1,
        startIdx: start,
        endIdx: null,
        pivot,
        lo,
        squats: Math.min(4, squats),
        shakeouts: Math.min(6, shakeouts),
        dryUp: Math.min(1.4, (average(v, start, n - 1) || 1) / volBefore),
        status: "forming",
        outIdx: null,
      });
      lastEnd = n - 1;
      break;
    }

    const endIdx = (outIdx != null ? outIdx : failIdx) - 1;
    let status = outIdx != null ? "extended" : "failed";
    // A genuine breakout must hold the pivot on the next session.
    if (status === "extended" && (outIdx + 1 >= n || c[outIdx + 1] <= pivot)) status = "failed";
    let squats = 0;
    let shakeouts = 0;
    let priorLow = lo * 1.02;
    for (let k = start; k <= endIdx; k++) {
      if (l[k] < priorLow && c[k] > lo * 1.02) {
        shakeouts++;
        if (v[k] < average(v, k - 20, k - 1) * 0.8) squats++;
      }
      priorLow = Math.min(priorLow, l[k]);
    }
    bases.push({
      n: bases.length + 1,
      startIdx: start,
      endIdx,
      pivot,
      lo,
      squats: Math.min(4, squats),
      shakeouts: Math.min(6, shakeouts),
      dryUp: Math.min(1.4, (average(v, start, endIdx) || 1) / volBefore),
      status,
      outIdx,
    });
    lastEnd = endIdx;
    i = Math.max(i + 1, endIdx + 6);
  }
  return bases;
}

function refineIndustry(name, sector, industry) {
  if (sector === "Financial Services" && /bank/i.test(name)) {
    const psu =
      /state bank|bank of|punjab national|canara|union bank|indian bank|central bank|uco|indian overseas|maharashtra|andhra|karnataka|kerala/i.test(
        name,
      );
    return psu ? "PSU Bank" : "Private Bank";
  }
  return industry;
}

function bandLabel(band) {
  if (band === "fo") return "fo";
  if (band === "20% band") return "20% band";
  return "5% band";
}

// Map the synthetic index definitions onto NSE's sector taxonomy so member
// lists remain meaningful for the real universe.
function configureIndexDefs() {
  const set = (code, fields) => {
    const def = INDEX_DEFS.find((d) => d.code === code);
    if (def) Object.assign(def, fields);
  };
  set("NIFTYBANK", { sectors: undefined, industries: ["Private Bank", "PSU Bank"] });
  set("BSEBANKEX", { sectors: undefined, industries: ["Private Bank", "PSU Bank"] });
  set("NIFTYPVTBANK", { sectors: undefined, industries: ["Private Bank"] });
  set("NIFTYPSUBANK", { sectors: undefined, industries: ["PSU Bank"] });
  set("NIFTYFINSERV", { sectors: ["Financial Services"], industries: undefined });
  set("NIFTYIT", { sectors: ["Information Technology"], industries: undefined });
  set("NIFTYPHARMA", { sectors: ["Healthcare"], industries: undefined });
  set("NIFTYHEALTHCARE", { sectors: ["Healthcare"], industries: undefined });
  set("NIFTYAUTO", { sectors: ["Automobile and Auto Components"], industries: undefined });
  set("NIFTYFMCG", { sectors: ["Fast Moving Consumer Goods"], industries: undefined });
  set("NIFTYCONSDUR", { sectors: ["Consumer Durables"], industries: undefined });
  set("NIFTYMETAL", { sectors: ["Metals & Mining"], industries: undefined });
  set("NIFTYENERGY", { sectors: ["Oil Gas & Consumable Fuels", "Power"], industries: undefined });
  set("NIFTYOILGAS", { sectors: ["Oil Gas & Consumable Fuels"], industries: undefined });
  set("NIFTYINFRA", { sectors: ["Construction", "Power", "Services"], industries: undefined });
  set("NIFTYCPSE", { sectors: ["Capital Goods"], industries: undefined });
  set("NIFTYDEFENCE", { sectors: undefined, industries: ["Defence"] });
  set("NIFTYCHEM", { sectors: ["Chemicals"], industries: undefined });
  set("NIFTYCEMENT", { sectors: ["Construction Materials"], industries: undefined });
  set("NIFTYTEXTILES", { sectors: ["Textiles"], industries: undefined });
  set("NIFTYREALTY", { sectors: ["Realty"], industries: undefined });
  set("NIFTYMEDIA", { sectors: ["Media Entertainment & Publication"], industries: undefined });
  set("NIFTYTELECOM", { sectors: ["Telecommunication"], industries: undefined });
  set("NIFTYPOWER", { sectors: ["Power"], industries: undefined });
}

export function loadNseMarket() {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(NSE_FILE)));
  const dates = raw.dates;
  const n = dates.length;
  const sorted = [...raw.stocks].sort((a, b) => b.weight - a.weight);
  const rank = new Map(sorted.map((s, i) => [s.isin, i + 1]));

  const universe = [];
  const stocks = [];
  for (const s of raw.stocks) {
    s.industry = refineIndustry(s.name, s.sector, s.industry);
    s.name = s.name.replace(/\s+Ltd\.?$/i, "").replace(/\s+Limited$/i, "");
    const sectorKey = slug(s.sector);
    const industryKey = slug(s.industry);
    universe.push({
      isin: s.isin,
      sym: s.sym,
      name: s.name,
      sector: s.sector,
      sectorKey,
      industry: s.industry,
      industryKey,
      mcap: 0,
      band: bandLabel(s.band),
      mcapRank: rank.get(s.isin) || 999,
      stage: "forming",
    });
    const o = Float32Array.from(s.o);
    const h = Float32Array.from(s.h);
    const l = Float32Array.from(s.l);
    const c = Float32Array.from(s.c);
    const v = Float64Array.from(s.v);
    const bases = detectBases(o, h, l, c, v);
    const last = bases[bases.length - 1];
    // Stocks whose last base is more than a year old are not in a current
    // setup; leave them unclassified rather than calling them "played out".
    let stage = "forming";
    if (!last) stage = "base";
    else if (last.status !== "forming" && last.outIdx != null && n - 1 - last.outIdx > 260) stage = "base";
    stocks.push({
      isin: s.isin,
      sym: s.sym,
      name: s.name,
      sector: s.sector,
      sectorKey,
      industry: s.industry,
      industryKey,
      mcap: 0,
      mcapRank: rank.get(s.isin) || 999,
      weight: s.weight,
      band: bandLabel(s.band),
      stage,
      o,
      h,
      l,
      c,
      v,
      bases,
    });
  }

  const realIndices = {};
  for (const idx of raw.indices || []) {
    realIndices[idx.code] = {
      o: Float32Array.from(idx.o),
      h: Float32Array.from(idx.h),
      l: Float32Array.from(idx.l),
      c: Float32Array.from(idx.c),
      v: Float64Array.from(idx.v),
      name: idx.name,
      kind: idx.kind,
      exchange: idx.exchange,
    };
  }

  configureIndexDefs();

  return {
    dates,
    universe,
    stocks,
    realIndices,
    asOf: raw.asOf,
    source: raw.source,
    fetchedAt: raw.fetchedAt,
    failures: raw.failures || [],
  };
}
