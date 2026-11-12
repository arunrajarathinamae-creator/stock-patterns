# Stock Patterns

An inspired, independently built clone of the public **BananaPatterns** product surface:
an Indian-equity screener with base/breakout analysis, technical charts, market breadth,
sector rotation, indices, industries, watchlists and backtests.

> **Demo analysis, real prices.** The universe is the Nifty 500 and the daily bars are NSE
> end-of-day data (via Yahoo Finance, adjusted for corporate actions). The bases, stages,
> screens, breadth and backtests are this demo's own analysis. Nothing here is investment
> advice, and Stock Patterns is not affiliated with BananaPatterns, NSE or Musa Ventures.

## Quick start

```bash
# Node 20.19+ (developed on Node 25)
npm --prefix web install

# dev: API on :8787 + Vite on :5173
npm run dev

# production build + server
npm run build
npm start                 # http://localhost:8787

# refresh the NSE snapshot (optional; takes a few minutes)
npm run fetch:nse
```

Useful:

```bash
node scripts/smoke.mjs    # start API on a test port and exercise every endpoint
npm --prefix web run build
```

## Screens

| | |
| --- | --- |
| ![Home](docs/screenshots/home.jpg) | ![Screener](docs/screenshots/screens.jpg) |
| ![Stock detail](docs/screenshots/stock.jpg) | ![Backtest](docs/screenshots/backtest.jpg) |
| ![Market breadth](docs/screenshots/breadth.jpg) | ![Sector rotation](docs/screenshots/rotation.jpg) |

## Architecture

```
web/                 React 19 + TypeScript + Vite SPA
  src/styles/        design tokens + base system + area styles
  src/components/    shell, search, charts, stock cards, dialogs
  src/pages/         Home, Screens, Stock, Market*, Indices, Industry*, Backtest, …
  src/lib/           fetch hooks, formatting, chart maths, batched card data
server/              dependency-free Node HTTP API
  lib/               NSE loader + base detector, derivation, backtest, router
  data/nse/          bundled Nifty 500 / NSE end-of-day snapshot
  index.mjs          static + JSON server (gzip, SPA fallback)
scripts/fetch-nse.mjs  refreshes constituents + prices from public sources
docs/
  API.md             the API contract
  REVERSE-ENGINEERING.md   what was observed and how the rebuild differs
```

### Market engine

- **Universe:** Nifty 500 constituents from the official NiftyIndices.com CSV (499 fetched
  successfully; two tickers had no price history).
- **Prices:** 10 years of daily NSE OHLCV via Yahoo Finance's NSE feed, adjusted for splits
  and dividends, aligned to the Nifty 50 trading calendar.
- **Analysis:** a transparent swing-high base detector reconstructs pivots, depth, age,
  breakouts, failures, squats and dry-up; RS is a 12-month percentile across the universe;
  DMA 50/150/200, 52-week ranges and the four stages are derived from the same bars.
- **Indices:** 20 major NSE/BSE indices use their real levels; the remaining definitions are
  equal-weighted baskets of real constituents.
- **Breadth & groups:** daily breadth over the full universe; 20 NSE sectors and 29 industry
  groups; sector rotation from rolling RS and momentum.
- **Backtests:** a portfolio simulation (1% risk, 8% stop, 50-DMA exit, 10 positions, costs)
  over the available history from November 2016.
- **Offline:** the snapshot is bundled, so the app boots without a network. `npm run fetch:nse`
  refreshes it; a missing snapshot falls back to the seeded synthetic engine.

### Design system

Design tokens live in `web/src/styles/base.css` and switch with
`document.documentElement.dataset.theme`. Components use only variables, so dark mode is
free. Charts are hand-built SVG (`MiniChart`, `CandleChart`, `LineChart`) with crosshairs
and base/pivot overlays.

## Notes

- All endpoints are unauthenticated by design; watchlists and notes persist in
  `localStorage`.
- The paywall in the original product is intentionally removed — this build is a
  functional study, not a business.
- Prices are delayed end-of-day data, not a live feed. Corporate-action adjustment can make
  historical levels differ from the raw exchange prints. Verify everything against NSE.
- See `docs/REVERSE-ENGINEERING.md` for the observations behind the IA, data model and
  visual language.

## How the rebuild was organised (multi-agent)

Reconnaissance produced the contract and the shared design system first. The build was
then split into five parallel workstreams with non-overlapping files:

1. **Market engine** — NSE ingestion, base detection, indices, breadth, sectors,
   portfolio backtest, HTTP API and endpoint smoke tests (`server/`, `scripts/smoke.mjs`).
2. **Screener + stock detail** — the two densest product surfaces, URL-addressable
   filters, base comparison table, chart, measures, peers, risk panel.
3. **Market + index surfaces** — breadth, rotation scatter, sectors, compare, indices,
   industry directory/detail.
4. **Backtest + watchlist** — settings rail, equity/benchmark chart, annual bars, trade
   log, local watchlist and notes.
5. **Home + marketing** — hero/carousel, a notes section that appears only after a
   visitor adds one, product tour, FAQ, pricing, method, about and legal.

After integration the pages were crawled in headless Chrome at 1440 px and 390 px:
zero console errors, zero horizontal overflow, every route rendering live API data, and
the engine smoke test passing 552 checks.

