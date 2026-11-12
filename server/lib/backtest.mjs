// A deterministic portfolio backtest over the recorded pivot-breakout events.
// Signals are precomputed once; a run only re-simulates the portfolio, so the
// POST endpoint stays well under two seconds.

import { SCREEN_DEFS } from "./derive.mjs";

export const BACKTEST_FROM = "2016-04-01";
export const DEFAULT_CONFIG = {
  screen: "vcp",
  stop: 8,
  exit: "dma50",
  cost: 0.25,
  capital: 1000000,
  positions: 10,
  risk: 1,
  cap: 30,
  turnover: 10,
  sizing: "risk",
  benchmark: "nifty500",
};

const r2 = (x) => Math.round((Number.isFinite(x) ? x : 0) * 100) / 100;
const r1 = (x) => Math.round((Number.isFinite(x) ? x : 0) * 10) / 10;

function shortDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(d).padStart(2, "0")} ${months[m - 1] || ""} ${String(y).slice(2)}`;
}

function smaAt(values, day, period) {
  if (day + 1 < period) return 0;
  let sum = 0;
  for (let k = day - period + 1; k <= day; k++) sum += values[k];
  return sum / period;
}

function screenLabel(key) {
  const def = SCREEN_DEFS.find((s) => s.key === key);
  return def ? def.label : key === "all" ? "All breakouts" : key;
}

function screenPass(signal, screen) {
  if (!screen || screen === "all") return true;
  const tags = signal.tags;
  if (screen === "vcp") return tags.vcp;
  if (screen === "leaders") return tags.leaders;
  if (screen === "high52") return tags.high52;
  if (screen === "pullback") return tags.pullback;
  if (screen === "squat") return tags.squat;
  if (screen === "powering") return tags.powering;
  if (screen === "forming" || screen === "fresh" || screen === "climbing" || screen === "played" || screen === "base") {
    return true;
  }
  return true;
}

export function buildSignals(state) {
  const n = state.dates.length;
  const byDay = Array.from({ length: n }, () => []);
  const signals = [];
  for (let si = 0; si < state.stocks.length; si++) {
    const s = state.stocks[si];
    for (const b of s.bases) {
      if (b.outIdx == null || b.outIdx < 0 || b.outIdx >= n) continue;
      if (b.status === "failed") continue;
      const confirmIdx = b.outIdx + 1;
      if (confirmIdx >= n) continue;
      // Trade only confirmed breakouts: the pivot was cleared on the
      // breakout day and held on the following session.
      if (!(s.c[b.outIdx] > b.pivot && s.c[confirmIdx] > b.pivot)) continue;
      const d = confirmIdx;
      const price = s.c[d];
      if (!(price > 0)) continue;
      const depth = ((b.pivot - b.lo) / b.pivot) * 100;
      const end = b.endIdx == null ? n - 1 : b.endIdx;
      const weeks = Math.max(1, Math.round((end - b.startIdx + 1) / 5));
      const rs = s.rs[d];
      const ma50 = s.ma50[d];
      const ma150 = s.ma150[d];
      const ma200 = s.ma200[d];
      const inUp =
        ma50 > 0 && ma150 > 0 && ma200 > 0 && price > ma50 && ma50 > ma150 && ma150 > ma200;
      const vs50 = ma50 > 0 ? ((price - ma50) / ma50) * 100 : 0;
      const hi = s.hi252[d] || price;
      const fromHigh = ((price - hi) / hi) * 100;
      const sig = {
        si,
        d,
        rs,
        depth,
        weeks,
        price,
        status: b.status,
        startIdx: b.startIdx,
        tags: {
          vcp: depth <= 20 && weeks >= 4 && rs >= 55,
          leaders: rs >= 80 && inUp,
          high52: fromHigh >= -3,
          pullback: inUp && vs50 >= -2 && vs50 <= 6,
          squat: b.squats > 0,
          powering: b.dryUp < 0.76 && rs >= 65,
        },
      };
      signals.push(sig);
      byDay[d].push(sig);
    }
  }
  for (const arr of byDay) arr.sort((a, b) => b.rs - a.rs);
  return { signals, byDay };
}

function medianDailyValue(s, d) {
  const from = Math.max(0, d - 49);
  const vals = [];
  for (let k = from; k <= d; k++) vals.push(s.c[k] * s.v[k]);
  vals.sort((x, y) => x - y);
  return vals[vals.length >> 1] || 0;
}

function portfolioValue(positions, day) {
  let v = 0;
  for (const p of positions) v += p.shares * p.stock.c[day];
  return v;
}

export function runBacktest(state, rawConfig = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...rawConfig };
  const dates = state.dates;
  const n = dates.length;
  let startIdx = dates.findIndex((d) => d >= (cfg.from || BACKTEST_FROM));
  if (startIdx < 0) startIdx = 0;
  let endIdx = n - 1;
  if (cfg.to) {
    const after = dates.findIndex((d) => d > cfg.to);
    endIdx = after < 0 ? n - 1 : after - 1;
  }
  if (endIdx < startIdx) endIdx = startIdx;

  const BENCH_SYMBOLS = { nifty500: "NIFTY500", nifty50: "NIFTY50", sensex: "SENSEX" };
  const benchSym = BENCH_SYMBOLS[cfg.benchmark] || "NIFTY500";
  const bench =
    state.indices.find((i) => i.sym === benchSym) ||
    state.indices.find((i) => i.sym === "NIFTY500") ||
    state.indices.find((i) => i.kind === "broad") ||
    state.indices[0];
  const benchStart = bench ? bench.c[startIdx] || 1 : 1;

  let cash = cfg.capital;
  const positions = [];
  const closed = [];
  const equity = [];
  const costFrac = cfg.cost / 100;
  const stopFrac = cfg.stop / 100;
  let exposureSum = 0;
  let exposureDays = 0;

  for (let day = startIdx; day <= endIdx; day++) {
    // Exits first.
    for (let p = positions.length - 1; p >= 0; p--) {
      const pos = positions[p];
      if (day <= pos.entryIdx) continue;
      const s = pos.stock;
      const low = s.l[day];
      const close = s.c[day];
      const open = s.o[day];
      let exitPx = null;
      let reason = null;
      if (low <= pos.stop) {
        exitPx = Math.min(open, pos.stop);
        reason = "Stop hit";
      } else if (cfg.exit === "dma50") {
        const ma = s.ma50[day];
        if (ma > 0 && close < ma) {
          exitPx = close;
          reason = "Close below 50DMA";
        }
      } else if (cfg.exit === "dma20") {
        const ma = smaAt(s.c, day, 20);
        if (ma > 0 && close < ma) {
          exitPx = close;
          reason = "Close below 20DMA";
        }
      } else if (cfg.exit === "fixed20") {
        const target = pos.entryPx * 1.2;
        if (s.h[day] >= target) {
          exitPx = open >= target ? open : target;
          reason = "20% target";
        }
      } else if (cfg.exit === "trail") {
        const trail = Math.max(pos.stop, (pos.high ?? pos.entryPx) * (1 - stopFrac));
        if (low <= trail) {
          exitPx = Math.min(open, trail);
          reason = "Trailing stop";
        }
      }
      if (exitPx != null) {
        cash += pos.shares * exitPx * (1 - costFrac);
        closed.push({
          si: pos.si,
          isin: pos.isin,
          sym: pos.sym,
          name: pos.name,
          entryIdx: pos.entryIdx,
          entryDate: pos.entryDate,
          entryPx: pos.entryPx,
          exitIdx: day,
          exitDate: dates[day],
          exitPx,
          ret: (exitPx / pos.entryPx - 1) * 100,
          held: day - pos.entryIdx,
          reason,
          baseStartIdx: pos.baseStartIdx,
        });
        positions.splice(p, 1);
      }
    }

    // Track the high-water mark for trailing stops.
    for (const p of positions) p.high = Math.max(p.high ?? p.entryPx, p.stock.h[day]);

    // New entries at the close of the signal day.
    const signals = state.signals.byDay[day];
    if (signals && signals.length && positions.length < cfg.positions) {
      const equityNow = cash + portfolioValue(positions, day);
      const slots = cfg.positions - positions.length;
      let filled = 0;
      for (const sig of signals) {
        if (filled >= slots) break;
        if (!screenPass(sig, cfg.screen)) continue;
        if (positions.some((p) => p.si === sig.si)) continue;
        const s = state.stocks[sig.si];
        const px = s.c[day];
        if (!(px > 0)) continue;
        const stopPx = px * (1 - stopFrac);
        const perShareRisk = px - stopPx;
        if (perShareRisk <= 0) continue;
        const capValue = equityNow * (cfg.cap / 100);
        const turnoverValue = (medianDailyValue(s, day) * cfg.turnover) / 100;
        const cashValue = cash / (1 + costFrac);
        const maxValue = Math.min(capValue, turnoverValue, cashValue);
        let shares;
        if (cfg.sizing === "equal") {
          shares = Math.floor(Math.min(equityNow / cfg.positions, maxValue) / px);
        } else {
          const riskAmount = equityNow * (cfg.risk / 100);
          shares = Math.min(Math.floor(riskAmount / perShareRisk), Math.floor(maxValue / px));
        }
        if (shares <= 0) continue;
        const value = shares * px;
        cash -= value * (1 + costFrac);
        positions.push({
          si: sig.si,
          isin: s.isin,
          sym: s.sym,
          name: s.name,
          stock: s,
          shares,
          entryIdx: day,
          entryDate: dates[day],
          entryPx: px,
          stop: stopPx,
          high: s.h[day],
          baseStartIdx: sig.startIdx,
        });
        filled++;
      }
    }

    const invested = portfolioValue(positions, day);
    const eq = cash + invested;
    equity.push({ day, eq, invested, cash });
    exposureSum += eq > 0 ? invested / eq : 0;
    exposureDays++;
  }

  const final = equity.length ? equity[equity.length - 1].eq : cfg.capital;
  const finalDate = dates[endIdx];
  const fromDate = dates[startIdx];
  const calendarYears = Math.max(
    0.25,
    (new Date(`${finalDate}T00:00:00Z`) - new Date(`${fromDate}T00:00:00Z`)) /
      (365.25 * 24 * 3600 * 1000),
  );
  const cagr = final > 0 ? (Math.pow(final / cfg.capital, 1 / calendarYears) - 1) * 100 : 0;

  // Max drawdown and monthly curve.
  let peak = cfg.capital;
  let maxDD = 0;
  const curve = [];
  for (let k = 0; k < equity.length; k++) {
    const e = equity[k];
    if (e.eq > peak) peak = e.eq;
    const dd = peak > 0 ? ((peak - e.eq) / peak) * 100 : 0;
    if (dd > maxDD) maxDD = dd;
    const d = dates[e.day];
    const nextDay = k + 1 < equity.length ? dates[equity[k + 1].day] : null;
    const isMonthEnd = !nextDay || nextDay.slice(0, 7) !== d.slice(0, 7);
    if (isMonthEnd) {
      curve.push({
        d,
        v: Math.round(e.eq),
        bench: bench ? Math.round((cfg.capital * bench.c[e.day]) / benchStart) : cfg.capital,
      });
    }
  }
  if (curve.length && curve[curve.length - 1].d !== finalDate) {
    const e = equity[equity.length - 1];
    curve.push({
      d: finalDate,
      v: Math.round(e.eq),
      bench: bench ? Math.round((cfg.capital * bench.c[endIdx]) / benchStart) : cfg.capital,
    });
  }

  // Calendar-year returns.
  const years = [];
  let prevEq = cfg.capital;
  let prevBench = cfg.capital;
  for (let k = 0; k < equity.length; k++) {
    const d = dates[equity[k].day];
    const next = k + 1 < equity.length ? dates[equity[k + 1].day] : null;
    if (!next || next.slice(0, 4) !== d.slice(0, 4)) {
      const b = bench ? (cfg.capital * bench.c[equity[k].day]) / benchStart : cfg.capital;
      years.push({
        year: Number(d.slice(0, 4)),
        pct: r1(((equity[k].eq / prevEq) - 1) * 100),
        bench: r1(((b / prevBench) - 1) * 100),
      });
      prevEq = equity[k].eq;
      prevBench = b;
    }
  }
  const yearSorted = years.slice().sort((a, b) => b.pct - a.pct);
  const bestYear = yearSorted[0] || { year: Number(finalDate.slice(0, 4)), pct: 0 };
  const worstYear = yearSorted[yearSorted.length - 1] || bestYear;

  // Trade statistics.
  const wins = closed.filter((t) => t.ret > 0);
  const losses = closed.filter((t) => t.ret <= 0);
  const grossWin = wins.reduce((a, t) => a + t.ret, 0);
  const grossLoss = losses.reduce((a, t) => a + t.ret, 0);
  const avgWin = wins.length ? grossWin / wins.length : 0;
  const avgLoss = losses.length ? grossLoss / losses.length : 0;
  const avgTrade = closed.length ? closed.reduce((a, t) => a + t.ret, 0) / closed.length : 0;
  const winRate = closed.length ? (wins.length / closed.length) * 100 : 0;
  const profitFactor = grossLoss < 0 ? grossWin / Math.abs(grossLoss) : grossWin > 0 ? 99 : 0;

  const openRows = positions.map((p) => {
    const current = p.stock.c[endIdx];
    return {
      si: p.si,
      isin: p.isin,
      sym: p.sym,
      name: p.name,
      entryIdx: p.entryIdx,
      entryDate: p.entryDate,
      entryPx: p.entryPx,
      exitDate: null,
      exitPx: null,
      ret: (current / p.entryPx - 1) * 100,
      held: endIdx - p.entryIdx,
      reason: "Still open",
      baseStartIdx: p.baseStartIdx,
    };
  });
  const tradeRows = [...closed, ...openRows]
    .sort((a, b) => b.entryIdx - a.entryIdx)
    .slice(0, 250)
    .map((t) => ({
      isin: t.isin,
      sym: t.sym,
      name: t.name,
      entryDate: t.entryDate,
      entryPx: r2(t.entryPx),
      exitDate: t.exitDate,
      exitPx: t.exitPx == null ? null : r2(t.exitPx),
      ret: r1(t.ret),
      held: t.held,
      reason: t.reason,
      base: `from ${shortDate(dates[t.baseStartIdx])}`,
    }));

  return {
    screen: cfg.screen,
    label: screenLabel(cfg.screen),
    from: fromDate,
    to: finalDate,
    capital: cfg.capital,
    final: Math.round(final),
    multiple: r2(final / cfg.capital),
    cagr: r1(cagr),
    bestYear,
    worstYear,
    maxDD: r1(maxDD),
    trades: closed.length,
    winRate: r1(winRate),
    avgWin: r1(avgWin),
    avgLoss: r1(avgLoss),
    avgTrade: r1(avgTrade),
    profitFactor: r2(profitFactor),
    exposure: r1(exposureDays ? (exposureSum / exposureDays) * 100 : 0),
    curve,
    years,
    tradeRows,
    config: {
      stop: cfg.stop,
      exit: cfg.exit,
      cost: cfg.cost,
      positions: cfg.positions,
      risk: cfg.risk,
      sizing: cfg.sizing,
      cap: cfg.cap,
      turnover: cfg.turnover,
      benchmark: cfg.benchmark,
    },
  };
}

export function initBacktest(state) {
  state.signals = buildSignals(state);
  state.houseResult = runBacktest(state, { ...DEFAULT_CONFIG, screen: "vcp" });
  return state.houseResult;
}
