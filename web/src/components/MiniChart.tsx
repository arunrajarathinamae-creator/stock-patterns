import { useMemo, useState } from "react";
import { useSize, fmtAxis, niceTicks } from "../lib/chart";
import type { Bar, Base } from "../types";
import { inr, longDate } from "../lib/api";

interface Props {
  bars: Bar[];
  bases?: Base[];
  pivot?: number | null;
  height?: number;
  showVolume?: boolean;
  showDates?: boolean;
  line?: boolean;
  className?: string;
  label?: string;
}

export function MiniChart({
  bars,
  bases = [],
  pivot = null,
  height = 158,
  showVolume = true,
  showDates = true,
  line = false,
  className = "",
  label = "Price chart",
}: Props) {
  const { ref, width } = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const padR = 46;
  const padT = 8;
  const dateH = showDates ? 15 : 2;
  const volH = showVolume ? 28 : 0;
  const priceH = Math.max(50, height - padT - dateH - volH - 4);
  const w = Math.max(120, width);
  const plotW = Math.max(40, w - padR);
  const n = bars.length;
  const step = n > 1 ? plotW / n : plotW;

  // Only bases that overlap the visible window belong in the price domain;
  // old bases from years ago would otherwise squash the candles.
  const visibleBases = useMemo(() => {
    if (!bars.length) return [];
    const first = bars[0].d;
    return bases
      .filter((b) => (b.end ?? "9999-12-31") >= first)
      .slice(-3);
  }, [bases, bars]);

  const geom = useMemo(() => {
    if (!n) return null;
    let min = Infinity;
    let max = -Infinity;
    let vmax = 1;
    for (const b of bars) {
      if (b.l < min) min = b.l;
      if (b.h > max) max = b.h;
      if (b.v > vmax) vmax = b.v;
    }
    for (const b of visibleBases) {
      if (b.lo < min) min = b.lo;
      if (b.pivot > max) max = b.pivot;
    }
    if (pivot) max = Math.max(max, pivot);
    const pad = (max - min) * 0.08 || 1;
    const lo = min - pad;
    const hi = max + pad;
    const x = (i: number) => i * step + step / 2;
    const y = (p: number) => padT + ((hi - p) / (hi - lo)) * (priceH - padT);
    const vy = (v: number) => padT + priceH + 4 + volH - (v / vmax) * (volH - 2);
    return { lo, hi, x, y, vy, vmax };
  }, [bars, visibleBases, pivot, step, priceH, volH, n]);

  const hb = hover !== null ? bars[hover] : null;

  return (
    <div ref={ref} className={`mini ${className}`} style={{ height }}>
      {w > 40 && geom && (
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${w} ${height}`}
          role="img"
          aria-label={`${label}, ${n} sessions with bases and pivot`}
          style={{ touchAction: "pan-y" }}
          onPointerLeave={() => setHover(null)}
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const px = e.clientX - r.left;
            setHover(Math.max(0, Math.min(n - 1, Math.floor(px / step))));
          }}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const px = e.clientX - r.left;
            const i = Math.max(0, Math.min(n - 1, Math.floor(px / step)));
            setHover(i);
          }}
        >
          {/* grid */}
          {niceTicks(geom.lo, geom.hi, 3).map((t) => (
            <line
              key={t}
              x1={0}
              x2={plotW}
              y1={geom.y(t)}
              y2={geom.y(t)}
              stroke="var(--ch-grid)"
              strokeWidth="1"
              strokeDasharray="2 4"
            />
          ))}

          {/* base boxes */}
          {visibleBases.map((b) => {
            const i0 = Math.max(0, bars.findIndex((x) => x.d >= b.start));
            const i1 = b.end ? bars.findIndex((x) => x.d > (b.end as string)) : n - 1;
            const end = i1 < 0 ? n - 1 : Math.max(i0, i1);
            const x0 = Math.max(0, geom.x(i0) - step * 0.55);
            const x1 = Math.min(plotW, geom.x(end) + step * 0.55);
            const yTop = geom.y(b.pivot);
            const yBot = geom.y(b.lo);
            if (x1 - x0 < 2 || !Number.isFinite(yTop) || !Number.isFinite(yBot)) return null;
            return (
              <g key={`${b.n}-${b.start}`}>
                <rect
                  x={x0}
                  y={yTop}
                  width={x1 - x0}
                  height={Math.max(1, yBot - yTop)}
                  fill="var(--ch-base-fill)"
                  stroke="var(--ch-base)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.85"
                />
                {x1 - x0 > 34 && (
                  <text
                    x={x0 + 3}
                    y={Math.max(9, yTop - 3)}
                    fontSize="10"
                    fontWeight="700"
                    fill="var(--accent)"
                  >
                    B{b.n} · {b.weeks}w
                  </text>
                )}
              </g>
            );
          })}

          {/* pivot line */}
          {pivot ? (
            <g>
              <line
                x1={0}
                x2={plotW}
                y1={geom.y(pivot)}
                y2={geom.y(pivot)}
                stroke="var(--accent)"
                strokeWidth="1"
                strokeDasharray="5 4"
                opacity="0.7"
              />
            </g>
          ) : null}

          {/* candles */}
          {bars.map((b, i) => {
            const cx = geom.x(i);
            const up = b.c >= b.o;
            const col = up ? "var(--ch-up)" : "var(--ch-down)";
            const bodyW = Math.max(1, Math.min(6, step * 0.62));
            if (line) {
              return null;
            }
            return (
              <g key={b.d}>
                <line
                  x1={cx}
                  x2={cx}
                  y1={geom.y(b.h)}
                  y2={geom.y(b.l)}
                  stroke={col}
                  strokeWidth={Math.max(0.8, Math.min(1.4, step * 0.18))}
                  opacity="0.9"
                />
                <rect
                  x={cx - bodyW / 2}
                  y={Math.min(geom.y(b.o), geom.y(b.c))}
                  width={bodyW}
                  height={Math.max(1, Math.abs(geom.y(b.o) - geom.y(b.c)))}
                  fill={up ? col : "var(--paper)"}
                  stroke={col}
                  strokeWidth={up ? 0 : 1}
                />
              </g>
            );
          })}
          {line && (
            <path
              d={bars.map((b, i) => `${i ? "L" : "M"}${geom.x(i)},${geom.y(b.c)}`).join(" ")}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="1.5"
            />
          )}

          {/* volume */}
          {showVolume &&
            bars.map((b, i) => {
              const up = b.c >= b.o;
              const h = ((b.v / geom.vmax) * (volH - 2)) | 0;
              return (
                <rect
                  key={`v${b.d}`}
                  x={geom.x(i) - Math.max(0.5, (step * 0.62) / 2)}
                  y={padT + priceH + 4 + (volH - h)}
                  width={Math.max(1, Math.min(6, step * 0.62))}
                  height={h}
                  fill={up ? "var(--ch-up)" : "var(--ch-down)"}
                  opacity="0.55"
                />
              );
            })}


          {/* axis labels */}
          {niceTicks(geom.lo, geom.hi, 3).map((t) => (
            <text
              key={`a${t}`}
              x={plotW + 4}
              y={geom.y(t) + 3}
              fontSize="10.5"
              fill="var(--faint)"
              className="num"
            >
              {fmtAxis(t)}
            </text>
          ))}

          {showDates && n > 4 && [0.08, 0.5, 0.94].map((f) => {
            const i = Math.min(n - 1, Math.floor(f * (n - 1)));
            return (
              <text
                key={f}
                x={Math.min(plotW - 20, geom.x(i))}
                y={height - 2}
                fontSize="10"
                fill="var(--faint)"
                textAnchor={f === 0.08 ? "start" : f === 0.94 ? "end" : "middle"}
              >
                {bars[i].d.slice(8)}/{bars[i].d.slice(5, 7)}
              </text>
            );
          })}

          {/* last close marker */}
          {n > 0 && (
            <circle
              cx={geom.x(n - 1)}
              cy={geom.y(bars[n - 1].c)}
              r="2.2"
              fill="var(--accent)"
            />
          )}

          {/* crosshair */}
          {hover !== null && hb && (
            <g pointerEvents="none">
              <line
                x1={geom.x(hover)}
                x2={geom.x(hover)}
                y1={padT}
                y2={height - dateH}
                stroke="var(--ch-wick)"
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.7"
              />
              <circle cx={geom.x(hover)} cy={geom.y(hb.c)} r="3" fill="var(--banana)" stroke="var(--ink)" strokeWidth="1" />
            </g>
          )}
        </svg>
      )}
      {hover !== null && hb && (
        <div
          className="mini-tip"
          style={{
            left: Math.min(Math.max(0, (hover / Math.max(1, n - 1)) * (plotW - 60)), Math.max(0, w - 150)),
            top: 2,
          }}
        >
          <b className="num">{inr(hb.c)}</b>
          <span>{longDate(hb.d)}</span>
        </div>
      )}
    </div>
  );
}
