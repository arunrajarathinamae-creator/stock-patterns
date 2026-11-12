import { useMemo, useState } from "react";
import { useSize, fmtAxis, niceTicks, ma, aggregateBars } from "../lib/chart";
import type { Bar, Base } from "../types";
import { inr, compact, longDate, pct } from "../lib/api";

interface Props {
  bars: Bar[];
  bases?: Base[];
  pivot?: number | null;
  events?: { d: string; kind: string; label: string; detail?: string }[];
  height?: number;
  initialRange?: string;
  label?: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const MA_DEFS = [
  { key: "ma50" as const, label: "50", color: "var(--ch-dma50)", period: 50 },
  { key: "ma150" as const, label: "150", color: "var(--ch-dma150)", period: 150 },
  { key: "ma200" as const, label: "200", color: "var(--ch-dma200)", period: 200 },
];

export function CandleChart({
  bars: rawBars,
  bases = [],
  pivot = null,
  events = [],
  height = 440,
  label = "Price chart",
}: Props) {
  const { ref, width } = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [show, setShow] = useState({ ma50: true, ma200: true, ma150: false, bases: true, events: true });
  // Long ranges become weekly/monthly candles so bodies stay readable.
  const bars = useMemo(() => {
    const bucket = rawBars.length > 900 ? 10 : rawBars.length > 300 ? 5 : 1;
    return aggregateBars(rawBars, bucket);
  }, [rawBars]);
  const padL = 2;
  const padR = 58;
  const padT = 12;
  const dateH = 20;
  const volH = 56;
  const priceH = Math.max(120, height - padT - dateH - volH - 12);
  const w = Math.max(200, width);
  const plotW = Math.max(60, w - padR);
  const n = bars.length;
  const step = n > 1 ? plotW / n : plotW;

  const geom = useMemo(() => {
    if (!n) return null;
    let min = Infinity;
    let max = -Infinity;
    let vmax = 1;
    const first = bars[0]?.d ?? "";
    const visibleBases = bases.filter((b) => (b.end ?? "9999-12-31") >= first);
    for (const b of bars) {
      min = Math.min(min, b.l);
      max = Math.max(max, b.h);
      vmax = Math.max(vmax, b.v);
      for (const d of MA_DEFS) {
        const v = b[d.key];
        if (typeof v === "number" && Number.isFinite(v)) {
          min = Math.min(min, v);
          max = Math.max(max, v);
        }
      }
    }
    for (const b of visibleBases) {
      if (b.lo < min) min = b.lo;
      if (b.pivot > max) max = b.pivot;
    }
    const pad = (max - min) * 0.06 || 1;
    const lo = min - pad;
    const hi = max + pad;
    const x = (i: number) => padL + i * step + step / 2;
    const y = (p: number) => padT + ((hi - p) / (hi - lo)) * (priceH - padT);
    const vy = (v: number) => padT + priceH + 8 + volH - (v / vmax) * (volH - 4);
    return { lo, hi, x, y, vy, vmax };
  }, [bars, bases, step, priceH, volH, n]);

  const hb = hover !== null ? bars[hover] : null;

  const maPath = (key: "ma50" | "ma150" | "ma200", period: number) => {
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < n; i++) {
      const src = bars[i].srcIdx ?? i;
      const v = rawBars[src]?.[key] ?? ma(rawBars, period, src);
      if (typeof v === "number" && Number.isFinite(v)) pts.push({ x: geom!.x(i), y: geom!.y(v) });
    }
    return pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  };

  return (
    <div className="candle-wrap">
      <div className="candle-tools">
        <div className="period-tabs">
          <button className={`chip ${show.ma50 ? "active" : ""}`} onClick={() => setShow((s) => ({ ...s, ma50: !s.ma50 }))}>
            <span className="dot" style={{ background: "var(--ch-dma50)" }} /> 50 · MA
          </button>
          <button className={`chip ${show.ma150 ? "active" : ""}`} onClick={() => setShow((s) => ({ ...s, ma150: !s.ma150 }))}>
            <span className="dot" style={{ background: "var(--ch-dma150)" }} /> 150 · MA
          </button>
          <button className={`chip ${show.ma200 ? "active" : ""}`} onClick={() => setShow((s) => ({ ...s, ma200: !s.ma200 }))}>
            <span className="dot" style={{ background: "var(--ch-dma200)" }} /> 200 · MA
          </button>
          <button className={`chip ${show.bases ? "active" : ""}`} onClick={() => setShow((s) => ({ ...s, bases: !s.bases }))}>
            Bases
          </button>
          <button className={`chip ${show.events ? "active" : ""}`} onClick={() => setShow((s) => ({ ...s, events: !s.events }))}>
            Announcements
          </button>
        </div>
      </div>
      <div ref={ref} className="candle" style={{ height }}>
        {w > 100 && geom && (
          <svg
            width="100%"
            height={height}
            viewBox={`0 0 ${w} ${height}`}
            role="img"
            aria-label={`${label}, daily candles with bases and pivot`}
            style={{ touchAction: "pan-y" }}
            onPointerLeave={() => setHover(null)}
            onPointerDown={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const px = e.clientX - r.left;
              setHover(Math.max(0, Math.min(n - 1, Math.floor((px - padL) / step))));
            }}
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const px = e.clientX - r.left;
              const i = Math.max(0, Math.min(n - 1, Math.floor((px - padL) / step)));
              setHover(i);
            }}
          >
            {niceTicks(geom.lo, geom.hi, 6).map((t) => (
              <g key={t}>
                <line
                  x1={padL}
                  x2={plotW}
                  y1={geom.y(t)}
                  y2={geom.y(t)}
                  stroke="var(--ch-grid)"
                  strokeWidth="1"
                />
                <text x={plotW + 4} y={geom.y(t) + 3} fontSize="11" fill="var(--faint)" className="num">
                  {fmtAxis(t)}
                </text>
              </g>
            ))}

            {show.bases &&
              bases.map((b) => {
                const i0 = Math.max(0, bars.findIndex((x) => x.d >= b.start));
                const i1 = b.end ? bars.findIndex((x) => x.d > (b.end as string)) : n - 1;
                const end = i1 < 0 ? n - 1 : Math.max(i0, i1);
                if (i0 < 0) return null;
                const x0 = Math.max(padL, geom.x(i0) - step * 0.6);
                const x1 = Math.min(plotW, geom.x(end) + step * 0.6);
                const yTop = geom.y(b.pivot);
                const yBot = geom.y(b.lo);
                if (x1 - x0 < 2) return null;
                return (
                  <g key={`${b.n}-${b.start}`}>
                    <rect x={x0} y={yTop} width={x1 - x0} height={Math.max(1, yBot - yTop)} fill="var(--ch-base-fill)" stroke="var(--ch-base)" strokeDasharray="4 4" strokeWidth="1" />
                    {b.n > bases.length - 3 ? (
                      <text x={x0 + 4} y={Math.max(10, yTop - 4)} fontSize="10.5" fontWeight="700" fill="var(--accent)">
                        B{b.n} · {b.weeks}w
                      </text>
                    ) : null}
                  </g>
                );
              })}

            {pivot ? (
              <g>
                <line x1={padL} x2={plotW} y1={geom.y(pivot)} y2={geom.y(pivot)} stroke="var(--accent)" strokeDasharray="6 4" strokeWidth="1" opacity="0.75" />
                <rect x={padL + 2} y={padT + 1} rx="3" width="96" height="14" fill="var(--accent)" />
                <text x={padL + 5} y={padT + 11} fontSize="10" fontWeight="700" fill="#fff">
                  pivot {inr(pivot, 1)}
                </text>
              </g>
            ) : null}

            {bars.map((b, i) => {
              const cx = geom.x(i);
              const up = b.c >= b.o;
              const col = up ? "var(--ch-up)" : "var(--ch-down)";
              const bodyW = Math.max(1, Math.min(9, step * 0.62));
              return (
                <g key={b.d}>
                  <line x1={cx} x2={cx} y1={geom.y(b.h)} y2={geom.y(b.l)} stroke={col} strokeWidth={Math.max(0.8, Math.min(1.3, step * 0.16))} />
                  <rect
                    x={cx - bodyW / 2}
                    y={Math.min(geom.y(b.o), geom.y(b.c))}
                    width={bodyW}
                    height={Math.max(1.2, Math.abs(geom.y(b.o) - geom.y(b.c)))}
                    fill={up ? col : "var(--paper)"}
                    stroke={col}
                    strokeWidth={up ? 0 : 1}
                  />
                </g>
              );
            })}

            {MA_DEFS.map((d) =>
              show[d.key] ? (
                <path key={d.key} d={maPath(d.key, d.period)} fill="none" stroke={d.color} strokeWidth="1.2" opacity="0.9" />
              ) : null,
            )}

            {show.events &&
              events.map((ev) => {
                const i = bars.findIndex((b) => b.d >= ev.d);
                if (i < 0) return null;
                return (
                  <g key={`${ev.d}-${ev.label}`}>
                    <line x1={geom.x(i)} x2={geom.x(i)} y1={padT} y2={height - dateH} stroke="var(--faint)" strokeDasharray="2 4" opacity="0.35" />
                    <circle cx={geom.x(i)} cy={padT + 6} r="3" fill="var(--banana)" stroke="var(--ink)" strokeWidth="0.8" />
                  </g>
                );
              })}

            {bars.map((b, i) => {
              const up = b.c >= b.o;
              const h = ((b.v / geom.vmax) * (volH - 4)) | 0;
              return (
                <rect
                  key={`v${b.d}`}
                  x={geom.x(i) - Math.max(0.5, (step * 0.62) / 2)}
                  y={padT + priceH + 8 + (volH - 4 - h)}
                  width={Math.max(1, Math.min(9, step * 0.62))}
                  height={Math.max(0.5, h)}
                  fill={up ? "var(--ch-up)" : "var(--ch-down)"}
                  opacity="0.55"
                />
              );
            })}
            <text x={padL + 2} y={padT + priceH + 8 + 10} fontSize="10.5" fill="var(--faint)">
              VOL {compact(geom.vmax)}
            </text>

            {[0.02, 0.2, 0.4, 0.6, 0.8, 0.98].map((f) => {
              const i = Math.min(n - 1, Math.floor(f * (n - 1)));
              const d = bars[i]?.d ?? "";
              // A multi-year axis labelled only dd/mm reads like a few months.
              const text =
                rawBars.length > 300 && d
                  ? `${MONTHS[Number(d.slice(5, 7)) - 1]} ’${d.slice(2, 4)}`
                  : d
                    ? `${d.slice(8)}/${d.slice(5, 7)}`
                    : "";
              return (
                <text
                  key={f}
                  x={Math.min(plotW - 26, geom.x(i))}
                  y={height - 4}
                  fontSize="9.5"
                  fill="var(--faint)"
                  textAnchor={f < 0.1 ? "start" : f > 0.9 ? "end" : "middle"}
                >
                  {text}
                </text>
              );
            })}

            {hover !== null && hb && (
              <g pointerEvents="none">
                <line x1={geom.x(hover)} x2={geom.x(hover)} y1={padT} y2={height - dateH} stroke="var(--ch-wick)" strokeDasharray="3 3" opacity="0.6" />
                <line x1={padL} x2={plotW} y1={geom.y(hb.c)} y2={geom.y(hb.c)} stroke="var(--ch-wick)" strokeDasharray="3 3" opacity="0.35" />
                <circle cx={geom.x(hover)} cy={geom.y(hb.c)} r="3.2" fill="var(--banana)" stroke="var(--ink)" strokeWidth="1" />
              </g>
            )}
          </svg>
        )}

        {hb && (
          <div className="candle-tip">
            <div className="spread">
              <b className="num">{inr(hb.c)}</b>
              <span className={`num ${hb.c >= hb.o ? "up" : "down"}`}>
                {pct(((hb.c - hb.o) / hb.o) * 100)}
              </span>
            </div>
            <div className="xsmall muted">{longDate(hb.d)}</div>
            <div className="candle-ohlc num">
              <span>O <b>{inr(hb.o)}</b></span>
              <span>H <b>{inr(hb.h)}</b></span>
              <span>L <b>{inr(hb.l)}</b></span>
              <span>C <b>{inr(hb.c)}</b></span>
              <span>V <b>{compact(hb.v)}</b></span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
