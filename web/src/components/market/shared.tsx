import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  CircleExclamationPoint,
  Info,
  RefreshCw,
  Star,
} from "lucide-react";
import type { ReactNode } from "react";
import { LineChart } from "../LineChart";
import { clamp } from "../../lib/api";

/* ------------------------------------------------------------------ */
/* Small charts                                                        */
/* ------------------------------------------------------------------ */

export function Sparkline({
  values,
  color = "var(--accent)",
  height = 38,
  fill = true,
  label,
}: {
  values: number[];
  color?: string;
  height?: number;
  fill?: boolean;
  label?: string;
}) {
  const points = values.length
    ? values.map((v) => ({ d: "", v }))
    : [
        { d: "", v: 0 },
        { d: "", v: 0 },
      ];
  return (
    <div className="mkt-spark" role="img" aria-label={label ?? "Trend sparkline"} style={{ height }}>
      <LineChart
        series={[{ points, color, fill, width: 1.5, label }]}
        height={height}
        xTicks={0}
        yTicks={0}
        padRight={0}
        className="mkt-spark-chart"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
  count?: number;
  title?: string;
}

export function SegTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className = "",
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div className={`seg ${className}`} role="tablist" aria-label={ariaLabel}>
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          aria-selected={value === it.value}
          disabled={it.disabled}
          title={it.title ?? (it.disabled ? "Not available in this build" : undefined)}
          className={value === it.value ? "active" : ""}
          onClick={() => onChange(it.value)}
        >
          {it.label}
          {it.count !== undefined && <span className="mkt-tab-count">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function PeriodTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="period-tabs" role="tablist" aria-label={ariaLabel}>
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          aria-selected={value === it.value}
          disabled={it.disabled}
          title={it.title ?? (it.disabled ? "Not available in this build" : undefined)}
          className={value === it.value ? "active" : ""}
          onClick={() => onChange(it.value)}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* States                                                              */
/* ------------------------------------------------------------------ */

export function ErrorState({
  title = "Could not load this data",
  message,
  onRetry,
}: {
  title?: string;
  message?: string | null;
  onRetry?: () => void;
}) {
  return (
    <div className="empty card" role="alert">
      <CircleExclamationPoint size={24} className="muted" />
      <div className="empty-title">{title}</div>
      <div className="sub">{message || "The API did not respond. Check the connection and try again."}</div>
      {onRetry && (
        <button className="btn btn-sm" onClick={onRetry} style={{ marginTop: 6 }}>
          <RefreshCw size={13} /> Retry
        </button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 8, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="card" style={{ padding: 14 }}>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="mkt-skel-row">
          {Array.from({ length: cols }).map((_, c) => (
            <div
              key={c}
              className="skel"
              style={{ height: 10, width: c === 0 ? "34%" : `${12 + ((c * 7) % 16)}%` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* URL helpers                                                         */
/* ------------------------------------------------------------------ */

/**
 * Read a query-string value once (on mount). Pages keep filter state locally
 * and mirror it into the URL with replaceState so changing a tab does not
 * trigger the router's scroll-to-top effect.
 */
export function readParam(key: string): string | null {
  try {
    return new URLSearchParams(window.location.search).get(key);
  } catch {
    return null;
  }
}

export function writeParams(patch: Record<string, string | null>): void {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete("nosplash");
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") url.searchParams.delete(k);
      else url.searchParams.set(k, v);
    }
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* Bits                                                                */
/* ------------------------------------------------------------------ */

export function MomArrow({ mom, showValue = true }: { mom: number; showValue?: boolean }) {
  const tone = mom > 0 ? "up" : mom < 0 ? "down" : "muted";
  return (
    <span className={`mkt-mom ${tone}`} title="Momentum score (change in relative strength)">
      {mom > 0 ? <ArrowUp size={12} /> : mom < 0 ? <ArrowDown size={12} /> : <span aria-hidden="true">—</span>}
      {showValue && <span className="num">{mom > 0 ? "+" : ""}{mom.toFixed(1)}</span>}
    </span>
  );
}

export function NoteStrip({ children }: { children: ReactNode }) {
  return (
    <div className="notice mkt-note">
      <Info size={14} style={{ flex: "none", marginTop: 1 }} />
      <span>{children}</span>
    </div>
  );
}

export function WatchlistCta({
  title = "Keep the leaders on one screen",
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mkt-cta card">
      <div>
        <div className="mkt-cta-title">{title}</div>
        <p className="sub" style={{ marginTop: 3 }}>
          {children ??
            "Add any stock from these screens to your watchlist. Stock Patterns keeps the list on this device — no account needed."}
        </p>
      </div>
      <Link to="/watchlist" className="btn btn-primary">
        <Star size={14} /> Open watchlist
      </Link>
    </div>
  );
}

export function RsRangeBar({ fromHigh, aboveLow }: { fromHigh: number; aboveLow: number }) {
  const span = Math.abs(fromHigh) + Math.max(0, aboveLow);
  const pos = span > 0 ? clamp((Math.max(0, aboveLow) / span) * 100, 0, 100) : 0;
  return (
    <span
      className="mkt-range"
      title={`${pos.toFixed(0)}% up the 52-week range (${aboveLow.toFixed(1)}% above the low, ${fromHigh.toFixed(1)}% from the high)`}
    >
      <span className="mkt-range-track">
        <i style={{ left: `${pos}%` }} />
      </span>
      <span className="xsmall num muted">{pos.toFixed(0)}%</span>
    </span>
  );
}

export function crore(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L Cr`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K Cr`;
  return `₹${Math.round(n)} Cr`;
}
