import { useMemo, useState } from "react";
import type { BacktestResult } from "../../types";
import { LineChart } from "../LineChart";
import { compact, inr0, pct } from "../../lib/api";
import { useSize, niceTicks } from "../../lib/chart";

function dayPoints(result: BacktestResult, key: "v" | "bench") {
  return result.curve.map((p) => ({ d: p.d, v: p[key] }));
}

/* ------------------------------------------------------------------ */
/* Annual bars                                                        */
/* ------------------------------------------------------------------ */

function YearBars({
  years,
  benchLabel,
}: {
  years: BacktestResult["years"];
  benchLabel: string;
}) {
  const { ref, width } = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 286;
  const padL = 40;
  const padR = 8;
  const padT = 22;
  const padB = 26;
  const w = Math.max(240, width);
  const plotW = Math.max(80, w - padL - padR);
  const plotH = height - padT - padB;

  const geom = useMemo(() => {
    let min = 0;
    let max = 0;
    for (const y of years) {
      min = Math.min(min, y.pct, y.bench);
      max = Math.max(max, y.pct, y.bench);
    }
    const span = max - min || 1;
    const lo = min - span * 0.08;
    const hi = max + span * 0.1;
    const zero = padT + (hi / (hi - lo)) * plotH;
    const scale = plotH / (hi - lo);
    const groupW = plotW / Math.max(1, years.length);
    const barW = Math.min(16, Math.max(3, groupW * 0.27));
    return { lo, hi, zero, scale, groupW, barW };
  }, [years, plotW, plotH, padT]);

  const best = years.reduce<number | null>(
    (b, y, i) => (b === null || y.pct > years[b].pct ? i : b),
    null,
  );
  const worst = years.reduce<number | null>(
    (b, y, i) => (b === null || y.pct < years[b].pct ? i : b),
    null,
  );

  return (
    <div ref={ref} className="bt-year-wrap" style={{ height }}>
      <div className="bt-year-readout" aria-live="polite">
        {hover !== null && years[hover] ? (
          <>
            <b className="num">{years[hover].year}</b>
            <span className="num up">{pct(years[hover].pct, 1)}</span>
            <span className="num muted">
              {benchLabel} {pct(years[hover].bench, 1)}
            </span>
          </>
        ) : (
          <span className="muted">Best {years[best ?? 0]?.year} · Worst {years[worst ?? 0]?.year}</span>
        )}
      </div>
      <svg
        width={w}
        height={height}
        role="img"
        aria-label={`Annual returns for the screen versus ${benchLabel}`}
        onMouseLeave={() => setHover(null)}
      >
        {niceTicks(geom.lo, geom.hi, 4).map((t) => {
          const y = padT + ((geom.hi - t) / (geom.hi - geom.lo)) * plotH;
          return (
            <g key={t}>
              <line
                x1={padL}
                x2={padL + plotW}
                y1={y}
                y2={y}
                stroke="var(--ch-grid)"
                strokeWidth="1"
                strokeDasharray="2 4"
              />
              <text x={padL - 6} y={y + 3} fontSize="9" fill="var(--faint)" textAnchor="end" className="num">
                {Math.round(t)}%
              </text>
            </g>
          );
        })}
        <line
          x1={padL}
          x2={padL + plotW}
          y1={geom.zero}
          y2={geom.zero}
          stroke="var(--ch-axis)"
          strokeWidth="1.2"
        />

        {years.map((y, i) => {
          const cx = padL + geom.groupW * (i + 0.5);
          const isBest = i === best;
          const isWorst = i === worst;
          const aH = Math.abs(y.pct) * geom.scale;
          const bH = Math.abs(y.bench) * geom.scale;
          const aw = geom.barW;
          const bw = Math.max(2, geom.barW * 0.66);
          const aY = y.pct >= 0 ? geom.zero - aH : geom.zero;
          const bY = y.bench >= 0 ? geom.zero - bH : geom.zero;
          const aFill = y.pct < 0 ? "var(--down)" : isBest ? "var(--banana)" : "var(--accent)";
          return (
            <g
              key={y.year}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              tabIndex={-1}
            >
              <title>
                {y.year}: screen {pct(y.pct, 1)}, {benchLabel} {pct(y.bench, 1)}
              </title>
              <rect
                x={padL + geom.groupW * i}
                y={padT}
                width={geom.groupW}
                height={plotH}
                fill={hover === i ? "var(--surface-2)" : "transparent"}
                opacity="0.6"
              />
              <rect
                x={cx - aw - 1.5}
                y={aY}
                width={aw}
                height={Math.max(1, aH)}
                rx="2"
                fill={aFill}
                opacity={isBest || isWorst ? 1 : 0.82}
                stroke={isWorst ? "var(--down)" : isBest ? "var(--banana-ink)" : "none"}
                strokeWidth={isBest || isWorst ? 1 : 0}
              />
              <rect
                x={cx + 1.5}
                y={bY}
                width={bw}
                height={Math.max(1, bH)}
                rx="1.5"
                fill="var(--faint)"
                opacity="0.38"
              />
              {(isBest || isWorst) && (
                <text
                  x={cx - aw / 2 - 1.5}
                  y={y.pct >= 0 ? aY - 4 : aY + aH + 10}
                  fontSize="8.5"
                  fontWeight="700"
                  fill={isBest ? "var(--banana-ink)" : "var(--down)"}
                  textAnchor="middle"
                  className="num"
                >
                  {pct(y.pct, 0)}
                </text>
              )}
              {geom.groupW >= 40 || i % 2 === 0 ? (
                <text
                  x={cx}
                  y={height - 8}
                  fontSize="9"
                  fill="var(--faint)"
                  textAnchor="middle"
                  className="num"
                >
                  {geom.groupW >= 40 ? y.year : `’${String(y.year).slice(2)}`}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Panel                                                              */
/* ------------------------------------------------------------------ */

interface Props {
  result: BacktestResult;
  benchmark: string;
  benchmarkLabel: string;
  onBenchmark: (key: string) => void;
  benchmarks: { key: string; label: string }[];
}

export function EquityPanel({ result, benchmark, benchmarkLabel, onBenchmark, benchmarks }: Props) {
  const [mode, setMode] = useState<"day" | "year">("day");
  const benchMultiple = result.curve.length
    ? result.curve[result.curve.length - 1].bench / (result.curve[0].bench || 1)
    : 0;

  return (
    <section className="card bt-equity" aria-labelledby="bt-equity-title">
      <div className="bt-equity-h">
        <div>
          <h2 className="card-title" id="bt-equity-title">
            Equity curve
          </h2>
          <p className="xsmall muted">
            {inr0(result.capital)} at work — {result.curve.length.toLocaleString("en-IN")} monthly marks
          </p>
        </div>
        <div className="bt-equity-tools">
          <div className="bt-bench-wrap">
            <label className="sr-only" htmlFor="bt-bench">
              Benchmark
            </label>
            <select
              id="bt-bench"
              className="select bt-bench"
              value={benchmark}
              onChange={(e) => onBenchmark(e.target.value)}
            >
              {benchmarks.map((b) => (
                <option key={b.key} value={b.key}>
                  vs {b.label}
                </option>
              ))}
            </select>
          </div>
          <div className="seg" role="group" aria-label="Chart granularity">
            <button
              type="button"
              className={mode === "day" ? "active" : ""}
              aria-pressed={mode === "day"}
              onClick={() => setMode("day")}
            >
              Day by day
            </button>
            <button
              type="button"
              className={mode === "year" ? "active" : ""}
              aria-pressed={mode === "year"}
              onClick={() => setMode("year")}
            >
              Year by year
            </button>
          </div>
        </div>
      </div>

      <div className="bt-legend">
        <span className="bt-legend-item">
          <i className="bt-legend-dot account" aria-hidden="true" />
          {result.label} account
          <b className="num">{result.multiple.toFixed(2)}×</b>
        </span>
        <span className="bt-legend-item">
          <i className="bt-legend-dot bench" aria-hidden="true" />
          {benchmarkLabel}
          <b className="num">{benchMultiple ? `${benchMultiple.toFixed(2)}×` : "—"}</b>
        </span>
        {result.years.length > 0 && (
          <span className="bt-legend-note">Year view highlights the best and worst calendar year.</span>
        )}
      </div>

      <div className="bt-chart-body">
        {mode === "day" ? (
          <LineChart
            series={[
              {
                points: dayPoints(result, "v"),
                label: "Account",
                color: "var(--accent)",
                width: 1.9,
                fill: true,
              },
              {
                points: dayPoints(result, "bench"),
                label: benchmarkLabel,
                color: "var(--muted)",
                dashed: true,
                width: 1.3,
              },
            ]}
            height={310}
            yFmt={(n) => `₹${compact(n)}`}
            xTicks={5}
            yTicks={5}
            tooltip={(vals) => (
              <div className="bt-tip">
                {vals.map((v, i) => (
                  <div className="bt-tip-row" key={i}>
                    <span className="bt-tip-l">
                      <i className={`bt-legend-dot ${i === 0 ? "account" : "bench"}`} aria-hidden="true" />
                      {i === 0 ? "Account" : benchmarkLabel}
                    </span>
                    <b className="num">₹{compact(v.v)}</b>
                  </div>
                ))}
              </div>
            )}
          />
        ) : (
          <YearBars years={result.years} benchLabel={benchmarkLabel} />
        )}
      </div>
    </section>
  );
}
