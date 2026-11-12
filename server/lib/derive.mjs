// Derives everything the API serves from raw OHLCV: moving averages, relative
// strength, screener rows, breadth history, group statistics and index rows.

import { makeRng } from "./rng.mjs";
import { INDEX_DEFS, INDUSTRIES, SECTORS, indexMembers, slug } from "./universe.mjs";

const STAGE_LABELS = {
  forming: "Forming",
  fresh: "Fresh breakout",
  climbing: "Climbing",
  played: "Played out",
  base: "Base",
};

export const SCREEN_DEFS = [
  {
    key: "vcp",
    label: "VCP",
    desc: "Volatility contraction: a series of tighter pullbacks inside a base.",
    rule: "Active base · depth ≤ 25% · at least 3 weeks",
  },
  {
    key: "leaders",
    label: "Leaders",
    desc: "Relative-strength leaders that are also in a confirmed stage-2 uptrend.",
    rule: "RS ≥ 80 · close > 50DMA > 150DMA > 200DMA",
  },
  {
    key: "high52",
    label: "Near 52-week high",
    desc: "Stocks trading within 3% of their 52-week high.",
    rule: "Distance from 52-week high ≥ −3%",
  },
  {
    key: "pullback",
    label: "Pullback",
    desc: "Uptrending leaders pulling back towards the 50-day average.",
    rule: "Stage-2 uptrend · within −3% to +6% of 50DMA",
  },
  {
    key: "squat",
    label: "Squat",
    desc: "Low-volume shakeouts inside a base, often before a breakout.",
    rule: "At least one squat in the current base",
  },
  {
    key: "powering",
    label: "Powering up",
    desc: "Uptrending stocks whose relative strength is still improving.",
    rule: "Uptrend · RS ≥ 70 · rising RS · above 50DMA",
  },
  {
    key: "forming",
    label: "Forming",
    desc: "Bases still under construction, capped by a pivot.",
    rule: "Active base, no breakout yet",
  },
  {
    key: "fresh",
    label: "Fresh breakout",
    desc: "Stocks that cleared their pivot in the last two weeks.",
    rule: "Breakout within the last 10 sessions",
  },
  {
    key: "climbing",
    label: "Climbing",
    desc: "Breakouts that are advancing and holding above the pivot.",
    rule: "Breakout 11–45 sessions ago",
  },
  {
    key: "played",
    label: "Played out",
    desc: "Moves that are extended; the easy part of the breakout is over.",
    rule: "Breakout more than 45 sessions ago",
  },
  {
    key: "base",
    label: "No base",
    desc: "Stocks outside a constructive base or a recent breakout.",
    rule: "No active base and no recent pivot break",
  },
];

const STAGE_KEYS = ["forming", "fresh", "climbing", "played", "base"];

const r2 = (x) => Math.round((Number.isFinite(x) ? x : 0) * 100) / 100;
const ri = (x) => Math.round(Number.isFinite(x) ? x : 0);
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

function addDays(iso, delta) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function median(values) {
  if (!values.length) return 0;
  const a = values.slice().sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

function average(values) {
  if (!values.length) return 0;
  let s = 0;
  for (const v of values) s += v;
  return s / values.length;
}

function movingAverage(c, period) {
  const out = new Float32Array(c.length);
  let sum = 0;
  for (let i = 0; i < c.length; i++) {
    sum += c[i];
    if (i >= period) sum -= c[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

function rollingExtreme(arr, window, wantMax) {
  const n = arr.length;
  const out = new Float32Array(n);
  const dq = new Int32Array(n);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < n; i++) {
    while (
      head < tail &&
      (wantMax ? arr[dq[tail - 1]] <= arr[i] : arr[dq[tail - 1]] >= arr[i])
    ) {
      tail--;
    }
    dq[tail++] = i;
    if (dq[head] <= i - window) head++;
    if (i >= window - 1) out[i] = arr[dq[head]];
  }
  return out;
}

function rollingMean(arr, window) {
  const out = new Float32Array(arr.length);
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    sum += arr[i];
    if (i >= window) sum -= arr[i - window];
    if (i >= window - 1) out[i] = sum / window;
  }
  return out;
}

function computeRs(list) {
  const n = list[0].c.length;
  const N = list.length;
  const raw = list.map(() => new Int8Array(n));
  if (N === 1) {
    for (const arr of raw) arr.fill(50);
  } else {
    const order = Array.from({ length: N }, (_, i) => i);
    const rets = new Float64Array(N);
    for (let d = 0; d < n; d++) {
      if (d < 63) {
        for (let s = 0; s < N; s++) raw[s][d] = 50;
        continue;
      }
      const w = Math.min(252, d);
      for (let s = 0; s < N; s++) {
        const base = list[s].c[d - w] || list[s].c[0] || 1;
        rets[s] = list[s].c[d] / base - 1;
      }
      order.sort((a, b) => rets[b] - rets[a]);
      for (let rank = 0; rank < N; rank++) {
        raw[order[rank]][d] = 1 + Math.round((1 - rank / (N - 1)) * 98);
      }
    }
  }
  const out = list.map(() => new Int8Array(n));
  for (let s = 0; s < N; s++) {
    for (let d = 0; d < n; d++) {
      const a = raw[s][d];
      const b = raw[s][Math.max(0, d - 1)];
      const c = raw[s][Math.max(0, d - 2)];
      out[s][d] = clamp(Math.round((a + b + c) / 3), 1, 99);
    }
  }
  return out;
}

function publicBase(b, dates, n) {
  const endIdx = b.endIdx == null ? n - 1 : b.endIdx;
  return {
    n: b.n,
    start: dates[b.startIdx],
    end: b.endIdx == null ? null : dates[b.endIdx],
    pivot: r2(b.pivot),
    lo: r2(b.lo),
    depth: r2(((b.pivot - b.lo) / b.pivot) * 100),
    weeks: Math.max(1, Math.round((endIdx - b.startIdx + 1) / 5)),
    status: b.status,
    out: b.outIdx == null ? null : dates[b.outIdx],
  };
}

function stockStage(item) {
  if (item.stage === "base") return "base";
  const n = item.c.length;
  const b = item.bases[item.bases.length - 1];
  if (!b) return "base";
  if (b.status === "forming") return "forming";
  if (b.status !== "extended" && b.status !== "broken") return "base";
  if (b.outIdx == null) return "base";
  const close = item.c[n - 1];
  const dsb = n - 1 - b.outIdx;
  if (dsb <= 5 && close > b.pivot * 1.005) return "fresh";
  if (dsb <= 60 && close > b.pivot) return "climbing";
  return "played";
}

function indexStage(item, n) {
  const b = item.bases[item.bases.length - 1];
  if (!b) return "base";
  const price = item.c[n - 1];
  if (b.status === "forming") return price > b.pivot * 1.005 ? "fresh" : "forming";
  if (b.status === "failed" || b.status === "broken") {
    if (price > b.pivot * 1.005) {
      const ref = b.outIdx ?? b.endIdx ?? n - 1;
      return n - 1 - ref <= 5 ? "fresh" : "climbing";
    }
    return "played";
  }
  if (b.outIdx != null) {
    if (price < b.pivot * 0.995) return "played";
    const dsb = n - 1 - b.outIdx;
    if (dsb <= 5) return "fresh";
    return "climbing";
  }
  return "base";
}

function detectIndexBases(o, h, l, c) {
  const n = c.length;
  const F = n - 1;
  const bases = [];
  let lastEnd = -1;
  let i = 20;
  while (i < n - 1) {
    let windowMax = 0;
    const from = Math.max(i - 8, 0);
    const to = Math.min(i + 8, F);
    for (let k = from; k <= to; k++) windowMax = Math.max(windowMax, h[k]);
    if (h[i] < windowMax - 1e-9) {
      i++;
      continue;
    }
    const start = Math.max(lastEnd + 1, i - 50);
    if (i - start < 14) {
      i++;
      continue;
    }
    let lo = Infinity;
    for (let k = start; k < i; k++) lo = Math.min(lo, l[k]);
    const pivot = h[i] * 1.002;
    const depth = ((pivot - lo) / pivot) * 100;
    if (depth < 4 || depth > 19) {
      i++;
      continue;
    }
    let outIdx = null;
    let failIdx = null;
    for (let j = i + 1; j <= Math.min(F, i + 60); j++) {
      if (c[j] > pivot) {
        outIdx = j;
        break;
      }
      if (c[j] < lo * 0.985) {
        failIdx = j;
        break;
      }
    }
    if (outIdx == null && failIdx == null) {
      const recent = i >= n - 90;
      if (!recent) {
        i = Math.min(F, i + 30);
        continue;
      }
      bases.push({
        n: bases.length + 1,
        startIdx: start,
        endIdx: null,
        pivot,
        lo,
        squats: 0,
        shakeouts: 0,
        dryUp: 0.8,
        status: "forming",
        outIdx: null,
      });
      lastEnd = F;
      break;
    }
    const endIdx = (outIdx != null ? outIdx : failIdx) - 1;
    bases.push({
      n: bases.length + 1,
      startIdx: start,
      endIdx,
      pivot,
      lo,
      squats: 0,
      shakeouts: 0,
      dryUp: 0.8,
      status: outIdx != null ? "extended" : "failed",
      outIdx,
    });
    lastEnd = endIdx;
    i = Math.max(i + 1, endIdx + 6);
  }
  return bases;
}

function indexSeries(def, members, dates) {
  const n = dates.length;
  const o = new Float32Array(n);
  const h = new Float32Array(n);
  const l = new Float32Array(n);
  const c = new Float32Array(n);
  const v = new Float64Array(n);
  const bases = members.map((m) => m.c[0] || 1);
  const weights = members.map((m) => {
    const rng = makeRng(`ff:${m.isin}`);
    return (m.weight || m.mcap || 1) * (0.35 + rng() * 0.6);
  });
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  const w = weights.map((x) => x / totalW);
  const inv = bases.map((b) => 1 / b);
  for (let d = 0; d < n; d++) {
    let ro = 0;
    let rh = 0;
    let rl = 0;
    let rc = 0;
    let rv = 0;
    for (let k = 0; k < members.length; k++) {
      const m = members[k];
      ro += w[k] * m.o[d] * inv[k];
      rh += w[k] * m.h[d] * inv[k];
      rl += w[k] * m.l[d] * inv[k];
      rc += w[k] * m.c[d] * inv[k];
      rv += m.v[d];
    }
    o[d] = ro;
    h[d] = rh;
    l[d] = rl;
    c[d] = rc;
    v[d] = rv;
  }
  const scale = def.level / (c[n - 1] || 1);
  for (let d = 0; d < n; d++) {
    o[d] *= scale;
    h[d] *= scale;
    l[d] *= scale;
    c[d] *= scale;
  }
  return { o, h, l, c, v, scale };
}

function makeStockEvents(stock, dates) {
  const n = dates.length;
  const asOf = dates[n - 1];
  const rng = makeRng(`events:${stock.isin}:v3`);
  const roll = rng();
  const count = roll < 0.22 ? 0 : roll < 0.72 ? 1 : 2;
  const templates = [
    { kind: "results", label: "Results announced", detail: "Q2 earnings" },
    { kind: "order", label: "Order win", detail: "New order worth ₹1,240 crore" },
    { kind: "fundraise", label: "Fundraise", detail: "Board approves qualified institutional placement" },
    { kind: "dividend", label: "Dividend declared", detail: "Interim dividend of ₹8 per share" },
    { kind: "expansion", label: "Capacity expansion", detail: "New manufacturing line announced" },
    { kind: "rating", label: "Rating upgrade", detail: "Long-term rating upgraded one notch" },
    { kind: "insider", label: "Promoter buying", detail: "Promoter stake increased by 0.8%" },
    { kind: "board", label: "Board meeting", detail: "Board to consider fund-raising proposal" },
    { kind: "index", label: "Index inclusion", detail: "Added to a major broad-market index" },
  ];
  const announcements = [];
  for (let k = 0; k < count; k++) {
    const t = templates[Math.floor(rng() * templates.length)];
    const off = 1 + Math.floor(rng() * 44);
    announcements.push({
      d: dates[Math.max(0, n - 1 - off)],
      kind: t.kind,
      label: t.label,
      detail: t.detail,
    });
  }
  announcements.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));

  const eOff = Math.floor(rng() * 56) - 18;
  const earningsDate = addDays(asOf, eOff === 0 ? 1 : eOff);
  const earnings = { d: earningsDate, label: "Q2 earnings" };
  const events = [
    {
      d: earningsDate,
      kind: "earnings",
      label: "Q2 earnings",
      detail: earningsDate <= asOf ? "Results announced" : "Results due",
    },
    ...announcements.map((a) => ({
      d: a.d,
      kind: a.kind,
      label: a.label,
      detail: a.detail,
    })),
  ];
  if (rng() < 0.4) {
    events.push({
      d: addDays(asOf, -90 - Math.floor(rng() * 120)),
      kind: "analyst",
      label: "Analyst meet",
      detail: "Management hosted an investor briefing",
    });
  }
  // Older corporate actions give the detail page a little history even when
  // the stock has no recent announcements.
  const older = templates.filter((t) => ["order", "fundraise", "expansion", "rating", "dividend"].includes(t.kind));
  const olderCount = 1 + Math.floor(rng() * 2);
  for (let k = 0; k < olderCount; k++) {
    const t = older[Math.floor(rng() * older.length)];
    events.push({
      d: addDays(asOf, -(130 + Math.floor(rng() * 220))),
      kind: t.kind,
      label: t.label,
      detail: t.detail,
    });
  }
  events.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));

  return {
    announcements,
    earnings,
    events,
    rowAnnouncements: announcements.slice(0, 2).map((a) => ({ d: a.d, label: a.label })),
  };
}

function buildRow(item, dates, meta) {
  const n = item.c.length;
  const k = n - 1;
  const price = r2(item.c[k]);
  const prev = r2(item.c[k - 1] || item.c[k]);
  const chg = prev ? r2(((price - prev) / prev) * 100) : 0;
  const oo = r2(item.o[k]);
  let hh = r2(item.h[k]);
  let ll = r2(item.l[k]);
  hh = Math.max(hh, oo, price);
  ll = Math.min(ll, oo, price);

  const dma50 = r2(item.ma50[k] || 0);
  const dma150 = r2(item.ma150[k] || 0);
  const dma200 = r2(item.ma200[k] || 0);
  const vs50 = dma50 ? r2(((price - dma50) / dma50) * 100) : 0;
  const vs150 = dma150 ? r2(((price - dma150) / dma150) * 100) : 0;
  const vs200 = dma200 ? r2(((price - dma200) / dma200) * 100) : 0;
  const hi = item.hi252[k] || item.h[k];
  const lo = item.lo252[k] || item.l[k];
  const fromHigh = hi ? r2(((price - hi) / hi) * 100) : 0;
  const aboveLow = lo ? r2(((price - lo) / lo) * 100) : 0;
  const rs = item.rs[k] || 50;
  const rs5 = item.rs[Math.max(0, k - 5)] || rs;
  const inUptrend =
    dma50 > 0 && dma150 > 0 && dma200 > 0 && price > dma50 && dma50 > dma150 && dma150 > dma200;
  const leader = rs >= 80 && inUptrend;

  const bases = item.bases
    .slice(-8)
    .map((b, i) => ({ ...publicBase(b, dates, n), n: i + 1 }));
  const lastInternal = item.bases[item.bases.length - 1] || null;
  const stage = meta.stage;
  const base = stage === "base" ? null : bases[bases.length - 1] || null;
  const pivot = base ? base.pivot : null;
  const squats = base && lastInternal ? lastInternal.squats : 0;
  const shakeouts = base && lastInternal ? lastInternal.shakeouts : 0;

  const poweringUp = inUptrend && rs >= 70 && rs - rs5 >= 2 && vs50 > 0;
  const coolingOff =
    stage !== "fresh" && stage !== "climbing" && !inUptrend && (rs <= 45 || vs50 < -6);

  const spark = [];
  for (let d = Math.max(0, n - 110); d < n; d++) spark.push(r2(item.c[d]));

  return {
    isin: item.isin,
    sym: item.sym,
    name: item.name,
    sector: item.sector,
    industry: item.industry,
    price,
    chg,
    asOf: dates[k],
    o: oo,
    h: hh,
    l: ll,
    volume: ri(item.v[k]),
    mcap: ri(meta.mcap),
    rs,
    dma50,
    dma150,
    dma200,
    vs50,
    vs150,
    vs200,
    fromHigh,
    aboveLow,
    inUptrend,
    leader,
    stage,
    stageLabel: STAGE_LABELS[stage] || "Base",
    base,
    bases,
    pivot,
    squats,
    shakeouts,
    poweringUp,
    coolingOff,
    band: meta.band,
    spark,
    announcements: meta.announcements || [],
    earnings: meta.earnings || null,
    rsChange5: r2(rs - rs5),
    ...(meta.exchange ? { exchange: meta.exchange } : {}),
  };
}

function groupHistory(items, groups) {
  const n = items[0].c.length;
  const out = new Map();
  for (const [key, members] of groups) {
    const arr = new Float32Array(n);
    for (let d = 0; d < n; d++) {
      let sum = 0;
      for (const m of members) sum += m.rs[d];
      arr[d] = members.length ? sum / members.length : 50;
    }
    out.set(key, arr);
  }
  return out;
}

function sampleTrail(hist, from, to, count = 6) {
  const out = [];
  if (to <= 0) return out;
  const start = Math.max(0, from);
  for (let k = 0; k < count; k++) {
    const idx = Math.round(start + ((to - start) * k) / Math.max(1, count - 1));
    out.push(Math.round(hist[Math.min(hist.length - 1, Math.max(0, idx))]));
  }
  return out;
}

function buildGroupStats(stocks, dates, keyFn, metaFn) {
  const n = dates[0] ? dates.length : 0;
  const grouped = new Map();
  for (const s of stocks) {
    const key = keyFn(s);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(s);
  }
  const hist = groupHistory(stocks, grouped);
  const list = [];
  for (const [key, members] of grouped) {
    const rows = members.map((m) => m.row);
    const rsVals = rows.map((r) => r.rs);
    const medRs = median(rsVals);
    const avgRs = average(rsVals);
    const denom = rows.length || 1;
    const uptrendPct = Math.round((rows.filter((r) => r.inUptrend).length / denom) * 100);
    const above50Pct = Math.round((rows.filter((r) => r.vs50 > 0).length / denom) * 100);
    const above200Pct = Math.round((rows.filter((r) => r.vs200 > 0).length / denom) * 100);
    const h = hist.get(key);
    const rsNow = avgRs;
    const mom5 = h ? h[n - 1] - h[Math.max(0, n - 6)] : 0;
    const trails = sampleTrail(h, n - 60, n - 1, 6);
    const meta = metaFn(members);
    list.push({
      key,
      group: meta.group,
      label: meta.label || meta.group,
      sector: meta.sector,
      n: members.length,
      rs: Math.round(medRs),
      rs5: Math.round(medRs),
      medRs: Math.round(medRs),
      med_rs: Math.round(medRs),
      avgRs: Math.round(avgRs),
      avg_rs: Math.round(avgRs),
      mom: Math.round(mom5),
      mom5: Math.round(mom5),
      leaders: rows.filter((r) => r.leader).length,
      breakouts: members.filter((m) => {
        const b = m.bases[m.bases.length - 1];
        return b && b.outIdx != null && dates.length - 1 - b.outIdx <= 15;
      }).length,
      pctUp: Math.round((rows.filter((r) => r.chg > 0).length / rows.length) * 100),
      pct_up: Math.round((rows.filter((r) => r.chg > 0).length / rows.length) * 100),
      uptrend: uptrendPct,
      above50: above50Pct,
      above200: above200Pct,
      trail: trails,
      hist: h,
      members,
    });
  }
  return list;
}

function buildIndices(stocks, dates, allStocks, realIndices) {
  const n = dates.length;
  const items = [];
  const usedIsins = new Set();
  for (const def of INDEX_DEFS) {
    const members = indexMembers(def, stocks);
    if (!members.length) continue;
    const real = realIndices && realIndices[def.code];
    const s = real
      ? { o: real.o, h: real.h, l: real.l, c: real.c, v: real.v, scale: 1 }
      : indexSeries(def, members, dates);
    let isin = `IDX${def.code}`;
    let k = 1;
    while (usedIsins.has(isin)) isin = `IDX${def.code}${k++}`;
    usedIsins.add(isin);
    const exchange = def.code.startsWith("BSE") || def.code === "SENSEX" ? "BSE" : "NSE";
    const item = {
      isin,
      sym: def.code,
      name: def.name,
      sector: "Index",
      industry: def.kind,
      kind: def.kind,
      exchange,
      members: members.length,
      mcap: members.reduce((a, m) => a + m.mcap, 0),
      band: "fo",
      o: s.o,
      h: s.h,
      l: s.l,
      c: s.c,
      v: s.v,
      ohlcScale: s.scale,
      memberStocks: members,
      bases: [],
    };
    item.ma50 = movingAverage(item.c, 50);
    item.ma150 = movingAverage(item.c, 150);
    item.ma200 = movingAverage(item.c, 200);
    item.hi252 = rollingExtreme(item.h, 252, true);
    item.lo252 = rollingExtreme(item.l, 252, false);
    item.bases = detectIndexBases(item.o, item.h, item.l, item.c);
    item.stage = indexStage(item, n);
    item.modelBasket = !real;
    items.push(item);
  }
  const rsList = computeRs(items);
  items.forEach((item, i) => {
    item.rs = rsList[i];
    item.row = buildRow(item, dates, {
      stage: item.stage,
      mcap: item.mcap,
      band: item.band,
      announcements: [],
      earnings: null,
      exchange: item.exchange,
    });
    item.row.modelBasket = !!item.modelBasket;
  });
  return items;
}

function buildBreadth(stocks, dates) {
  const n = dates.length;
  const N = stocks.length;
  const bo = new Int16Array(n);
  const sq = new Int16Array(n);
  for (const s of stocks) {
    for (const b of s.bases) {
      if (b.outIdx != null && b.outIdx < n) bo[b.outIdx]++;
      const end = b.endIdx == null ? n - 1 : b.endIdx;
      for (let d = b.startIdx; d <= end && d < n; d++) {
        if (s.volAvg50[d] > 0 && s.v[d] < s.volAvg50[d] * 0.7) sq[d]++;
      }
    }
  }
  const daily = [];
  for (let d = 0; d < n; d++) {
    let uptrend = 0;
    let above50 = 0;
    let above200 = 0;
    let fromHigh = 0;
    let fromLow = 0;
    let up = 0;
    let down = 0;
    for (const s of stocks) {
      const close = s.c[d];
      if (d > 0) {
        if (close > s.c[d - 1]) up++;
        else if (close < s.c[d - 1]) down++;
      }
      if (s.ma50[d] > 0 && close > s.ma50[d]) above50++;
      if (s.ma200[d] > 0 && close > s.ma200[d]) above200++;
      if (
        s.ma50[d] > 0 &&
        s.ma150[d] > 0 &&
        s.ma200[d] > 0 &&
        close > s.ma50[d] &&
        s.ma50[d] > s.ma150[d] &&
        s.ma150[d] > s.ma200[d]
      ) {
        uptrend++;
      }
      if (s.hi252[d] > 0 && close >= s.hi252[d] * 0.98) fromHigh++;
      if (s.lo252[d] > 0 && close <= s.lo252[d] * 1.05) fromLow++;
    }
    daily.push({
      d: dates[d],
      uptrend: Math.round((uptrend / N) * 100),
      above50: Math.round((above50 / N) * 100),
      above200: Math.round((above200 / N) * 100),
      fromHigh: Math.round((fromHigh / N) * 100),
      fromLow: Math.round((fromLow / N) * 100),
      up: Math.round((up / N) * 100),
      down: Math.round((down / N) * 100),
      breakouts: bo[d],
      squats: sq[d],
    });
  }
  const weekly = [];
  const weekKey = (iso) => {
    const dt = new Date(`${iso}T00:00:00Z`);
    const dow = (dt.getUTCDay() + 6) % 7;
    dt.setUTCDate(dt.getUTCDate() - dow);
    return dt.toISOString().slice(0, 10);
  };
  for (let d = 0; d < n; d++) {
    if (d === n - 1 || weekKey(dates[d]) !== weekKey(dates[d + 1])) weekly.push(daily[d]);
  }
  return { daily, weekly };
}

export function screenMatches(row, key) {
  switch (key) {
    case "vcp":
      return !!(
        row.base &&
        row.base.end === null &&
        row.base.depth <= 20 &&
        row.base.weeks >= 4 &&
        row.rs >= 55 &&
        row.fromHigh >= -20
      );
    case "leaders":
      return row.leader;
    case "high52":
      return row.fromHigh >= -3;
    case "pullback":
      return row.inUptrend && row.vs50 >= -3 && row.vs50 <= 6;
    case "squat":
      return row.squats > 0;
    case "powering":
      return row.poweringUp;
    case "forming":
    case "fresh":
    case "climbing":
    case "played":
    case "base":
      return row.stage === key;
    case "all":
      return true;
    default:
      return false;
  }
}

function countScreen(key, rows) {
  return rows.filter((r) => screenMatches(r, key)).length;
}

export function deriveMarket(universe, rawStocks, dates, opts = {}) {
  const n = dates.length;
  const asOf = dates[n - 1];

  for (const item of rawStocks) {
    item.ma50 = movingAverage(item.c, 50);
    item.ma150 = movingAverage(item.c, 150);
    item.ma200 = movingAverage(item.c, 200);
    item.hi252 = rollingExtreme(item.h, 252, true);
    item.lo252 = rollingExtreme(item.l, 252, false);
    item.volAvg50 = rollingMean(item.v, 50);
  }
  const rsList = computeRs(rawStocks);
  rawStocks.forEach((item, i) => {
    item.rs = rsList[i];
  });

  // Stock event calendars and rows.
  for (const item of rawStocks) {
    const last = item.bases[item.bases.length - 1];
    if (
      item.stage !== "base" &&
      last &&
      last.outIdx != null &&
      last.status === "extended" &&
      item.c[n - 1] < last.pivot
    ) {
      last.status = "broken";
    }
    item.stage = stockStage(item);
    const ev = opts.real
      ? { events: [], rowAnnouncements: [], announcements: [], earnings: null }
      : makeStockEvents(item, dates);
    item.events = ev.events;
    item.row = buildRow(item, dates, {
      stage: item.stage,
      mcap: item.mcap,
      band: item.band,
      announcements: ev.rowAnnouncements,
      earnings: ev.earnings,
    });
    item.eventsFull = ev.events;
    item.announcementsFull = ev.announcements;
  }
  const rows = rawStocks.map((s) => s.row);
  const stockByIsin = new Map(rawStocks.map((s) => [s.isin, s]));

  // Peers: closest market caps in the same industry, topped up by sector.
  const peersByIsin = new Map();
  for (const s of rawStocks) {
    const score = (o) => Math.abs(Math.log((o.mcap || 1) / (s.mcap || 1)));
    let candidates = rawStocks
      .filter((o) => o !== s && o.industry === s.industry)
      .sort((a, b) => score(a) - score(b) || (a.isin < b.isin ? -1 : 1));
    if (candidates.length < 3) {
      const extra = rawStocks
        .filter((o) => o !== s && o.sector === s.sector && o.industry !== s.industry)
        .sort((a, b) => score(a) - score(b));
      candidates = candidates.concat(extra);
    }
    if (candidates.length < 3) {
      const extra = rawStocks
        .filter((o) => o !== s && !candidates.includes(o))
        .sort((a, b) => score(a) - score(b));
      candidates = candidates.concat(extra);
    }
    const want = 3 + (makeRng(`peers:${s.isin}`)() * 6) | 0;
    peersByIsin.set(
      s.isin,
      candidates.slice(0, Math.min(8, Math.max(3, want))).map((o) => o.row),
    );
  }

  // Indices.
  const indices = buildIndices(rawStocks, dates, rawStocks, opts.realIndices);
  const indexByIsin = new Map(indices.map((i) => [i.isin, i]));
  const indexRows = indices.map((i) => i.row);

  // Index memberships per stock (broad first, then sector/thematic).
  const membershipRaw = new Map();
  for (const idx of indices) {
    for (const m of idx.memberStocks) {
      if (!membershipRaw.has(m.isin)) membershipRaw.set(m.isin, { broad: [], other: [] });
      const bucket = membershipRaw.get(m.isin);
      if (idx.kind === "broad") bucket.broad.push(idx.name);
      else bucket.other.push(idx.name);
    }
  }
  const membershipsByIsin = new Map();
  for (const [isin, bucket] of membershipRaw) {
    let names = bucket.broad.slice(0, 5).concat(bucket.other.slice(0, 3));
    if (names.length < 3) names = bucket.broad.concat(bucket.other);
    if (names.length < 3) {
      for (const fallback of ["Nifty 500", "BSE 500", "Nifty 100"]) {
        if (!names.includes(fallback)) names.push(fallback);
        if (names.length >= 3) break;
      }
    }
    membershipsByIsin.set(isin, names.slice(0, 8));
  }

  // Breadth.
  const { daily: breadthDaily, weekly: breadthWeekly } = buildBreadth(rawStocks, dates);

  // Sector and industry statistics.
  const sectors = buildGroupStats(
    rawStocks,
    dates,
    (s) => s.sectorKey,
    (members) => ({
      group: members[0].sector,
      label: members[0].sector,
      sector: members[0].sector,
    }),
  ).sort((a, b) => b.rs5 - a.rs5);

  const industries = buildGroupStats(
    rawStocks,
    dates,
    (s) => s.industryKey,
    (members) => ({
      group: members[0].sector,
      label: members[0].industry,
      sector: members[0].sector,
    }),
  ).sort((a, b) => b.rs - a.rs);

  // Global announcements timeline.
  const announcements = [];
  for (const s of rawStocks) {
    for (const a of s.announcementsFull) {
      announcements.push({
        d: a.d,
        isin: s.isin,
        sym: s.sym,
        name: s.name,
        label: a.label,
        detail: a.detail,
        kind: a.kind,
      });
    }
    const earnings = s.row.earnings;
    if (earnings && earnings.d <= asOf) {
      announcements.push({
        d: earnings.d,
        isin: s.isin,
        sym: s.sym,
        name: s.name,
        label: "Results announced",
        detail: "Q2 earnings",
        kind: "results",
      });
    }
  }
  announcements.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.sym < b.sym ? -1 : 1));

  const counts = {};
  for (const k of STAGE_KEYS) counts[k] = rows.filter((r) => r.stage === k).length;
  const screens = SCREEN_DEFS.map((s) => ({ ...s, count: countScreen(s.key, rows) }));

  const inUptrend = rows.filter((r) => r.inUptrend).length;
  const latest = breadthDaily[breadthDaily.length - 1];
  const health = {
    universe: rows.length,
    in_uptrend: inUptrend,
    pct_uptrend: Math.round((inUptrend / rows.length) * 100),
    leaders: rows.filter((r) => r.leader).length,
    in_base: rows.filter((r) => r.stage !== "base").length,
    breaking_out: counts.fresh,
    running: counts.climbing,
    exited: counts.played,
  };
  let regime = "neutral";
  if (health.pct_uptrend >= 55 && latest.up >= latest.down) regime = "risk-on";
  else if (health.pct_uptrend < 40) regime = "risk-off";

  const lastBars = rawStocks.map((s) => s.c[n - 1]);
  let aboveOpen = 0;
  for (const s of rawStocks) if (s.c[n - 1] > s.o[n - 1]) aboveOpen++;
  const latestBreadth = {
    ...latest,
    high52: latest.fromHigh,
    low52: latest.fromLow,
    fromOpen: Math.round((aboveOpen / rawStocks.length) * 100),
  };

  return {
    dates,
    asOf,
    universe,
    stocks: rawStocks,
    rows,
    stockByIsin,
    peersByIsin,
    indices,
    indexRows,
    indexByIsin,
    membershipsByIsin,
    breadthDaily,
    breadthWeekly,
    latestBreadth,
    sectors,
    industries,
    counts,
    screens,
    health,
    regime,
    announcements,
    lastBars,
  };
}
