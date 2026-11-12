# Stock Patterns API contract

The web app talks to the Node API at `/api/*` (dev: Vite proxies to `http://localhost:8787`).
All responses are JSON with `ok: true` unless noted. All prices are INR, dates are
`YYYY-MM-DD`, and percentages are numbers (`3.4` means +3.4%).

The default data source is a **real NSE snapshot**: Nifty 500 constituents from
NiftyIndices.com plus daily NSE OHLCV from Yahoo Finance, adjusted for corporate actions.
The analysis (bases, stages, RS, breadth, backtests) is derived locally. If the snapshot is
missing, the server falls back to a seeded synthetic market (`BP_DATA=synthetic`).

## Core types

```ts
type Base = {
  n: number;            // base number, 1 = oldest
  start: string;
  end: string | null;   // null if still forming
  pivot: number;        // resistance / trigger
  lo: number;           // base low
  depth: number;        // (pivot - lo) / pivot * 100
  weeks: number;
  status: "forming" | "broken" | "failed" | "extended";
  out: string | null;   // breakout date
};

type StockRow = {
  isin: string;
  sym: string;
  name: string;
  sector: string;           // e.g. "Financial Services"
  industry: string;         // e.g. "Private Sector Bank"
  price: number;
  chg: number;              // day %
  asOf: string;
  o: number; h: number; l: number;   // latest session
  volume: number;
  mcap: number;             // ₹ crore
  rs: number;               // 1..99 relative-strength rating
  dma50: number; dma150: number; dma200: number;
  vs50: number; vs150: number; vs200: number;  // % above/below
  fromHigh: number;         // % from 52-week high (negative)
  aboveLow: number;         // % above 52-week low
  inUptrend: boolean;       // close > dma50 > dma150 > dma200
  leader: boolean;          // rs >= 80 && inUptrend
  stage: "forming" | "fresh" | "climbing" | "played" | "base";
  stageLabel: string;       // "Forming", "Fresh breakout", ...
  base: Base | null;        // current / most recent base
  bases: Base[];            // last ~8 bases
  pivot: number | null;
  squats: number;
  shakeouts: number;
  poweringUp: boolean;
  coolingOff: boolean;
  band: string;             // "fo" | "20% band" | "5% band"
  spark: number[];          // last 110 closes
  announcements: { d: string; label: string }[];
  earnings: { d: string; label: string } | null;
};
```

## Endpoints

### `GET /api/meta`
```json
{
  "ok": true, "asOf": "2026-11-12",
  "dataSource": { "mode": "real",
                  "source": "NSE end-of-day via Yahoo Finance; constituents from niftyindices.com",
                  "fetchedAt": "2026-11-12T12:43:30.228Z", "failures": 2 },
  "regime": "risk-off",
  "health": { "universe": 499, "in_uptrend": 109, "pct_uptrend": 22,
              "leaders": 53, "in_base": 298, "breaking_out": 21,
              "running": 22, "exited": 27 },
  "counts": { "forming": 228, "fresh": 21, "climbing": 22, "played": 27, "base": 201 },
  "screens": [{ "key": "vcp", "label": "VCP", "count": 67, "desc": "..." }],
  "sectors": [{ "group": "Banks", "n": 20, "rs5": 78, "mom5": 2,
                "leaders": 7, "breakouts": 2, "med_rs": 72, "avg_rs": 70,
                "pct_up": 60, "trail": [71, 74, 76, 78] }]
}
```

### `GET /api/stocks`
Query: `screen` (`forming|fresh|climbing|played|base|all|vcp|leaders|high52|pullback|squat|powering`),
`page` (1-based), `per` (default 24, max 100), `sort` (`rs|chg|price|mcap|name|pivot`),
`dir` (`asc|desc`), `sector`, `industry`, `q` (symbol/name search), `ann` (`1` only with
announcements).
```json
{ "ok": true, "total": 67, "page": 1, "per": 24, "counts": {...}, "rows": [StockRow] }
```

### `GET /api/stock/:isin`
```json
{ "ok": true, "row": StockRow, "measures": { "atr": 3.2, "dryUp": 0.71,
  "tightening": 0.82, "upDownVol": 1.4, "overhead": 1.2 },
  "peers": [StockRow], "events": [{ "d": "2026-11-11", "kind": "earnings",
  "label": "Q2 earnings", "detail": "Results announced" }],
  "memberships": ["Nifty 500", "Nifty 100", "BSE 100"] }
```

### `GET /api/ohlc/:isin?range=6M`
Range: `1W|1M|3M|6M|YTD|1Y|2Y|5Y|MAX`. Returns ~daily bars.
```json
{ "ok": true, "isin": "...", "range": "6M",
  "bars": [{ "d": "2026-05-12", "o": 100, "h": 103, "l": 99, "c": 102, "v": 1200000,
             "rs": 72, "ma50": 98.4, "ma150": 94.1, "ma200": 91.7 }] }
```
`bars` must include ~220 extra trading days **before** the visible range so the
client can draw 150/200-day averages from the first visible bar. Each bar carries
its own precomputed `ma50`, `ma150`, `ma200` (null before enough history).

### `GET /api/cards?isins=a,b,c&days=110`
Bulk candle data for stock cards.
```json
{ "ok": true, "days": ["2026-05-01", "..."],
  "data": { "INE...": { "bars": [{ "d":"", "o":0,"h":0,"l":0,"c":0,"v":0 }],
                        "bases": [Base], "pivot": 100.5 } } }
```

### `GET /api/screens`
```json
{ "ok": true, "screens": [{ "key": "vcp", "label": "VCP", "count": 67,
  "desc": "Volatility contraction: a series of tighter pullbacks inside a base.",
  "rule": "3+ contractions · depth falling · dry-up volume" }],
  "house": { "screen": "vcp", "label": "VCP", "trades": 856 } }
```

### `GET /api/indices?group=all`
```json
{ "ok": true, "indices": [StockRow & { "members": 50,
  "kind": "broad|sector|thematic|strategy", "exchange": "NSE|BSE" }] }
```

### `GET /api/index/:isin`
```json
{ "ok": true, "row": StockRow, "members": [StockRow] }
```

### `GET /api/industries`
```json
{ "ok": true, "industries": [{ "key": "private-sector-bank", "label": "Private Sector Bank",
  "group": "Banks", "n": 12, "rs": 78, "medRs": 72, "pctUp": 58, "leaders": 5,
  "breakouts": 2, "uptrend": 58, "above50": 50, "above200": 67,
  "trail": [60, 66, 70, 78] }] }
```

### `GET /api/industry/:key`
```json
{ "ok": true, "industry": { "key": "...", "label": "...", "group": "Banks", "n": 12,
  "rs": 78, "rank": 15, "of": 53, "state": "Powering up" },
  "subgroups": [{ "label": "Private Sector Bank", "n": 9 }],
  "rows": [StockRow] }
```

### `GET /api/breadth?range=6M`
Range: `1M|3M|6M|YTD|1Y|3Y|5Y|MAX`.
```json
{ "ok": true, "asOf": "2026-11-12", "universe": 499,
  "series": [{ "d": "2026-05-12", "uptrend": 35, "above50": 48, "above200": 54,
    "fromHigh": 6, "fromLow": 5, "up": 55, "down": 44, "breakouts": 3, "squats": 12 }],
  "latest": { "uptrend": 35, "above50": 48, "above200": 54, "fromHigh": 6,
    "fromLow": 5, "up": 55, "down": 44, "breakouts": 3, "squats": 12,
    "chg": { "uptrend": 16.1, "above50": -25.1, "above200": 12.6 } } }
```

### `GET /api/sectors?window=1M`
```json
{ "ok": true, "window": "1M", "groups": [{ "key": "banks", "group": "Banks", "n": 20,
  "rs": 78, "mom": 2, "leaders": 7, "breakouts": 2, "pctUp": 60, "trail": [..] }] }
```

### `GET /api/rotation`
```json
{ "ok": true, "quadrants": [{ "group": "Banks", "rs": 78, "mom": 2, "n": 20 }],
  "windows": ["1W","1M","3M","6M"] }
```

### `GET /api/backtest/house` and `POST /api/backtest/run`
POST body: `{ "screen": "vcp", "stop": 8, "exit": "dma50", "cost": 0.25,
  "capital": 1000000, "positions": 10, "risk": 1, "cap": 30, "turnover": 10 }`
```json
{ "ok": true, "result": { "screen": "vcp", "label": "VCP", "from": "2016-04-01",
  "to": "2026-11-11", "capital": 1000000, "final": 17546925, "multiple": 17.55,
  "cagr": 29.8, "bestYear": { "year": 2017, "pct": 172.7 },
  "worstYear": { "year": 2026, "pct": -36.1 }, "maxDD": 36.1, "trades": 856,
  "winRate": 30.3, "avgWin": 35.4, "avgLoss": -7.1, "avgTrade": 5.7,
  "profitFactor": 2.15, "exposure": 82.9,
  "curve": [{ "d": "2016-04-29", "v": 1000000, "bench": 1000000 }],
  "years": [{ "year": 2016, "pct": 24.4, "bench": 3.4 }],
  "tradeRows": [{ "isin": "INE...", "sym": "HDFCBANK", "name": "HDFC Bank Ltd.",
    "entryDate": "2026-10-30", "entryPx": 812, "exitDate": null, "exitPx": null,
    "ret": 2.0, "held": 0, "reason": "Still open", "base": "from 29 Sep 26" }]
  // up to the latest 250 trades, newest first, for the table
  } }
```

### `GET /api/search?q=rel`
```json
{ "ok": true, "hits": [{ "isin": "...", "sym": "REL", "name": "...",
  "rs": 72, "stage": "forming", "price": 354, "chg": 3.25 }] }
```

### `GET /api/announcements?limit=20`
```json
{ "ok": true, "items": [{ "d": "2026-11-11", "isin": "...", "sym": "...",
  "name": "...", "label": "Results announced", "detail": "Q2 earnings", "kind": "results" }] }
```

### `GET /api/compare?isins=a,b,c`
```json
{ "ok": true, "days": ["..."], "series": { "isin": [numbers normalized to 100] },
  "rows": [StockRow] }
```
