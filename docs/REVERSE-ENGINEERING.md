# Reverse-engineering notes — bananapatterns.com → Stock Patterns

These notes record what was observed on the public site at `https://bananapatterns.com/`
(accessed 12 Nov 2026) and how the observations were turned into this independent,
data-driven build. No original source, private API data or assets were copied.

## 1. What the original is

| Layer | Observation |
| --- | --- |
| Server | Flask-style HTML shell. `/stock/<slug>` 404s for unknown names, so routes are server-rendered shells with client hydration. |
| Client | Single-page vanilla-JS app (`/static/app.js`, ~1.7 MB minified) that renders every view into `<section class="view" id="view-…">` containers. |
| Styles | One large hand-written stylesheet (`/static/style.css`, ~620 KB), CSS-variable theming (`data-theme="dark"`), no utility framework. |
| Charts | KLineChart (Apache-2.0) for the full technical chart, plus custom SVG/canvas mini charts on cards. |
| Fonts | Space Grotesk for display; system/Inter-like sans for body. |
| Icons | Inline SVG / sprite; no icon font. |
| Product shape | Stock screener + charting + market breadth + sector rotation + indices + industries + watchlists + backtests + announcements. |
| Data | End-of-day Indian equities (~5,000 stocks, 121 indices), updated after each session; NSE/BSE + Accord Fintech feed. |
| Access | Free tier + paid membership (₹425/month, ₹3,499/year at the time), demo paywall blur on some charts. |

## 2. Information architecture (observed)

```
/                     Brief — hero featured stock, testimonials, product tour, FAQ
/screens              Screener: stage tiles, "what changed", filter bar, stock cards
/stock/<name-slug>    Full chart, base characteristics, measures, peers, backtest
/market/breadth       Breadth over time + across industries (10 stat cards)
/market/rotation      Sector rotation scatter
/market/sectors       Sector strength table
/market/compare       Multi-stock/index comparison
/indices              All indices with stage filters
/industry             Industry directory
/industry/<slug>      Single industry stock grid
/backtest             Strategy settings + equity curve + trade log
/how-it-works         Method explainer
/pricing              Plans
/about, /terms, /privacy, /refund-policy
```

Observed API surface (`/api/*`, ~95 endpoints): `screens`, `screen`, `rows`, `leaders`,
`indices`, `index_members`, `industry`, `taxonomy`, `breadthx`, `sector_agg`, `ohlc`,
`chart`, `stock`, `stock_bt`, `backtest_house`, `backtest_screen`, `search`, `sparks`,
`ann`, `events`, `watchlists`, `notes`, `me`, payment and admin routes. Screens and
member-only data require a session; public market data (leaders, indices, breadth,
OHLC) is readable without one.

## 3. Data model inferred from responses

Stock rows carry: ISIN, NSE/BSE symbols, name, group/industry, last price and date,
day change, market cap, turnover, relative-strength rating (1–99), 50/150/200-day
averages, distance from them, 52-week high/low distances, uptrend/leader flags,
current base (`pivot`, `lo`, depth, age, start), base history, squats, shakeouts,
stage, liquidity band, sparkline. OHLC bars carry date, O/H/L/C, volume, RS.

Stages used throughout the UI: **Forming → Fresh breakout → Climbing → Played out**
(plus unclassified bases). Bases are labelled B1…B13 with pivot, depth and age.
Screens are named strategies (VCP, pocket pivot, squat, powering up, 52-week high,
pullback, etc.) with published counts.

## 4. Design system extracted

- Palette (light): paper `#fff`, page `#f7f7f3`-ish, ink `#1a1a17`, muted `#6b7480`,
  border `#e3e7ec`, accent green `#1a8a4a`, banana `#FFC926`, up/down `#1a8a4a/#d2392f`.
- Dark: page `#0e1116`, surface `#161a20`, border `#272d36`, accent `#3ecf7d`.
- Cards: 1px border, 14px radius, near-flat shadow, dense 10–13px data type.
- Language: 10px uppercase eyebrows, display headings with tight tracking, chip rows,
  pill stage badges, tabular numerals, 4-stage colour coding, dashed pivot lines and
  translucent base boxes on every chart.
- Interaction: sticky nav + stock toolbar, URL-addressable screens, hover crosshair
  on charts, filter chips, card/list toggle, sortable tables, dark-mode toggle.

## 5. What this build does differently

- **Independent brand and copy** (Stock Patterns) with original marketing, FAQ and legal
  text. No logos, images, fonts files or code copied from the original.
- **Real NSE data, independent analysis**: the Nifty 500 universe and daily NSE bars
  (via Yahoo Finance, adjusted) are fed into an original base detector, RS model, breadth,
  sector and backtest pipeline. No code, copy, logos or proprietary data from the original
  site are used. Announcements/share counts are omitted rather than invented.
- **Modern stack**: React 19 + TypeScript + Vite, a small Node HTTP API, hand-built SVG
  charts — instead of a single 1.7 MB vanilla bundle.
- **Open demo**: no auth gate, no payments, no external trackers. Watchlist and notes
  live in `localStorage`.
- **Reproducible**: the snapshot is bundled and frozen; `npm run fetch:nse` refreshes it,
  and `npm run smoke` checks every endpoint.

## 6. Fidelity choices

- Same IA, page rhythm, terminology and data density so the rebuild can be compared
  side by side with the original.
- Stage counts, base anatomy and chart styling follow the observed product, applied to the
  current Nifty 500 universe.
- The backtest uses a simplified but honest portfolio simulation (risk sizing, stop,
  DMA exit, costs, cash constraint) and labels every result hypothetical.
