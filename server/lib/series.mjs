// Deterministic OHLCV series generation for the synthetic market. Prices are
// built in normalised units and scaled afterwards so that every company ends
// at a plausible rupee price.

import { gauss, makeRng } from "./rng.mjs";

export const AS_OF = "2026-11-11";
export const CALENDAR_START = "2016-01-01";

// A handful of fixed market holidays. Variants that fall on a weekend are
// simply ignored by the weekday filter.
const HOLIDAYS = new Set(["01-26", "04-14", "05-01", "08-15", "10-02", "11-01", "12-25"]);

export function tradingCalendar(start = CALENDAR_START, end = AS_OF) {
  const out = [];
  const d = new Date(`${start}T00:00:00Z`);
  const stop = new Date(`${end}T00:00:00Z`);
  while (d <= stop) {
    const wd = d.getUTCDay();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    if (wd !== 0 && wd !== 6 && !HOLIDAYS.has(`${mm}-${dd}`)) {
      out.push(`${d.getUTCFullYear()}-${mm}-${dd}`);
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

const STRESS_WINDOWS = [
  ["2016-11-08", "2016-12-30", -0.0013],
  ["2018-09-01", "2018-12-31", -0.0016],
  ["2019-07-01", "2019-10-15", -0.0009],
  ["2020-02-20", "2020-04-15", -0.0075],
  ["2021-04-01", "2021-05-31", -0.0015],
  ["2022-01-01", "2022-06-30", -0.0018],
  ["2023-01-16", "2023-03-31", -0.0013],
  ["2024-10-01", "2024-12-31", -0.001],
  ["2025-08-01", "2025-11-30", -0.0012],
];

function buildFactors(dates, sectors) {
  const n = dates.length;
  const market = new Float32Array(n);
  const mrng = makeRng("market-factor-v4");
  for (let d = 0; d < n; d++) {
    const cycle = 0.0007 * Math.sin(d / 155 + 0.7) + 0.00038 * Math.sin(d / 43 + 2.1) + 0.00022 * Math.sin(d / 11 + 0.3);
    let stress = 0;
    const date = dates[d];
    for (const [from, to, amount] of STRESS_WINDOWS) {
      if (date >= from && date <= to) {
        stress += amount;
        break;
      }
    }
    market[d] = Math.max(-0.035, Math.min(0.035, 0.00015 + cycle + stress + gauss(mrng) * 0.006));
  }
  const sectorFactors = new Map();
  sectors.forEach((sector, si) => {
    const rng = makeRng(`sector-factor:${sector}:v4`);
    const arr = new Float32Array(n);
    const phase = si * 1.73;
    for (let d = 0; d < n; d++) {
      const cycle = 0.00026 * Math.sin(d / 88 + phase) + 0.00018 * Math.sin(d / 29 + phase * 2.3);
      arr[d] = Math.max(-0.025, Math.min(0.025, cycle + gauss(rng) * 0.0034));
    }
    sectorFactors.set(sector, arr);
  });
  return { market, sectorFactors };
}

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

export function generateMarket(universe, dates) {
  const { market, sectorFactors } = buildFactors(dates, [...new Set(universe.map((s) => s.sector))]);
  return universe.map((u) => generateStock(u, dates, market, sectorFactors));
}

function generateStock(u, dates, market, sectorFactors) {
  const n = dates.length;
  const F = n - 1;
  const rng = makeRng(`series:${u.isin}:v5`);
  const sector = sectorFactors.get(u.sector) || new Float32Array(n);

  const o = new Float32Array(n);
  const h = new Float32Array(n);
  const l = new Float32Array(n);
  const c = new Float32Array(n);
  const vf = new Float32Array(n);

  const sig = 0.013 + rng() * 0.018; // 1.3% - 3.1% daily idio vol
  const beta = 0.72 + rng() * 0.65;
  const drift = 0.0001 + rng() * 0.00075;
  let i = 0;
  const bases = [];

  function pushBar(close, volFactor, clampHi, clampLo) {
    if (i >= n) return;
    close = Math.max(2, close);
    if (clampHi) close = Math.min(close, clampHi * 0.995);
    if (clampLo) close = Math.max(close, clampLo * 1.005);
    const prev = i > 0 ? c[i - 1] : 100;
    let open = prev * (1 + gauss(rng) * sig * 0.3);
    if (clampHi) open = Math.min(open, clampHi * 0.995);
    if (clampLo) open = Math.max(open, clampLo * 1.005);
    let hi = Math.max(open, close) * (1 + Math.abs(gauss(rng)) * sig * 0.6);
    let lo = Math.min(open, close) * (1 - Math.abs(gauss(rng)) * sig * 0.6);
    if (clampHi) hi = Math.min(hi, clampHi);
    if (clampLo) lo = Math.max(lo, clampLo);
    hi = Math.max(hi, open, close);
    lo = Math.min(lo, open, close, hi);
    if (lo < 0.5) lo = 0.5;
    o[i] = open;
    h[i] = hi;
    l[i] = lo;
    c[i] = close;
    vf[i] = Math.max(0.15, volFactor);
    i++;
  }

  function pushRet(ret, volFactor, clampHi, clampLo) {
    const prev = i > 0 ? c[i - 1] : 100;
    pushBar(prev * (1 + clamp(ret, -0.35, 0.45)), volFactor, clampHi, clampLo);
  }

  function trend(len, d, volMult = 1) {
    for (let k = 0; k < len && i < n; k++) {
      const ret = d + beta * market[i] + 0.55 * sector[i] + gauss(rng) * sig * volMult;
      pushRet(ret, 0.72 + Math.abs(gauss(rng)) * 0.75);
    }
  }

  function trendAbove(len, d, floor, volMult = 1) {
    for (let k = 0; k < len && i < n; k++) {
      const ret = d + beta * market[i] + 0.55 * sector[i] + gauss(rng) * sig * volMult;
      const prev = i > 0 ? c[i - 1] : floor;
      pushBar(Math.max(prev * (1 + ret), floor), 0.72 + Math.abs(gauss(rng)) * 0.75);
    }
  }

  function buildBase(len, depthMin = 7, depthMax = 30) {
    if (i + len - 1 > F) return null;
    let recentHigh = 0;
    for (let k = Math.max(0, i - 20); k < i; k++) recentHigh = Math.max(recentHigh, h[k]);
    if (!(recentHigh > 0)) recentHigh = c[i - 1] || 100;
    const pivot = recentHigh * (1.004 + rng() * 0.012);
    const depth = depthMin + rng() * (depthMax - depthMin);
    const targetLo = pivot * (1 - depth / 100);
    const start = i;
    let squats = 0;
    let shakeouts = 0;
    let priorLow = targetLo * 1.03;
    const dry = 0.5 + rng() * 0.32;

    for (let k = 0; k < len; k++) {
      const mid = (pivot + targetLo) / 2;
      const prev = c[i - 1];
      let close = prev + (mid - prev) * 0.22 + gauss(rng) * sig * 0.55 * (pivot - targetLo);
      close = clamp(close, targetLo * 1.02, pivot * 0.985);
      const volFactor = (k < 5 ? 1.0 : dry) * (0.62 + Math.abs(gauss(rng)) * 0.65);
      pushBar(close, volFactor, pivot * 0.995, targetLo * 1.005);
      const lowNow = l[i - 1];
      if (lowNow < priorLow && c[i - 1] > targetLo * 1.04) {
        shakeouts++;
        if (volFactor < 0.85) squats++;
      }
      priorLow = Math.min(priorLow, lowNow);
    }

    let lo = Infinity;
    for (let k = start; k <= i - 1; k++) lo = Math.min(lo, l[k]);
    return {
      n: bases.length + 1,
      startIdx: start,
      endIdx: i - 1,
      pivot,
      lo,
      squats: Math.min(4, squats),
      shakeouts: Math.min(6, shakeouts),
      dryUp: dry,
      status: "forming",
      outIdx: null,
    };
  }

  function finishOutcome(rec, success, maxIdx) {
    const outIdx = i;
    rec.endIdx = i - 1;
    rec.outIdx = outIdx;
    if (success) {
      rec.status = "extended";
      const bLen = 2 + Math.floor(rng() * 2);
      const total = 0.03 + rng() * 0.05;
      for (let k = 0; k < bLen && i <= maxIdx; k++) {
        const floor = rec.pivot * (k === 0 ? 1.012 : 1.01);
        const prev = c[i - 1];
        const ret = total / bLen + gauss(rng) * 0.004;
        pushBar(Math.max(prev * (1 + ret), floor), 3 + rng() * 2);
      }
      const postLen = 35 + Math.floor(rng() * 120);
      trend(Math.min(postLen, maxIdx - i + 1), 0.00015 + rng() * 0.001, 1.05);
    } else {
      rec.status = "failed";
      // A failed base can poke above the pivot for a single session, but the
      // following session closes back below it. That distinguishes a genuine
      // breakout (which holds) from a failed attempt.
      const fLen = 1;
      for (let k = 0; k < fLen && i <= maxIdx; k++) {
        const floor = rec.pivot * 1.01;
        const prev = c[i - 1];
        pushBar(Math.max(prev * (1 + 0.012 + rng() * 0.02), floor), 2.4 + rng() * 1.6);
      }
      const backLen = 2 + Math.floor(rng() * 3);
      for (let k = 0; k < backLen && i <= maxIdx; k++) {
        if (k === 0) {
          // The session after the false poke closes back below the pivot.
          const prev = c[i - 1];
          const target = rec.pivot * (0.988 + rng() * 0.01);
          pushBar(
            Math.min(prev * (1 - 0.008 - rng() * 0.012), target),
            1.1 + rng() * 0.5,
          );
        } else {
          pushRet(-0.008 - rng() * 0.012, 1.1 + rng() * 0.5);
        }
      }
      const downLen = 4 + Math.floor(rng() * 5);
      for (let k = 0; k < downLen && i <= maxIdx; k++) {
        pushRet(-0.015 - rng() * 0.025, 2 + rng() * 2);
      }
      const mdLen = 35 + Math.floor(rng() * 55);
      trend(Math.min(mdLen, maxIdx - i + 1), -0.0002 + rng() * 0.0007, 1);
    }
    bases.push(rec);
  }

  function makePlan() {
    const stage = u.stage;
    if (stage === "base") {
      const tailLen = 140 + Math.floor(rng() * 100);
      return { kind: "base", startIdx: F - tailLen, tailLen, dir: rng() < 0.72 ? 1 : -1 };
    }
    const runupLen = 120 + Math.floor(rng() * 80);
    const baseLen =
      stage === "forming"
        ? 20 + Math.floor(rng() * 36)
        : stage === "fresh"
          ? 20 + Math.floor(rng() * 21)
          : stage === "climbing"
            ? 20 + Math.floor(rng() * 26)
            : 20 + Math.floor(rng() * 31);
    const breakoutLen = 2 + Math.floor(rng() * 2);
    if (stage === "forming") {
      const baseStart = F - baseLen + 1;
      return { kind: "forming", startIdx: baseStart - runupLen, runupLen, baseLen, breakoutLen };
    }
    let dsb;
    if (stage === "fresh") dsb = breakoutLen + Math.floor(rng() * 3);
    else if (stage === "climbing") dsb = 12 + Math.floor(rng() * 32);
    else dsb = 65 + Math.floor(rng() * 170);
    const outIdx = F - dsb;
    const baseEnd = outIdx - 1;
    const baseStart = baseEnd - baseLen + 1;
    return {
      kind: stage,
      startIdx: baseStart - runupLen,
      runupLen,
      baseLen,
      breakoutLen,
      outIdx,
      dsb,
    };
  }

  const plan = makePlan();
  const freeEnd = plan.startIdx - 1;

  // ---- free history -------------------------------------------------
  while (i <= freeEnd) {
    const rem = freeEnd - i + 1;
    if (rem < 45) {
      trend(rem, 0.00015 + rng() * 0.0004, 1);
      break;
    }
    const advLen = Math.min(rem, 35 + Math.floor(rng() * 120));
    trend(advLen, drift, 1);
    if (i > freeEnd - 30) {
      trend(freeEnd - i + 1, drift * 0.6, 1);
      break;
    }
    const baseLen = 15 + Math.floor(rng() * 56);
    const success = rng() < 0.6;
    const need = baseLen + (success ? 5 : 14);
    if (i + need > freeEnd) {
      trend(freeEnd - i + 1, drift * 0.6, 1);
      break;
    }
    const rec = buildBase(baseLen);
    if (!rec) {
      trend(freeEnd - i + 1, drift * 0.6, 1);
      break;
    }
    finishOutcome(rec, success, freeEnd);
  }
  if (i < plan.startIdx) trend(plan.startIdx - i, drift * 0.6, 1);
  if (i > plan.startIdx) {
    // Defensive: never let the forced plan start in the wrong place.
    i = plan.startIdx;
  }

  // ---- deliberately planted final chapter ---------------------------
  if (plan.kind === "base") {
    const up = plan.dir > 0;
    trend(
      F - i + 1,
      up ? 0.0018 + rng() * 0.002 : -0.0012 - rng() * 0.0012,
      up ? 0.85 : 1.0,
    );
  } else {
    trend(plan.runupLen, 0.0022 + rng() * 0.0022, 1.0);
    const rec = buildBase(plan.baseLen, 8, 26);
    if (rec) {
      if (plan.kind === "forming") {
        rec.status = "forming";
        rec.endIdx = null;
        rec.outIdx = null;
        bases.push(rec);
        if (i <= F) trend(F - i + 1, 0.0002, 0.85);
      } else {
        const outIdx = i;
        rec.endIdx = i - 1;
        rec.outIdx = outIdx;
        rec.status = "extended";
        const total = 0.03 + rng() * 0.05;
        for (let k = 0; k < plan.breakoutLen && i <= F; k++) {
          const floor = rec.pivot * (k === 0 ? 1.012 : 1.01);
          const prev = c[i - 1];
          const ret = total / plan.breakoutLen + gauss(rng) * 0.004;
          pushBar(Math.max(prev * (1 + ret), floor), 3 + rng() * 2);
        }
        const postLen = F - i + 1;
        if (plan.kind === "fresh") {
          trendAbove(postLen, 0.0014 + rng() * 0.0012, rec.pivot * 1.006, 1.0);
        } else if (plan.kind === "climbing") {
          trendAbove(postLen, 0.0038 + rng() * 0.003, rec.pivot * 1.006, 1.1);
        } else {
          const up = Math.round(postLen * 0.45);
          const pause = Math.round(postLen * 0.35);
          trend(up, 0.004 + rng() * 0.004, 1.15);
          trend(pause, -0.0015 + rng() * 0.002, 0.95);
          trend(F - i + 1, 0.0004 + rng() * 0.0012, 0.9);
        }
        bases.push(rec);
      }
    } else if (i <= F) {
      trend(F - i + 1, 0.001, 1);
    }
  }
  if (i <= F) trend(F - i + 1, 0.0004, 1);

  // A base only counts as a successful breakout when the pivot was actually
  // cleared on the breakout day and held on the following session.
  for (const b of bases) {
    if (b.status === "extended") {
      const out = b.outIdx;
      if (out == null || out + 1 >= n || !(c[out] > b.pivot && c[out + 1] > b.pivot)) {
        b.status = "failed";
      }
    }
  }

  // ---- cosmetic scaling: plausible rupee price ----------------------
  const crng = makeRng(`cosmetic:${u.isin}:v2`);
  const desired = 25 * Math.exp(crng() * Math.log(4200 / 25));
  const scale = desired / (c[F] || 100);
  for (let k = 0; k < n; k++) {
    o[k] *= scale;
    h[k] *= scale;
    l[k] *= scale;
    c[k] *= scale;
  }
  for (const b of bases) {
    b.pivot *= scale;
    b.lo *= scale;
  }

  // ---- volume from floating stock and liquidity band ----------------
  const shares = (u.mcap * 1e7) / desired;
  const baseTurn =
    (u.band === "fo" ? 0.0022 : u.band === "20% band" ? 0.0032 : 0.0048) *
    (0.7 + crng() * 0.8);
  const v = new Int32Array(n);
  for (let k = 0; k < n; k++) {
    const raw = shares * baseTurn * vf[k];
    v[k] = Math.min(20000000, Math.max(50000, Math.round(raw)));
  }

  return {
    isin: u.isin,
    sym: u.sym,
    name: u.name,
    sector: u.sector,
    sectorKey: u.sectorKey,
    industry: u.industry,
    industryKey: u.industryKey,
    mcap: u.mcap,
    mcapRank: u.mcapRank,
    band: u.band,
    stage: u.stage,
    o,
    h,
    l,
    c,
    v,
    bases,
  };
}
