# NSE data snapshot

`market.json.gz` is the end-of-day market snapshot used by the real-data mode.

- **Constituents:** Nifty 500, from the official
  `niftyindices.com/IndexConstituent/ind_nifty500list.csv`.
- **Prices:** 10 years of daily NSE OHLCV from Yahoo Finance's NSE feed
  (`SYMBOL.NS`), adjusted for splits and dividends using the adjusted-close ratio.
- **Indices:** real levels for Nifty 50, Nifty 100, Nifty Bank, Nifty IT, Nifty Pharma,
  Nifty Auto, Nifty FMCG, Nifty Metal, Nifty Energy, Nifty Realty, Nifty PSU Bank,
  Nifty Infrastructure, Nifty Financial Services, Nifty Consumer Durables, Nifty Media,
  Nifty Smallcap 100, Nifty Midcap 50, Nifty 200, Nifty 500 and BSE Sensex. Other index definitions are
  baskets of real constituents.
- **Calendar:** the Nifty 50 session calendar.
- **As of:** see `meta.json` (frozen at fetch time).

Refresh with:

```bash
npm run fetch:nse     # writes market.json.gz + meta.json
```

The fetcher is resumable: successful symbols are cached in `raw/` while it runs.

## Caveats

- This is delayed end-of-day data, not a live feed and not an execution feed.
- Yahoo's adjusted OHLC can differ from raw NSE prints, especially across bonus/split dates.
- Two Nifty 500 tickers (`BAGMANE`, `DUMMYHEG`) had no price history and are omitted.
- Announcements, earnings dates and share counts are not included in this snapshot; the UI
  hides or empties those panels instead of inventing them.
- Data is provided for a study. Check NSE's terms and the data provider's terms before any
  other use.
