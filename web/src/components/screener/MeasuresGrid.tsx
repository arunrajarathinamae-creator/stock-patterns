import { useMemo, type ReactNode } from "react";
import { Info } from "lucide-react";
import type { Bar, StockDetail, StockRow } from "../../types";
import { compact, pct } from "../../lib/api";

export interface MeasuresGridProps {
  row: StockRow;
  measures?: StockDetail["measures"];
  bars: Bar[];
}

function median(values: number[]): number {
  const nums = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (!nums.length) return 0;
  return nums[Math.floor(nums.length / 2)];
}

function MeasureCard({
  label,
  hint,
  value,
  sub,
  children,
}: {
  label: string;
  hint: string;
  value: ReactNode;
  sub?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="meas-card" title={hint}>
      <div className="stat-label">
        {label}
        <Info size={11} className="faint" aria-hidden="true" />
      </div>
      <div className="meas-value">{value}</div>
      {children}
      {sub ? <div className="meas-sub">{sub}</div> : null}
    </div>
  );
}

export function MeasuresGrid({ row, measures, bars }: MeasuresGridProps) {
  const range = useMemo(() => {
    const high = row.fromHigh < 0 ? row.price / (1 + row.fromHigh / 100) : row.price;
    const low = row.aboveLow > -100 ? row.price / (1 + row.aboveLow / 100) : row.price;
    const pos = high > low ? Math.min(100, Math.max(0, ((row.price - low) / (high - low)) * 100)) : 100;
    return { high, low, pos };
  }, [row.price, row.fromHigh, row.aboveLow]);

  const turnover = useMemo(() => {
    const sample = bars.slice(-21, -1).length >= 10 ? bars.slice(-21, -1) : bars.slice(-20);
    const vals = sample.map((b) => b.v * b.c);
    return median(vals);
  }, [bars]);

  const rsWidth = Math.max(4, Math.min(100, row.rs));
  const atr = measures?.atr;
  const upDownVol = measures?.upDownVol;
  const overhead = measures?.overhead;

  return (
    <div className="meas-grid">
      <MeasureCard
        label="Relative strength"
        hint="Percentile rank of 12-month relative performance, 1–99."
        value={<span className="num">{row.rs}</span>}
        sub={row.leader ? "Leader · RS 80+" : row.rs >= 70 ? "Above average" : "Below the leaders"}
      >
        <span className="meas-bar" aria-hidden="true">
          <i style={{ width: `${rsWidth}%` }} />
        </span>
      </MeasureCard>

      <MeasureCard
        label="52-week range"
        hint="Position of the last price between the 52-week low and high."
        value={<span className="num">{range.pos.toFixed(0)}%</span>}
        sub={
          <>
            <span className="num">{pct(row.fromHigh, 1)}</span> from high ·{" "}
            <span className="num">{pct(row.aboveLow, 1)}</span> above low
          </>
        }
      >
        <span className="range-bar" aria-hidden="true">
          <i style={{ left: `${range.pos}%` }} />
        </span>
        <span className="meas-range xsmall faint num">
          <span>{range.low.toFixed(1)}</span>
          <span>{range.high.toFixed(1)}</span>
        </span>
      </MeasureCard>

      <MeasureCard
        label="Distance from averages"
        hint="Percentage the close sits above or below the 50, 150 and 200-day moving averages."
        value={
          <span className="meas-dmas">
            {[
              { k: "50", v: row.vs50, price: row.dma50 },
              { k: "150", v: row.vs150, price: row.dma150 },
              { k: "200", v: row.vs200, price: row.dma200 },
            ].map((d) => (
              <span key={d.k} className="meas-dma" title={`${d.k}-day average ₹${d.price.toFixed(2)}`}>
                <span className="xsmall faint">{d.k}d</span>
                <b className={`num ${d.v >= 0 ? "up" : "down"}`}>{pct(d.v, 1)}</b>
              </span>
            ))}
          </span>
        }
        sub="Close versus daily average"
      />

      <MeasureCard
        label="ATR"
        hint="14-day average true range as a percent of price — a simple volatility gauge."
        value={<span className="num">{typeof atr === "number" ? `${atr.toFixed(1)}%` : "—"}</span>}
        sub="Average daily range"
      />

      <MeasureCard
        label="Median turnover"
        hint="Median daily traded value over the last 20 sessions."
        value={<span className="num">₹{compact(turnover)}</span>}
        sub="20-session median rupee volume"
      />

      <MeasureCard
        label="Up / down volume"
        hint="Volume on advancing days divided by volume on declining days over the recent window. Above 1 means buyers are doing more with their volume."
        value={<span className="num">{typeof upDownVol === "number" ? `${upDownVol.toFixed(2)}×` : "—"}</span>}
        sub={
          typeof upDownVol === "number"
            ? upDownVol >= 1
              ? "Accumulation lean"
              : "Distribution lean"
            : "Not enough volume history"
        }
      />

      <MeasureCard
        label="Bases in history"
        hint="Number of bases detected in the stored history, including the current base."
        value={<span className="num">{row.bases.length}</span>}
        sub={
          row.base
            ? `Current Base ${row.base.n} · ${row.base.weeks}w · ${row.base.depth.toFixed(1)}% deep`
            : "No current base"
        }
      />

      <MeasureCard
        label="Squats / shakeouts"
        hint="Low-volume shakes inside the base that recovered, and failed breakdown attempts."
        value={
          <span className="num">
            {row.squats} <span className="faint">/</span> {row.shakeouts}
          </span>
        }
        sub="Squats / failed pokes"
      />

      <MeasureCard
        label="Overhead supply"
        hint="A rough measure of price overhead from recent supply; lower is cleaner."
        value={<span className="num">{typeof overhead === "number" ? `${overhead.toFixed(1)}%` : "—"}</span>}
        sub="Estimated stock above the price"
      />
    </div>
  );
}
