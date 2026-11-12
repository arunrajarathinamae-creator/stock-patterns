import { useMemo, useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, ChevronRight, Search } from "lucide-react";
import { PageHead } from "../components/ui";
import { BreadthStat, BreadthStatsSkeleton } from "../components/market/BreadthStat";
import {
  ErrorState,
  NoteStrip,
  PeriodTabs,
  SegTabs,
  TableSkeleton,
  WatchlistCta,
  readParam,
  writeParams,
} from "../components/market/shared";
import type { IndustriesResponse, IndustryBreadth } from "../components/market/types";
import { LineChart } from "../components/LineChart";
import { RsMeter } from "../components/StockCard";
import { useFetch } from "../lib/hooks";
import { clamp, longDate } from "../lib/api";
import type { BreadthPoint, BreadthResponse, Meta } from "../types";
import "../styles/market.css";

const RANGES = ["1D", "1W", "1M", "3M", "6M", "YTD", "1Y", "3Y", "5Y", "MAX"] as const;
type RangeKey = (typeof RANGES)[number];
type View = "over" | "across";
type BreadthKey = Exclude<keyof BreadthPoint, "d">;
type StatKey = BreadthKey | "ath";

interface StatDef {
  key: StatKey;
  label: string;
  tip: string;
  suffix: "%" | "";
  color?: string;
  link?: string;
  linkLabel?: string;
  deltaDigits?: number;
}

const STAT_DEFS: StatDef[] = [
  {
    key: "uptrend",
    label: "In a confirmed uptrend",
    tip: "Close above the 50-day, which is above the 150-day, which is above the 200-day average.",
    suffix: "%",
    link: "/screens?screen=leaders",
    linkLabel: "See the leaders",
  },
  {
    key: "above50",
    label: "Above the 50-day average",
    tip: "Stocks closing above their 50-day moving average.",
    suffix: "%",
  },
  {
    key: "above200",
    label: "Above the 200-day average",
    tip: "Stocks closing above their 200-day moving average.",
    suffix: "%",
  },
  {
    key: "fromHigh",
    label: "Within 2% of 52-week high",
    tip: "Stocks trading within 2% of their 52-week closing high.",
    suffix: "%",
    link: "/screens?screen=high52",
    linkLabel: "Names near highs",
  },
  {
    key: "fromLow",
    label: "Within 5% of 52-week low",
    tip: "Stocks trading within 5% of their 52-week closing low.",
    suffix: "%",
    color: "var(--banana)",
  },
  {
    key: "up",
    label: "Up on the day",
    tip: "Stocks that closed higher than the previous session.",
    suffix: "%",
  },
  {
    key: "down",
    label: "Down on the day",
    tip: "Stocks that closed lower than the previous session.",
    suffix: "%",
    color: "var(--down)",
  },
  {
    key: "breakouts",
    label: "Breakouts · 5 sessions",
    tip: "Stocks that broke above a valid base pivot in the last five sessions.",
    suffix: "",
    color: "var(--accent)",
    link: "/screens?screen=fresh",
    linkLabel: "See fresh breakouts",
    deltaDigits: 0,
  },
  {
    key: "squats",
    label: "Squats",
    tip: "Low-volume shakeouts inside a base — supply is not pressing the stock lower.",
    suffix: "",
    color: "var(--banana)",
    link: "/screens?screen=squat",
    linkLabel: "See the squats",
    deltaDigits: 0,
  },
];

type IndSortKey = "label" | "n" | "medRs" | "uptrend" | "above50" | "above200" | "breakouts" | "leaders" | "pctUp";

const INDUSTRY_COLS: { key: IndSortKey; label: string; align?: "r" }[] = [
  { key: "label", label: "Industry" },
  { key: "n", label: "Stocks", align: "r" },
  { key: "medRs", label: "Median RS", align: "r" },
  { key: "uptrend", label: "Uptrend %", align: "r" },
  { key: "above50", label: "> 50DMA", align: "r" },
  { key: "above200", label: "> 200DMA", align: "r" },
  { key: "breakouts", label: "Breakouts", align: "r" },
  { key: "leaders", label: "Leaders", align: "r" },
  { key: "pctUp", label: "% up", align: "r" },
];

function validRange(v: string | null): RangeKey {
  if (v && (RANGES as readonly string[]).includes(v) && v !== "1D") return v as RangeKey;
  return "6M";
}

function readView(): View {
  const v = readParam("view");
  if (v === "across") return "across";
  if (!v && readParam("industry")) return "across";
  return "over";
}

export default function MarketBreadth() {
  const [view, setView] = useState<View>(readView);
  const [range, setRange] = useState<RangeKey>(() => validRange(readParam("range")));
  const [industryKey, setIndustryKey] = useState(() => readParam("industry") ?? "");
  const [expanded, setExpanded] = useState<string | null>(null);
  const navigate = useNavigate();
  const [indQ, setIndQ] = useState("");
  const [indSort, setIndSort] = useState<{ key: IndSortKey; dir: "asc" | "desc" }>({
    key: "medRs",
    dir: "desc",
  });

  // 1W is not in the documented range list; fetch 1M and slice to ~5 sessions.
  const apiRange = range === "1W" ? "1M" : range;
  const breadth = useFetch<BreadthResponse>(`/api/breadth?range=${encodeURIComponent(apiRange)}`);
  const industries = useFetch<IndustriesResponse>("/api/industries");
  const meta = useFetch<Meta>("/api/meta");

  const series = useMemo(() => {
    const raw = breadth.data?.series ?? [];
    if (range === "1W" && raw.length > 6) return raw.slice(-6);
    return raw;
  }, [breadth.data, range]);

  const latest = breadth.data?.latest ?? null;
  const last = series.length ? series[series.length - 1] : null;
  const first = series.length ? series[0] : null;
  const asOf = breadth.data?.asOf ?? meta.data?.asOf ?? null;
  const universe = breadth.data?.universe ?? meta.data?.health?.universe ?? 0;
  const deltaLabel = `in ${range}`;

  const roll5 = (vals: number[]): number[] =>
    vals.map((_, i) => vals.slice(Math.max(0, i - 4), i + 1).reduce((a, b) => a + b, 0));

  const rawValues = (key: StatKey): number[] =>
    series.map((p) => (key === "ath" ? p.fromHigh : (p[key] as number)));

  const valuesFor = (key: StatKey): number[] => {
    const vals = rawValues(key);
    return key === "breakouts" ? roll5(vals) : vals;
  };

  const valueFor = (key: StatKey): number => {
    if (key === "ath") return latest?.high52 ?? last?.fromHigh ?? 0;
    const vals = valuesFor(key);
    if (vals.length) return vals[vals.length - 1];
    if (latest) return latest[key] as number;
    return 0;
  };

  const deltaFor = (key: StatKey): number => {
    if (!series.length) return 0;
    const vals = valuesFor(key);
    return vals[vals.length - 1] - vals[0];
  };

  const activeStat = STAT_DEFS.find((s) => s.key === expanded) ?? null;

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  function changeView(v: View) {
    setView(v);
    writeParams({ view: v === "across" ? "across" : null });
  }

  function changeRange(r: RangeKey) {
    setRange(r);
    writeParams({ range: r === "6M" ? null : r });
  }

  function changeIndustry(key: string) {
    setIndustryKey(key);
    writeParams({ industry: key || null, view: key ? "across" : view === "across" ? "across" : null });
    if (key) setView("across");
  }

  /* ---------------- industries table ---------------- */
  const industryRows = useMemo(() => {
    const rows = (industries.data?.industries ?? []) as IndustryBreadth[];
    const q = indQ.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!industryKey || r.key === industryKey) &&
        (!q || `${r.label} ${r.group}`.toLowerCase().includes(q)),
    );
  }, [industries.data, indQ, industryKey]);

  const sortedIndustries = useMemo(() => {
    const val = (r: IndustryBreadth): string | number => {
      switch (indSort.key) {
        case "label":
          return r.label;
        case "n":
          return r.n;
        case "medRs":
          return r.medRs;
        case "uptrend":
          return r.uptrend ?? r.medRs;
        case "above50":
          return r.above50 ?? -1;
        case "above200":
          return r.above200 ?? -1;
        case "breakouts":
          return r.breakouts;
        case "leaders":
          return r.leaders;
        case "pctUp":
          return r.pctUp;
      }
    };
    return [...industryRows].sort((a, b) => {
      const av = val(a);
      const bv = val(b);
      const cmp =
        typeof av === "string" || typeof bv === "string"
          ? String(av).localeCompare(String(bv))
          : av - bv;
      return indSort.dir === "asc" ? cmp : -cmp;
    });
  }, [industryRows, indSort]);

  function toggleIndustrySort(key: IndSortKey) {
    setIndSort((old) =>
      old.key === key
        ? { key, dir: old.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "label" ? "asc" : "desc" },
    );
  }

  const heat = (v: number | undefined, max = 100) => {
    if (v === null || v === undefined) return undefined;
    const alpha = Math.round(4 + clamp(v / max, 0, 1) * 30);
    return { background: `color-mix(in srgb, var(--accent) ${alpha}%, transparent)` };
  };

  return (
    <div className="page wrap">
      <PageHead
        eyebrow="Market"
        title="Market breadth"
        lead={
          <>
            Every stock in the liquid universe, measured after each close.{" "}
            <span className="muted">· {universe ? `${universe} stocks measured` : "Loading the universe…"}</span>
          </>
        }
        right={
          asOf ? <span className="badge badge-muted">As of {longDate(asOf)}</span> : undefined
        }
      />

      <div className="mkt-toolbar">
        <SegTabs
          ariaLabel="Breadth view"
          value={view}
          onChange={changeView}
          items={[
            { value: "over", label: "Over time" },
            { value: "across", label: "Across industries" },
          ]}
        />
        {view === "over" ? (
          <>
            <span className="mkt-toolbar-divider" aria-hidden="true" />
            <PeriodTabs
              ariaLabel="Breadth range"
              value={range}
              onChange={changeRange}
              items={RANGES.map((r) => ({
                value: r,
                label: r,
                disabled: r === "1D",
                title: r === "1D" ? "Intraday breadth is not part of this build" : undefined,
              }))}
            />
          </>
        ) : null}
        <span className="grow" />
        <label className="mkt-field">
          <span>Industry</span>
          <select
            className="select"
            value={industryKey}
            onChange={(e) => changeIndustry(e.target.value)}
            aria-label="Filter industries"
            title="Choose an industry to jump to the Across industries table"
          >
            <option value="">All industries</option>
            {(industries.data?.industries ?? []).map((i) => (
              <option key={i.key} value={i.key}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        <label className="mkt-field">
          <span>Universe</span>
          <select className="select" value="liquid" aria-label="Universe" onChange={() => undefined}>
            <option value="liquid">Liquid universe</option>
          </select>
        </label>
      </div>

      {view === "over" ? (
        <>
          {breadth.loading && <BreadthStatsSkeleton n={10} />}

          {!breadth.loading && breadth.error && (
            <ErrorState
              title="Breadth data is unavailable"
              message={breadth.error}
              onRetry={breadth.reload}
            />
          )}

          {!breadth.loading && !breadth.error && breadth.data && (
            <div className="mkt-stats-grid">
              {STAT_DEFS.map((s) => (
                <BreadthStat
                  key={s.key}
                  label={s.label}
                  tip={s.tip}
                  value={valueFor(s.key)}
                  suffix={s.suffix}
                  delta={deltaFor(s.key)}
                  deltaLabel={deltaLabel}
                  deltaDigits={s.deltaDigits ?? 1}
                  series={valuesFor(s.key)}
                  color={s.color}
                  link={s.link}
                  linkLabel={s.linkLabel}
                  onExpand={() => setExpanded(s.key)}
                />
              ))}
            </div>
          )}

          <div className="mkt-after-grid">
            <NoteStrip>
              Breadth counts every stock, equally — not index weights. A confirmed uptrend needs price
              above the 50-day average, with the 50-day above the 150-day and the 200-day. A narrow
              reading means fewer stocks are carrying the tape, even if the headline index looks fine.
            </NoteStrip>
            <WatchlistCta title="Turn breadth into a working list">
              Use the leader and breakout screens, then keep the names you want to watch in one place.
              Filters stay in the URL, so any view here can be bookmarked.
            </WatchlistCta>
          </div>
        </>
      ) : (
        <>
          <div className="card mkt-table-card">
            <div className="mkt-table-head">
              <div>
                <div className="card-title">Industry breadth</div>
                <p className="xsmall muted" style={{ marginTop: 3 }}>
                  {industryRows.length} industry groups · click a row to open the full group
                </p>
              </div>
              <div className="mkt-search-inline">
                <Search size={14} />
                <input
                  value={indQ}
                  onChange={(e) => setIndQ(e.target.value)}
                  placeholder="Search industries…"
                  aria-label="Search industries"
                />
              </div>
            </div>

            {industries.loading && <TableSkeleton rows={10} cols={7} />}

            {!industries.loading && industries.error && (
              <div style={{ padding: 14 }}>
                <ErrorState
                  title="Industry data is unavailable"
                  message={industries.error}
                  onRetry={industries.reload}
                />
              </div>
            )}

            {!industries.loading && !industries.error && industries.data && (
              <>
                {sortedIndustries.length === 0 ? (
                  <div className="empty">
                    <div className="empty-title">No industries match that filter</div>
                    <div className="sub">Clear the search or choose “All industries”.</div>
                  </div>
                ) : (
                  <div className="tbl-wrap">
                    <table className="tbl">
                      <thead>
                        <tr>
                          {INDUSTRY_COLS.map((c) => {
                            const on = indSort.key === c.key;
                            return (
                              <th
                                key={c.key}
                                className={`sortable ${c.align === "r" ? "r" : ""}`}
                                aria-sort={on ? (indSort.dir === "asc" ? "ascending" : "descending") : "none"}
                                onClick={() => toggleIndustrySort(c.key)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    toggleIndustrySort(c.key);
                                  }
                                }}
                                tabIndex={0}
                                title={`Sort by ${c.label}`}
                                scope="col"
                              >
                                {c.label}
                                {on ? (indSort.dir === "asc" ? " ▲" : " ▼") : ""}
                              </th>
                            );
                          })}
                          <th className="r" scope="col">
                            <span className="sr-only">Open</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedIndustries.map((r, i) => (
                          <tr
                            key={r.key}
                            className="mkt-ind-row"
                            style={{ cursor: "pointer" }}
                            onClick={(e) => {
                              if ((e.target as HTMLElement).closest("a, button")) return;
                              navigate(`/industry/${r.key}`);
                            }}
                          >
                            <td style={heat(r.rs)}>
                              <Link to={`/industry/${r.key}`} className="mkt-ind-link">
                                <b>{r.label}</b>
                                <span className="xsmall muted">{r.group}</span>
                              </Link>
                            </td>
                            <td className="r num">{r.n}</td>
                            <td className="r">
                              <RsMeter rs={r.medRs} />
                            </td>
                            <td className="r num" style={heat(r.uptrend ?? r.medRs)}>
                              {r.uptrend != null ? (
                                `${Math.round(r.uptrend)}%`
                              ) : (
                                <span className="muted" title="Industry uptrend data is not supplied by the API; median RS is shown as an estimate.">
                                  {Math.round(r.medRs)}
                                  <span className="xsmall"> est.</span>
                                </span>
                              )}
                            </td>
                            <td className="r num" style={heat(r.above50)}>
                              {r.above50 != null ? `${Math.round(r.above50)}%` : <span className="faint">—</span>}
                            </td>
                            <td className="r num" style={heat(r.above200)}>
                              {r.above200 != null ? `${Math.round(r.above200)}%` : <span className="faint">—</span>}
                            </td>
                            <td className="r num">{r.breakouts}</td>
                            <td className="r num">{r.leaders}</td>
                            <td className={`r num ${r.pctUp >= 50 ? "up" : "down"}`}>{Math.round(r.pctUp)}%</td>
                            <td className="r">
                              <Link to={`/industry/${r.key}`} className="mkt-row-go" aria-label={`Open ${r.label}`}>
                                <ChevronRight size={13} />
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="mkt-table-foot xsmall muted">
                  Tinted cells scale with the reading. Uptrend, &gt;50DMA and &gt;200DMA light up when the
                  API supplies industry-level breadth; “est.” falls back to median RS.{" "}
                  <Link to="/market/rotation" className="link">
                    See where money is moving <ArrowUpRight size={11} />
                  </Link>
                </div>
              </>
            )}
          </div>

          <div className="mkt-after-grid">
            <NoteStrip>
              Industry breadth is shown at the group level. A rising uptrend share across several
              related groups is a healthier signal than one hot group carrying the whole market.
            </NoteStrip>
            <WatchlistCta />
          </div>
        </>
      )}

      {activeStat && breadth.data && (
        <div className="mkt-modal-scrim" aria-hidden="true" onClick={() => setExpanded(null)}>
          <div
            className="mkt-modal card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mkt-stat-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mkt-modal-head">
              <div>
                <div id="mkt-stat-modal-title" className="card-title">
                  {activeStat.label}
                </div>
                <p className="xsmall muted" style={{ marginTop: 3 }}>
                  {activeStat.tip}
                </p>
              </div>
              <button className="mkt-icon-btn" onClick={() => setExpanded(null)} aria-label="Close expanded chart">
                ✕
              </button>
            </div>
            <div className="mkt-modal-figure">
              <div className="mkt-modal-value num">
                {Math.round(valueFor(activeStat.key))}
                {activeStat.suffix}
                <span className={`mkt-stat-delta ${deltaFor(activeStat.key) >= 0 ? "up" : "down"}`}>
                  {deltaFor(activeStat.key) >= 0 ? "+" : ""}
                  {deltaFor(activeStat.key).toFixed(activeStat.deltaDigits ?? 1)} {deltaLabel}
                </span>
              </div>
              <div
                role="img"
                aria-label={`${activeStat.label} over ${range}: latest ${Math.round(valueFor(activeStat.key))}${activeStat.suffix}`}
              >
                <LineChart
                  height={320}
                  series={[
                    {
                      points: series.map((p) => ({
                        d: p.d,
                        v: activeStat.key === "ath" ? p.fromHigh : (p[activeStat.key] as number),
                      })),
                      color: activeStat.color ?? "var(--accent)",
                      fill: true,
                      width: 2,
                      label: activeStat.label,
                    },
                  ]}
                  yFmt={(n) =>
                    activeStat.suffix === "%" ? `${Math.round(n)}%` : String(Math.round(n))
                  }
                  xTicks={5}
                  yTicks={5}
                />
              </div>
            </div>
            <div className="mkt-modal-foot xsmall muted">
              {series.length} observations · {asOf ? `as of ${longDate(asOf)}` : "latest close"} ·{" "}
              {universe} stocks in the liquid universe
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
