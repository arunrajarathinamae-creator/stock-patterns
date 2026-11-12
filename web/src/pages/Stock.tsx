import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import type { Bar, StockDetail } from "../types";
import { useFetch } from "../lib/hooks";
import { inr, longDate, qs } from "../lib/api";
import { useApp } from "../components/AppProvider";
import { CandleChart } from "../components/CandleChart";
import { StockHeader, StockToolbar } from "../components/screener/StockHeader";
import { BaseTable } from "../components/screener/BaseTable";
import { MeasuresGrid } from "../components/screener/MeasuresGrid";
import { PeersGrid } from "../components/screener/PeersGrid";
import { TradePanel } from "../components/screener/TradePanel";
import { Announcements } from "../components/screener/Announcements";
import { NotesPanel } from "../components/screener/NotesPanel";
import "../styles/stock.css";

interface OhlcResponse {
  ok: boolean;
  isin: string;
  range: string;
  bars: Bar[];
  visible?: { from: string; to: string; bars: number; offset: number };
}

const RANGES = ["1M", "3M", "6M", "1Y", "2Y", "5Y", "MAX"] as const;
type RangeKey = (typeof RANGES)[number];

const RANGE_DAYS: Record<RangeKey, number | null> = {
  "1M": 21,
  "3M": 63,
  "6M": 126,
  "1Y": 252,
  "2Y": 504,
  "5Y": 1260,
  MAX: null,
};

type TabKey = "bases" | "measures" | "peers";

const TABS: { key: TabKey; label: string }[] = [
  { key: "bases", label: "Base characteristics" },
  { key: "measures", label: "Stock measures" },
  { key: "peers", label: "Peers" },
];

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function StockSkeleton() {
  return (
    <div className="page wrap stk-page" aria-busy="true">
      <div className="skel" style={{ height: 38, width: "55%", marginBottom: 16 }} />
      <div className="stk-head">
        <div style={{ flex: "1 1 420px" }}>
          <div className="skel" style={{ height: 32, width: "62%", marginBottom: 10 }} />
          <div className="skel" style={{ height: 12, width: "38%", marginBottom: 14 }} />
          <div className="skel" style={{ height: 20, width: "46%" }} />
        </div>
        <div style={{ flex: "0 1 300px" }}>
          <div className="skel" style={{ height: 34, width: "70%", marginBottom: 10 }} />
          <div className="skel" style={{ height: 12, width: "88%" }} />
        </div>
      </div>
      <div className="skel" style={{ height: 480, marginTop: 18, borderRadius: 14 }} />
      <div className="skel" style={{ height: 180, marginTop: 18, borderRadius: 14 }} />
    </div>
  );
}

function NotFound({ isin }: { isin: string }) {
  const { setSearchOpen } = useApp();
  return (
    <div className="page wrap stk-page">
      <div className="panel stk-notfound">
        <span className="eyebrow">404 · Unknown ISIN</span>
        <h1 className="page-title" style={{ marginTop: 6 }}>
          Stock not found
        </h1>
        <p className="sub" style={{ marginTop: 6 }}>
          We couldn’t find a company with ISIN <b className="mono">{isin || "—"}</b>. The link may be
          incomplete, or the company may not be in the Nifty 500 universe.
        </p>
        <div className="row stk-notfound-actions">
          <button type="button" className="btn btn-primary" onClick={() => setSearchOpen(true)}>
            <Search size={15} /> Search stocks
          </button>
          <Link to="/screens" className="btn">
            Browse screens <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}

function StockLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="page wrap stk-page">
      <div className="panel stk-notfound">
        <span className="eyebrow">Couldn’t load this stock</span>
        <h1 className="page-title" style={{ marginTop: 6 }}>
          Something went wrong
        </h1>
        <p className="sub" style={{ marginTop: 6 }}>
          {message}
        </p>
        <div className="row stk-notfound-actions">
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            Try again
          </button>
          <Link to="/screens" className="btn">
            Back to screens <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function Stock() {
  const { isin = "" } = useParams();
  const { inWatchlist, toggleWatch, notify } = useApp();

  const detail = useFetch<StockDetail>(isin ? `/api/stock/${encodeURIComponent(isin)}` : null);
  const [range, setRange] = useState<RangeKey>("6M");
  const ohlc = useFetch<OhlcResponse>(
    isin ? `/api/ohlc/${encodeURIComponent(isin)}${qs({ range })}` : null,
  );
  const analysis = useFetch<OhlcResponse>(
    isin ? `/api/ohlc/${encodeURIComponent(isin)}${qs({ range: "MAX" })}` : null,
  );

  const [tab, setTab] = useState<TabKey>("bases");
  const [pickedBase, setPickedBase] = useState<number | null>(null);
  const [marks, setMarks] = useState({ squat: true, poke: false });
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    setRange("6M");
    setPickedBase(null);
    setTab("bases");
    setMarks({ squat: true, poke: false });
  }, [isin]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const row = detail.data?.row;
  const watched = inWatchlist(isin);

  const bars = useMemo(() => {
    const raw = ohlc.data?.bars ?? [];
    if (!raw.length) return raw;
    const offset = ohlc.data?.visible?.offset;
    if (typeof offset === "number" && offset > 0) return raw.slice(Math.min(offset, raw.length));
    const days = RANGE_DAYS[range];
    return days && raw.length > days ? raw.slice(-days) : raw;
  }, [ohlc.data, range]);
  const analysisBars = analysis.data?.bars?.length ? analysis.data.bars : bars;
  const detailEvents = detail.data?.events ?? [];

  const chartHeight = narrow ? 300 : 440;

  const picked = useMemo(
    () => (row && pickedBase !== null ? row.bases.find((b) => b.n === pickedBase) ?? null : null),
    [row, pickedBase],
  );

  const chartBases = useMemo(() => {
    const first = bars[0]?.d;
    if (!row) return [];
    if (!first) return row.bases;
    return row.bases.filter((b) => (b.end ?? "9999-12-31") >= first);
  }, [row, bars]);

  if (detail.loading && !detail.data) return <StockSkeleton />;
  if (row && row.isin.toLowerCase() !== isin.toLowerCase()) return <StockSkeleton />;
  if (!row) {
    if (detail.error && !/404/.test(detail.error)) {
      return <StockLoadError message={detail.error} onRetry={detail.reload} />;
    }
    return <NotFound isin={isin} />;
  }

  const pivot = row.pivot ?? row.base?.pivot ?? null;
  const legendBase = picked ?? row.base;
  const rangeLabel = RANGES.includes(range) ? range : "6M";

  const onShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      notify("Link copied to clipboard");
    } catch {
      notify("Couldn’t copy — copy the URL from the address bar");
    }
  };

  const onPickBase = (n: number) => {
    setPickedBase(n);
    scrollToId("stock-chart");
  };

  const onNotes = () => {
    scrollToId("stock-notes");
    window.setTimeout(() => document.getElementById("stock-note-input")?.focus(), 320);
  };

  return (
    <div className="page wrap stk-page">
      <StockToolbar
        watched={watched}
        onWatch={() => toggleWatch(isin)}
        onShare={onShare}
        onAnnouncements={() => scrollToId("stock-announcements")}
        onMovements={() => scrollToId("stock-chart")}
      />

      <StockHeader row={row} watched={watched} onWatch={() => toggleWatch(isin)} onNotes={onNotes} indices={detail.data?.memberships} />

      <section className="card stk-chart-card" id="stock-chart" aria-labelledby="chart-title">
        <div className="card-h stk-chart-head">
          <div>
            <div className="row" style={{ gap: 8 }}>
              <h2 id="chart-title" className="card-title">
                {row.sym} · chart
              </h2>
              <span className="badge badge-muted">Daily</span>
            </div>
            <span className="xsmall faint">
              {longDate(row.asOf)} · {row.sym} · NSE
            </span>
          </div>
          <div className="period-tabs" role="group" aria-label="Chart range">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                className={range === r ? "active" : ""}
                aria-pressed={range === r}
                onClick={() => setRange(r)}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="stk-chart-body" aria-busy={ohlc.loading}>
          {ohlc.loading && bars.length === 0 ? (
            <div className="skel" style={{ height: chartHeight }} />
          ) : ohlc.error ? (
            <div className="empty" style={{ height: chartHeight }}>
              <div className="empty-title">Chart unavailable</div>
              <div className="sub">{ohlc.error}</div>
              <button type="button" className="btn btn-sm btn-primary" onClick={ohlc.reload}>
                Try again
              </button>
            </div>
          ) : bars.length === 0 ? (
            <div className="empty" style={{ height: chartHeight }}>
              <div className="empty-title">No price history</div>
              <div className="sub">There are no bars for this range.</div>
            </div>
          ) : (
            <CandleChart
              bars={bars}
              bases={chartBases}
              pivot={pivot}
              events={detailEvents}
              height={chartHeight}
              initialRange={range}
              label={`${row.name} price chart`}
            />
          )}
        </div>

        <div className="stk-legend">
          <span className="xsmall muted">
            <b>{legendBase ? `Base ${legendBase.n}` : `${rangeLabel} base`}</b>
            {" · pivot "}
            <b className="num">{pivot ? inr(pivot, 1) : "—"}</b>
            {" · RS "}
            <b className="num">{row.rs}</b>
            {" · "}
            <b className="num">{legendBase ? `${legendBase.weeks}W` : "—"}</b>
            {picked ? " · selected" : ""}
          </span>
          <div className="row stk-legend-toggles" role="group" aria-label="Chart marker toggles">
            <button
              type="button"
              className={`chip ${marks.squat ? "active" : ""}`}
              aria-pressed={marks.squat}
              onClick={() => setMarks((m) => ({ ...m, squat: !m.squat }))}
            >
              squat
            </button>
            <button
              type="button"
              className={`chip ${marks.poke ? "active" : ""}`}
              aria-pressed={marks.poke}
              onClick={() => setMarks((m) => ({ ...m, poke: !m.poke }))}
            >
              failed poke
            </button>
          </div>
        </div>
        {(marks.squat || marks.poke) && (
          <p className="xsmall faint stk-legend-note">
            {marks.squat ? `${row.squats} low-volume squat${row.squats === 1 ? "" : "s"}` : null}
            {marks.squat && marks.poke ? " · " : ""}
            {marks.poke ? `${row.shakeouts} failed poke${row.shakeouts === 1 ? "" : "s"}` : null}
            {" inside the recent base history."}
          </p>
        )}
      </section>

      <section className="card stk-tabs" aria-label="Stock details">
        <div className="tabs2" role="tablist" aria-label="Stock detail tabs">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls="stock-tab-panel"
              tabIndex={tab === t.key ? 0 : -1}
              className={tab === t.key ? "active" : ""}
              onClick={() => setTab(t.key)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                e.preventDefault();
                const i = TABS.findIndex((x) => x.key === tab);
                const next = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
                setTab(next.key);
                document.getElementById(`tab-${next.key}`)?.focus();
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div
          className="card-pad stk-tab-panel"
          role="tabpanel"
          id="stock-tab-panel"
          aria-labelledby={`tab-${tab}`}
        >
          {tab === "bases" ? (
            <BaseTable
              bases={row.bases}
              row={row}
              bars={analysisBars}
              selected={pickedBase}
              onSelect={onPickBase}
            />
          ) : tab === "measures" ? (
            <MeasuresGrid row={row} measures={detail.data?.measures} bars={analysisBars} />
          ) : (
            <PeersGrid peers={detail.data?.peers ?? []} />
          )}
        </div>
      </section>

      <div className="stk-section-gap">
        <TradePanel row={row} />
      </div>

      <div className="stk-bottom">
        <Announcements events={detailEvents} row={row} />
        <NotesPanel isin={isin} />
      </div>
    </div>
  );
}
