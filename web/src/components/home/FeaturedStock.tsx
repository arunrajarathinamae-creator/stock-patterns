import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, LineChart as LineChartIcon } from "lucide-react";
import type { StockRow } from "../../types";
import { useCardData } from "../../lib/cardData";
import { MiniChart } from "../MiniChart";
import { compact, inr, longDate, pct } from "../../lib/api";

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}

interface Props {
  rows: StockRow[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function FeaturedStock({ rows, loading, error, onRetry }: Props) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const list = rows.slice(0, 3);
  const rowsKey = list.map((r) => r.isin).join(",");

  useEffect(() => {
    setIndex(0);
  }, [rowsKey]);

  useEffect(() => {
    if (paused || reduced || list.length < 2) return;
    const t = window.setInterval(() => {
      setIndex((i) => (i + 1) % list.length);
    }, 7000);
    return () => window.clearInterval(t);
  }, [paused, reduced, list.length]);

  if (loading) {
    return (
      <div className="mk-feat card mk-feat-skel" aria-hidden="true">
        <div className="skel" style={{ height: 18, width: 132 }} />
        <div className="skel" style={{ height: 30, width: "70%", marginTop: 22 }} />
        <div className="skel" style={{ height: 12, width: "42%", marginTop: 10 }} />
        <div className="skel" style={{ height: 12, width: "88%", marginTop: 20 }} />
        <div className="skel" style={{ height: 196, marginTop: 16 }} />
        <div className="skel" style={{ height: 11, width: "64%", marginTop: 14 }} />
      </div>
    );
  }

  if (!list.length) {
    return (
      <article className="mk-feat card mk-feat-fallback">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="badge badge-warn">Demo feed unavailable</span>
          <span className="xsmall faint">{error ? "API not responding" : "No rows yet"}</span>
        </div>
        <p className="mk-feat-fallback-title">The NSE end-of-day market snapshot is still loading.</p>
        <p className="sub">
          Featured breakouts appear here as soon as the demo API answers. The screens, glossary and
          explainers are already browsable, and the layout stays exactly the same.
        </p>
        <div className="mk-fallback-chart" aria-hidden="true">
          <svg viewBox="0 0 360 150" role="presentation">
            <line x1="0" y1="126" x2="360" y2="126" stroke="var(--border)" strokeDasharray="3 5" />
            <line x1="0" y1="88" x2="360" y2="88" stroke="var(--border)" strokeDasharray="3 5" />
            <line x1="0" y1="50" x2="360" y2="50" stroke="var(--border)" strokeDasharray="3 5" />
            <rect x="24" y="80" width="196" height="38" rx="4" fill="var(--accent-soft)" stroke="var(--accent-line)" strokeDasharray="4 4" />
            <path
              d="M24 112 L52 96 L78 106 L104 92 L128 101 L154 88 L178 97 L202 86 L222 92 L246 74 L268 60 L292 64 L316 38 L338 26"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="338" cy="26" r="4" fill="var(--banana)" stroke="var(--ink)" strokeWidth="1.5" />
          </svg>
        </div>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          <button className="btn btn-sm" onClick={onRetry}>
            Try the feed again
          </button>
          <Link className="btn btn-sm btn-ghost" to="/screens">
            Browse screens <ArrowUpRight size={12} />
          </Link>
        </div>
      </article>
    );
  }

  const row = list[Math.min(index, list.length - 1)];

  return (
    <div
      className="mk-feat-wrap"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <FeaturedCard row={row} />
      {list.length > 1 && (
        <div
          className="mk-dots"
          role="group"
          aria-label="Featured stocks"
          style={{ justifyContent: "center" }}
        >
          {list.map((r, i) => (
            <button
              key={r.isin}
              className={`mk-dot ${i === index ? "on" : ""}`}
              onClick={() => setIndex(i)}
              aria-label={`Show ${r.name}`}
              aria-pressed={i === index}
            >
              <span />
            </button>
          ))}
          <span className="mk-dots-count mono">
            {index + 1}/{list.length}
          </span>
        </div>
      )}
    </div>
  );
}

function FeaturedCard({ row }: { row: StockRow }) {
  const card = useCardData(row.isin);
  const base = row.base ?? row.bases[row.bases.length - 1] ?? null;
  const fresh = row.stage === "fresh";
  const gain = base ? ((row.price - base.pivot) / base.pivot) * 100 : row.chg;
  const toPivot = base ? ((base.pivot - row.price) / row.price) * 100 : 0;

  return (
    <article className="mk-feat card" aria-label={`Featured stock: ${row.name}`}>
      <div className="mk-feat-top">
        <span className="badge badge-accent">
          <span className="dot" /> {fresh ? "Fresh breakout" : "Base forming"}
        </span>
        <Link to={`/stock/${row.isin}`} className="xsmall muted mk-feat-open">
          Open chart <ArrowUpRight size={11} />
        </Link>
      </div>

      <div className="mk-feat-head">
        <div className="mk-feat-ident">
          <Link to={`/stock/${row.isin}`} className="mk-feat-name">
            {row.name}
          </Link>
          <div className="mk-feat-sub">
            <span className="mono">{row.sym}</span>
            <span className="mk-dot-sep" />
            <span>{row.industry}</span>
            <span className="mk-dot-sep" />
            <span className="num">RS {row.rs}</span>
          </div>
        </div>
        <div className="mk-feat-price">
          <b className="num">{inr(row.price)}</b>
          <span className={`num xsmall ${row.chg >= 0 ? "up" : "down"}`}>{pct(row.chg)}</span>
        </div>
      </div>

      <div className="mk-feat-event">
        {fresh ? (
          <>
            <span className="mk-feat-event-k">Broke out</span>
            <b>{longDate(base?.out ?? row.asOf)}</b>
            <span className="badge badge-up num">
              +{Math.max(0, gain).toFixed(1)}% from pivot
            </span>
          </>
        ) : (
          <>
            <span className="mk-feat-event-k">Forming</span>
            <b>{base ? `${base.weeks}-week base` : "a new base"}</b>
            <span className="badge badge-muted num">
              {toPivot >= 0 ? `${toPivot.toFixed(1)}% to pivot` : "through pivot"}
            </span>
          </>
        )}
      </div>

      <div className="mk-feat-ohlc mono xsmall">
        <span><i>O</i> {inr(row.o)}</span>
        <span><i>H</i> {inr(row.h)}</span>
        <span><i>L</i> {inr(row.l)}</span>
        <span><i>C</i> <b>{inr(row.price)}</b></span>
      </div>

      <div className="mk-feat-chart">
        {card === null ? (
          <div className="skel" style={{ height: 196 }} />
        ) : card.bars.length ? (
          <MiniChart bars={card.bars} bases={card.bases} pivot={card.pivot} height={196} />
        ) : (
          <Sparkline values={row.spark} height={196} />
        )}
      </div>

      <div className="mk-feat-foot">
        <span>
          <b className="num">{base?.weeks ?? "—"}</b>-week base
        </span>
        <span className="mk-dot-sep" />
        <span>
          pivot <b className="num">{inr(base?.pivot, 1)}</b>
        </span>
        <span className="mk-dot-sep" />
        <span>
          RS <b className="num">{row.rs}</b>
        </span>
        <span className="grow" />
        <span className="mk-feat-vol xsmall">
          Vol <b className="num">{compact(row.volume)}</b>
        </span>
      </div>

      <div className="mk-feat-linkrow">
        <Link to={`/stock/${row.isin}`} className="btn btn-sm">
          <LineChartIcon size={13} /> Read the chart
        </Link>
        <span className="xsmall faint">NSE end-of-day data · not live</span>
      </div>
    </article>
  );
}

function Sparkline({ values, height }: { values: number[]; height: number }) {
  if (!values || values.length < 2) {
    return (
      <div className="mk-spark-empty" style={{ height }}>
        <span>Chart data is unavailable for this card.</span>
        <span className="xsmall faint">The stock page may still load its full chart.</span>
      </div>
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const n = values.length;
  const pts = values.map((v, i) => {
    const x = (i / (n - 1)) * 360;
    const y = 112 - ((v - min) / span) * 100;
    return [x, y] as const;
  });
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L360,120 L0,120 Z`;
  const last = pts[pts.length - 1];
  return (
    <div className="mk-spark" style={{ height }}>
      <svg viewBox="0 0 360 120" preserveAspectRatio="none" role="img" aria-label="Close-price sparkline">
        <line x1="0" x2="360" y1="36" y2="36" stroke="var(--ch-grid)" strokeDasharray="2 4" />
        <line x1="0" x2="360" y1="76" y2="76" stroke="var(--ch-grid)" strokeDasharray="2 4" />
        <path d={area} fill="var(--accent-soft)" opacity="0.8" />
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        <circle cx={last[0]} cy={last[1]} r="2.4" fill="var(--banana)" stroke="var(--ink)" strokeWidth="1" />
      </svg>
      <span className="mk-spark-tag">close only · candle cache unavailable</span>
    </div>
  );
}
