import { useMemo, useState } from "react";
import { useSize, fmtAxis, niceTicks, linePath, areaPath } from "../lib/chart";
import { longDate } from "../lib/api";

export interface Series {
  points: { d: string; v: number }[];
  color?: string;
  dashed?: boolean;
  fill?: boolean;
  width?: number;
  label?: string;
}

interface Props {
  series: Series[];
  height?: number;
  yFmt?: (n: number) => string;
  xTicks?: number;
  yTicks?: number;
  padRight?: number;
  minZero?: boolean;
  className?: string;
  tooltip?: (vals: { label?: string; v: number }[], d: string) => React.ReactNode;
}

export function LineChart({
  series,
  height = 190,
  yFmt = fmtAxis,
  xTicks = 4,
  yTicks = 4,
  padRight = 46,
  minZero = false,
  className = "",
  tooltip,
}: Props) {
  const { ref, width } = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const padT = 10;
  const padB = 20;
  const w = Math.max(160, width);
  const plotW = Math.max(40, w - padRight);
  const plotH = Math.max(60, height - padT - padB);
  const len = Math.max(...series.map((s) => s.points.length), 0);
  const step = len > 1 ? plotW / (len - 1) : plotW;

  const geom = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const s of series)
      for (const p of s.points) {
        if (p.v < min) min = p.v;
        if (p.v > max) max = p.v;
      }
    if (!Number.isFinite(min)) {
      min = 0;
      max = 1;
    }
    if (minZero) min = Math.min(0, min);
    const pad = (max - min) * 0.1 || 1;
    const lo = min - (minZero && min === 0 ? 0 : pad);
    const hi = max + pad;
    const x = (i: number) => (len > 1 ? (i / (len - 1)) * plotW : plotW / 2);
    const y = (v: number) => padT + ((hi - v) / (hi - lo || 1)) * plotH;
    return { lo, hi, x, y };
  }, [series, len, plotW, plotH, padT, minZero]);

  const labels = series[0]?.points.map((p) => p.d) ?? [];
  const hd = hover !== null ? labels[hover] : null;

  return (
    <div ref={ref} className={`lchart ${className}`} style={{ height }}>
      {w > 100 && (
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${w} ${height}`}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const px = e.clientX - r.left;
            const i = Math.round((px / Math.max(1, plotW)) * (len - 1));
            setHover(Math.max(0, Math.min(len - 1, i)));
          }}
        >
          {niceTicks(geom.lo, geom.hi, yTicks).map((t) => (
            <g key={t}>
              <line x1={0} x2={plotW} y1={geom.y(t)} y2={geom.y(t)} stroke="var(--ch-grid)" strokeWidth="1" strokeDasharray="2 4" />
              <text x={plotW + 5} y={geom.y(t) + 3} fontSize="9.5" fill="var(--faint)" className="num">
                {yFmt(t)}
              </text>
            </g>
          ))}
          {series.map((s, si) => {
            const pts = s.points.map((p, i) => ({ x: geom.x(i), y: geom.y(p.v) }));
            const col = s.color ?? "var(--accent)";
            return (
              <g key={si}>
                {s.fill && (
                  <path d={areaPath(pts, padT + plotH)} fill={col} opacity="0.08" />
                )}
                <path
                  d={linePath(pts)}
                  fill="none"
                  stroke={col}
                  strokeWidth={s.width ?? 1.6}
                  strokeDasharray={s.dashed ? "4 4" : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </g>
            );
          })}
          {xTicks > 0 &&
            Array.from({ length: xTicks }, (_, k) => k / Math.max(1, xTicks - 1)).map((f) => {
              const i = Math.min(len - 1, Math.floor(f * (len - 1)));
              if (!labels[i]) return null;
              return (
                <text
                  key={f}
                  x={Math.min(plotW - 20, geom.x(i))}
                  y={height - 4}
                  fontSize="9"
                  fill="var(--faint)"
                  textAnchor={f === 0 ? "start" : f === 1 ? "end" : "middle"}
                >
                  {labels[i].slice(8)}/{labels[i].slice(5, 7)}
                </text>
              );
            })}
          {hover !== null && (
            <g pointerEvents="none">
              <line x1={geom.x(hover)} x2={geom.x(hover)} y1={padT} y2={padT + plotH} stroke="var(--ch-wick)" strokeDasharray="3 3" opacity="0.55" />
              {series.map((s, si) => {
                const p = s.points[hover];
                if (!p) return null;
                return <circle key={si} cx={geom.x(hover)} cy={geom.y(p.v)} r="3" fill={s.color ?? "var(--accent)"} stroke="var(--paper)" strokeWidth="1.5" />;
              })}
            </g>
          )}
        </svg>
      )}
      {hd && (
        <div className="lchart-tip">
          <div className="xsmall muted">{longDate(hd)}</div>
          {tooltip
            ? tooltip(
                series.map((s) => ({ label: s.label, v: s.points[hover ?? 0]?.v })),
                hd,
              )
            : series.map((s, i) => (
                <div key={i} className="spread xsmall" style={{ gap: 12 }}>
                  <span className="muted">{s.label}</span>
                  <b className="num">{yFmt(s.points[hover ?? 0]?.v ?? 0)}</b>
                </div>
              ))}
        </div>
      )}
    </div>
  );
}
