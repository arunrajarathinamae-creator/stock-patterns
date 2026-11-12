import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpRight, Maximize2 } from "lucide-react";
import { Sparkline } from "./shared";

export interface BreadthStatProps {
  label: string;
  tip: string;
  value: number;
  suffix: "%" | "";
  delta: number;
  deltaLabel: string;
  series: number[];
  color?: string;
  link?: string;
  linkLabel?: string;
  deltaDigits?: number;
  onExpand: () => void;
}

export function BreadthStat({
  label,
  tip,
  value,
  suffix,
  delta,
  deltaLabel,
  series,
  color,
  link,
  linkLabel = "View names",
  deltaDigits = 1,
  onExpand,
}: BreadthStatProps) {
  const up = delta > 0;
  const flat = Math.abs(delta) < 0.05;
  return (
    <article className="mkt-stat card">
      <div className="mkt-stat-head">
        <span className="mkt-stat-label" title={tip}>
          {label}
        </span>
        <button
          type="button"
          className="mkt-icon-btn"
          onClick={onExpand}
          aria-label={`Expand the ${label} chart`}
          title="Expand chart"
        >
          <Maximize2 size={13} />
        </button>
      </div>

      <div className="mkt-stat-value num">
        {Math.round(value)}
        {suffix && <small>{suffix}</small>}
      </div>

      <div className={`mkt-stat-delta ${flat ? "muted" : up ? "up" : "down"}`}>
        {flat ? (
          <span aria-hidden="true">—</span>
        ) : up ? (
          <ArrowUp size={12} />
        ) : (
          <ArrowDown size={12} />
        )}
        <b className="num">
          {flat ? (0).toFixed(deltaDigits) : `${up ? "+" : ""}${delta.toFixed(deltaDigits)}`}
        </b>
        <span className="muted">{deltaLabel}</span>
      </div>

      <div className="mkt-stat-chart">
        <Sparkline
          values={series}
          height={110}
          color={color ?? (delta >= 0 ? "var(--up)" : "var(--down)")}
          label={`${label} trend, latest ${value}${suffix}`}
        />
      </div>

      {link ? (
        <Link to={link} className="mkt-stat-foot">
          {linkLabel} <ArrowUpRight size={12} />
        </Link>
      ) : (
        <span className="mkt-stat-foot muted" aria-hidden="true">
          &nbsp;
        </span>
      )}
    </article>
  );
}

export function BreadthStatsSkeleton({ n = 10 }: { n?: number }) {
  return (
    <div className="mkt-stats-grid" aria-hidden="true">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="mkt-stat card" style={{ padding: 16 }}>
          <div className="skel" style={{ height: 10, width: "52%", marginBottom: 10 }} />
          <div className="skel" style={{ height: 24, width: "28%", marginBottom: 8 }} />
          <div className="skel" style={{ height: 9, width: "42%", marginBottom: 12 }} />
          <div className="skel" style={{ height: 108 }} />
        </div>
      ))}
    </div>
  );
}
