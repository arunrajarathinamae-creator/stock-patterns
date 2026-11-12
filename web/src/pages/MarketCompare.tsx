import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, X } from "lucide-react";
import { PageHead } from "../components/ui";
import { ComparePicker, type PickerOption } from "../components/market/ComparePicker";
import {
  ErrorState,
  NoteStrip,
  PeriodTabs,
  RsRangeBar,
  crore,
  readParam,
  writeParams,
} from "../components/market/shared";
import type { CompareResponse, IndicesResponse, SearchResponse } from "../components/market/types";
import { LineChart } from "../components/LineChart";
import { EmptyState, RsMeter, StageBadge } from "../components/StockCard";
import { useApp } from "../components/AppProvider";
import { useDebounced, useFetch } from "../lib/hooks";
import { compact, inr, pct } from "../lib/api";
import type { StockRow, StocksResponse } from "../types";
import "../styles/market.css";

const WINDOWS = ["1M", "3M", "6M", "1Y", "2Y", "5Y"] as const;
type Win = (typeof WINDOWS)[number];

const WINDOW_DAYS: Record<Win, number> = {
  "1M": 21,
  "3M": 63,
  "6M": 126,
  "1Y": 252,
  "2Y": 504,
  "5Y": 1260,
};

const COLORS = [
  "var(--accent)",
  "var(--banana)",
  "var(--ch-dma50)",
  "var(--down)",
  "var(--ch-dma150)",
];

function validWindow(v: string | null): Win {
  return v && (WINDOWS as readonly string[]).includes(v) ? (v as Win) : "6M";
}

export default function MarketCompare() {
  const { notify } = useApp();
  const initialIsins = useMemo(
    () =>
      (readParam("isins") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((s, i, arr) => arr.indexOf(s) === i)
        .slice(0, 5),
    [],
  );
  const [selected, setSelected] = useState<string[]>(initialIsins);
  const [names, setNames] = useState<Record<string, string>>({});
  const [autoDone, setAutoDone] = useState(initialIsins.length > 0);
  const [win, setWin] = useState<Win>(() => validWindow(readParam("window")));
  const [query, setQuery] = useState("");
  const debounced = useDebounced(query, 220);

  const defaults = useFetch<StocksResponse>(
    autoDone ? null : "/api/stocks?screen=leaders&per=3&sort=rs&dir=desc",
  );
  const defaultsFallback = useFetch<StocksResponse>(
    autoDone || !defaults.error ? null : "/api/stocks?per=3&sort=rs&dir=desc",
  );
  const indices = useFetch<IndicesResponse>("/api/indices?group=all");
  const search = useFetch<SearchResponse>(
    debounced.trim() ? `/api/search?q=${encodeURIComponent(debounced.trim())}` : null,
  );

  const compare = useFetch<CompareResponse>(
    selected.length
      ? `/api/compare?isins=${encodeURIComponent(selected.join(","))}&window=${encodeURIComponent(win)}`
      : null,
  );

  /* Seed the page with three high-RS leaders when there is no ?isins=. */
  useEffect(() => {
    if (autoDone) return;
    const seed = defaults.data?.rows?.length
      ? defaults.data.rows
      : defaultsFallback.data?.rows?.length
        ? defaultsFallback.data.rows
        : [];
    if (seed.length) {
      const next = seed.slice(0, 3).map((r) => r.isin);
      setSelected(next);
      setNames((old) => {
        const map = { ...old };
        for (const r of seed) map[r.isin] = r.name;
        return map;
      });
      setAutoDone(true);
      writeParams({ isins: next.join(",") });
    } else if (
      (!defaults.loading && !defaults.error) ||
      (defaults.error && !defaultsFallback.loading && (defaultsFallback.data || defaultsFallback.error))
    ) {
      setAutoDone(true);
    }
  }, [
    autoDone,
    defaults.data,
    defaults.loading,
    defaults.error,
    defaultsFallback.data,
    defaultsFallback.loading,
    defaultsFallback.error,
  ]);

  /* Keep chips and table labels in sync with the compare response. */
  useEffect(() => {
    const rows = compare.data?.rows;
    if (!rows?.length) return;
    setNames((old) => {
      let changed = false;
      const map = { ...old };
      for (const r of rows) {
        if (map[r.isin] !== r.name) {
          map[r.isin] = r.name;
          changed = true;
        }
      }
      return changed ? map : old;
    });
  }, [compare.data]);

  const options: PickerOption[] = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    const hits: PickerOption[] = (search.data?.hits ?? []).map((h) => ({
      isin: h.isin,
      sym: h.sym,
      name: h.name,
      rs: h.rs,
      kind: "stock",
    }));
    const idx: PickerOption[] = (indices.data?.indices ?? [])
      .filter((i) => !q || `${i.name} ${i.sym}`.toLowerCase().includes(q))
      .sort((a, b) => b.rs - a.rs)
      .slice(0, q ? 8 : 6)
      .map((i) => ({ isin: i.isin, sym: i.sym, name: i.name, rs: i.rs, kind: "index" }));
    const seen = new Set<string>();
    return [...hits, ...idx].filter((o) => (seen.has(o.isin) ? false : (seen.add(o.isin), true))).slice(0, 12);
  }, [search.data, indices.data, debounced]);

  const days = compare.data?.days ?? [];
  const n = days.length ? Math.min(days.length, WINDOW_DAYS[win]) : 0;
  const shownDays = n ? days.slice(-n) : [];

  const chartSeries = useMemo(() => {
    if (!n) return [];
    return selected.map((isin, i) => {
      const raw = (compare.data?.series?.[isin] ?? []).slice(-n);
      const base = raw.find((v) => Number.isFinite(v) && v !== 0) ?? 100;
      return {
        isin,
        color: COLORS[i % COLORS.length],
        label: names[isin] ?? isin,
        points: shownDays.map((d, j) => ({
          d,
          v: raw[j] === undefined ? 100 : (raw[j] / base) * 100,
        })),
      };
    });
  }, [compare.data, selected, n, shownDays, names]);

  const rows: StockRow[] = useMemo(
    () =>
      selected
        .map((isin) => compare.data?.rows.find((r) => r.isin === isin))
        .filter((r): r is StockRow => Boolean(r)),
    [selected, compare.data],
  );

  function commit(next: string[]) {
    setSelected(next);
    setAutoDone(true);
    writeParams({ isins: next.length ? next.join(",") : null });
  }

  function add(isin: string) {
    if (selected.includes(isin)) return;
    if (selected.length >= 5) {
      notify("Compare up to five names at a time");
      return;
    }
    const opt = options.find((o) => o.isin === isin);
    if (opt) setNames((old) => ({ ...old, [isin]: opt.name }));
    commit([...selected, isin]);
  }

  function remove(isin: string) {
    commit(selected.filter((x) => x !== isin));
  }

  function changeWindow(w: Win) {
    setWin(w);
    writeParams({ window: w === "6M" ? null : w });
  }

  const isEmpty = selected.length === 0;
  const compareLoading = compare.loading && !compare.data;
  const hasChartData =
    shownDays.length > 1 &&
    selected.some((isin) => (compare.data?.series?.[isin]?.length ?? 0) > 0);

  return (
    <div className="page wrap">
      <PageHead
        eyebrow="Market"
        title="Compare"
        lead="Put up to five stocks or indices on the same axis. Every line is rebased to 100 at the start of the window, so you compare the shape of the move, not the price."
      />

      <div className="mkt-toolbar">
        <span className="mkt-toolbar-label">Window</span>
        <PeriodTabs
          ariaLabel="Compare window"
          value={win}
          onChange={changeWindow}
          items={WINDOWS.map((w) => ({ value: w, label: w }))}
        />
        <span className="grow" />
        <span className="xsmall muted">100 = the first close in the window</span>
      </div>

      <ComparePicker
        selected={selected}
        options={options}
        query={query}
        onQuery={setQuery}
        onAdd={add}
        onRemove={remove}
        loading={Boolean(debounced.trim()) && search.loading}
        colors={COLORS}
        max={5}
        labels={names}
        hint={`Up to five names, rebased to 100 at the start of the ${win} window.`}
      />

      {!autoDone && (defaults.loading || defaultsFallback.loading) ? (
        <div className="card" style={{ marginTop: 16, padding: 16 }} aria-hidden="true">
          <div className="skel" style={{ height: 330 }} />
        </div>
      ) : isEmpty ? (
        <div style={{ marginTop: 16 }}>
          <EmptyState title="Nothing selected yet">
            Search above for a stock or an index. If you are not sure where to start, try the strongest
            names in the market — the picker shows indices by default.
          </EmptyState>
          <div className="mkt-after-grid" style={{ marginTop: 14 }}>
            <NoteStrip>
              Comparison uses closing prices. Dividends are not included in this demo, and the data is
              NSE end-of-day data.
            </NoteStrip>
          </div>
        </div>
      ) : (
        <>
          <div className="card" style={{ marginTop: 16 }}>
            <div className="mkt-card-head">
              <div>
                <div className="card-title">Normalised performance</div>
                <p className="xsmall muted" style={{ marginTop: 3 }}>
                  {win} window · 100 = start of window · hover for each line’s value
                </p>
              </div>
              <span className="badge badge-muted">{selected.length} of 5</span>
            </div>

            {compareLoading && (
              <div style={{ padding: 16 }} aria-hidden="true">
                <div className="skel" style={{ height: 330 }} />
              </div>
            )}

            {!compareLoading && compare.error && (
              <div style={{ padding: 16 }}>
                <ErrorState
                  title="Comparison data is unavailable"
                  message={compare.error}
                  onRetry={compare.reload}
                />
              </div>
            )}

            {!compareLoading && !compare.error && compare.data && (
              <>
                <div className="mkt-cmp-legend">
                  {chartSeries.map((s) => {
                    const last = s.points[s.points.length - 1]?.v ?? 100;
                    return (
                      <span key={s.isin} className="mkt-cmp-key">
                        <i style={{ background: s.color }} />
                        <span className="mkt-cmp-key-name">{s.label}</span>
                        <b className="num">{last.toFixed(1)}</b>
                        <span className={`num xsmall ${last >= 100 ? "up" : "down"}`}>
                          {pct(last - 100, 1)}
                        </span>
                        <button type="button" onClick={() => remove(s.isin)} aria-label={`Remove ${s.label}`}>
                          <X size={11} />
                        </button>
                      </span>
                    );
                  })}
                </div>

                {hasChartData ? (
                  <div
                    className="mkt-cmp-chart"
                    role="img"
                    aria-label={`Normalised performance over ${win}: ${chartSeries.map((s) => s.label).join(", ")}`}
                  >
                    <LineChart
                      height={340}
                      series={chartSeries.map((s) => ({
                        points: s.points,
                        color: s.color,
                        width: 2,
                        label: s.label,
                      }))}
                      yFmt={(v) => v.toFixed(0)}
                      xTicks={5}
                      yTicks={5}
                      tooltip={(vals, d) => (
                        <div>
                          <div className="xsmall muted" style={{ marginBottom: 3 }}>
                            {d}
                          </div>
                          {vals.map((v, i) => {
                            const val = typeof v.v === "number" ? v.v : 100;
                            return (
                              <div key={i} className="spread xsmall" style={{ gap: 14 }}>
                                <span className="row" style={{ gap: 5 }}>
                                  <i
                                    style={{
                                      width: 7,
                                      height: 7,
                                      borderRadius: 2,
                                      background: chartSeries[i]?.color ?? "var(--accent)",
                                      display: "inline-block",
                                    }}
                                  />
                                  <span className="muted">{v.label}</span>
                                </span>
                                <b className="num">
                                  {val.toFixed(1)}{" "}
                                  <span className={val >= 100 ? "up" : "down"}>{pct(val - 100, 1)}</span>
                                </b>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    />
                  </div>
                ) : (
                  <div className="empty">
                    <div className="empty-title">Not enough history in this window</div>
                    <div className="sub">Try a longer window or another name.</div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="card mkt-table-card" style={{ marginTop: 14 }}>
            <div className="mkt-card-head">
              <div>
                <div className="card-title">Side by side</div>
                <p className="xsmall muted" style={{ marginTop: 3 }}>
                  Latest close · distance from the 50- and 200-day averages · position in the 52-week range
                </p>
              </div>
            </div>

            {compareLoading && (
              <div style={{ padding: 16 }} aria-hidden="true">
                <div className="skel" style={{ height: 160 }} />
              </div>
            )}

            {!compareLoading && !compare.error && compare.data && rows.length === 0 && (
              <div className="empty">
                <div className="empty-title">No matching rows</div>
                <div className="sub">The compare endpoint did not return rows for the selected ISINs.</div>
              </div>
            )}

            {rows.length > 0 && (
              <div className="tbl-wrap">
                <table className="tbl mkt-compare-tbl">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th className="r" scope="col">Price</th>
                      <th className="r" scope="col">Day</th>
                      <th scope="col">RS</th>
                      <th className="r" scope="col">vs 50DMA</th>
                      <th className="r" scope="col">vs 200DMA</th>
                      <th scope="col">52-week range</th>
                      <th scope="col">Stage</th>
                      {rows.some((r) => r.mcap > 0) ? (
                        <th className="r" scope="col">Mkt cap</th>
                      ) : null}
                      <th className="r" scope="col">
                        <span className="sr-only">Remove</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.isin}>
                        <td>
                          <Link to={`/stock/${r.isin}`} className="mkt-ind-link">
                            <b>{r.name}</b>
                            <span className="xsmall muted">
                              {r.sym} · {r.sector}
                            </span>
                          </Link>
                        </td>
                        <td className="r num">{inr(r.price)}</td>
                        <td className={`r num ${r.chg >= 0 ? "up" : "down"}`}>{pct(r.chg)}</td>
                        <td>
                          <RsMeter rs={r.rs} />
                        </td>
                        <td className={`r num ${r.vs50 >= 0 ? "up" : "down"}`}>{pct(r.vs50, 1)}</td>
                        <td className={`r num ${r.vs200 >= 0 ? "up" : "down"}`}>{pct(r.vs200, 1)}</td>
                        <td>
                          <RsRangeBar fromHigh={r.fromHigh} aboveLow={r.aboveLow} />
                        </td>
                        <td>
                          <StageBadge stage={r.stage} base={r.base?.n} />
                        </td>
                        {rows.some((x) => x.mcap > 0) ? (
                          <td className="r num">{crore(r.mcap)}</td>
                        ) : null}
                        <td className="r">
                          <button
                            type="button"
                            className="mkt-row-go"
                            aria-label={`Remove ${r.name}`}
                            onClick={() => remove(r.isin)}
                          >
                            <X size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mkt-after-grid">
            <NoteStrip>
              Values are rebased for display only — the table keeps the actual close. A 52-week range
              position of 100% means the stock is at its 52-week high; 0% means it is at the low.
              Volume: {rows.length ? compact(rows.reduce((s, r) => s + r.volume, 0)) : "—"} across the
              selected names.
            </NoteStrip>
            <div className="card card-pad mkt-cmp-foot">
              <div className="xsmall muted">
                Window {win} · {selected.length} names ·{" "}
                <Link to="/market/rotation" className="link">
                  see the rotation map <ArrowUpRight size={11} />
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
