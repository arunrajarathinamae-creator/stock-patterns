import { useMemo, type ReactNode } from "react";
import type { Bar, Base, StockRow } from "../../types";
import { inr, longDate } from "../../lib/api";

export interface BaseTableProps {
  bases: Base[];
  row: StockRow;
  bars: Bar[];
  selected: number | null;
  onSelect: (n: number) => void;
}

interface BaseStat {
  b: Base;
  tightening: number | null;
  dryUp: number | null;
  upDown: number | null;
  mcapAt: number | null;
}

function median(values: number[]): number | null {
  const nums = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (!nums.length) return null;
  return nums[Math.floor(nums.length / 2)];
}

function computeStats(b: Base, prev: Base | undefined, bars: Bar[], row: StockRow): BaseStat {
  const inside = bars.filter(
    (x) => x.d >= b.start && (b.end === null || x.d <= b.end),
  );

  let dryUp: number | null = null;
  if (inside.length >= 10) {
    const head = median(inside.slice(0, 5).map((x) => x.v));
    const tail = median(inside.slice(-5).map((x) => x.v));
    if (head && tail) dryUp = tail / head;
  }

  let up = 0;
  let down = 0;
  for (const x of inside) {
    if (x.c >= x.o) up += x.v;
    else down += x.v;
  }
  const upDown = down > 0 ? up / down : null;
  const tightening = prev && prev.depth > 0 ? b.depth / prev.depth : null;
  const mcapAt = row.price > 0 ? row.mcap * (b.pivot / row.price) : null;

  return { b, tightening, dryUp, upDown, mcapAt };
}

const ROWS: { key: string; label: string; render: (s: BaseStat) => ReactNode }[] = [
  {
    key: "pivot",
    label: "Pivot",
    render: (s) => <b className="num">{inr(s.b.pivot, 1)}</b>,
  },
  {
    key: "out",
    label: "Breakout",
    render: (s) =>
      s.b.status === "forming" ? (
        <span className="badge badge-muted">still forming</span>
      ) : s.b.out ? (
        <span className="num">{longDate(s.b.out)}</span>
      ) : (
        <span className="faint">{s.b.status === "failed" ? "failed" : "—"}</span>
      ),
  },
  {
    key: "age",
    label: "Base age",
    render: (s) => <span className="num">{s.b.weeks}w</span>,
  },
  {
    key: "depth",
    label: "Base max depth",
    render: (s) => <span className="num">{s.b.depth.toFixed(1)}%</span>,
  },
  {
    key: "tight",
    label: "Tightening ratio",
    render: (s) =>
      s.tightening ? (
        <span className="num" title="Depth of this base as a fraction of the previous base">
          {s.tightening.toFixed(2)}×
        </span>
      ) : (
        <span className="faint">—</span>
      ),
  },
  {
    key: "dry",
    label: "Volume dry-up",
    render: (s) =>
      s.dryUp ? (
        <span className="num" title="Median volume in the last 5 sessions of the base vs the first 5">
          {s.dryUp.toFixed(2)}×
        </span>
      ) : (
        <span className="faint">—</span>
      ),
  },
  {
    key: "updown",
    label: "Upward volume ratio",
    render: (s) =>
      s.upDown ? (
        <span className="num" title="Volume on up days divided by volume on down days inside the base">
          {s.upDown.toFixed(2)}×
        </span>
      ) : (
        <span className="faint">—</span>
      ),
  },
];

export function BaseTable({ bases, row, bars, selected, onSelect }: BaseTableProps) {
  const stats = useMemo(() => {
    const ordered = [...bases].sort((a, b) => a.n - b.n);
    const all = ordered.map((b, i) => computeStats(b, ordered[i - 1], bars, row));
    return all.slice(-6).reverse();
  }, [bases, bars, row]);

  const currentN = row.base?.n ?? null;

  if (!stats.length) {
    return <p className="sub">No completed or forming bases are available for this stock yet.</p>;
  }

  return (
    <div className="base-table-wrap">
      <p className="xsmall muted base-table-hint">
        Tap a base to mark it on the chart. The current base is shaded.
      </p>
      <div className="tbl-wrap scroll-x">
        <table className="tbl base-tbl">
          <caption className="sr-only">Base characteristics for the last six bases</caption>
          <thead>
            <tr>
              <th scope="col">Measure</th>
              {stats.map((s) => {
                const current = s.b.n === currentN;
                const picked = s.b.n === selected;
                return (
                  <th
                    key={s.b.n}
                    scope="col"
                    className={`base-col ${current ? "cur" : ""} ${picked ? "picked" : ""}`}
                  >
                    <button
                      type="button"
                      className="base-col-btn"
                      onClick={() => onSelect(s.b.n)}
                      aria-pressed={picked}
                      title={`Mark Base ${s.b.n} on the chart`}
                    >
                      <span>Base {s.b.n}</span>
                      {current ? <span className="badge badge-accent xsmall">current</span> : <span className="xsmall faint">{s.b.status}</span>}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.key}>
                <th scope="row">{r.label}</th>
                {stats.map((s) => {
                  const current = s.b.n === currentN;
                  const picked = s.b.n === selected;
                  return (
                    <td
                      key={s.b.n}
                      className={`num ${current ? "cur" : ""} ${picked ? "picked" : ""}`}
                    >
                      {r.render(s)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="xsmall faint base-table-note">
        Volume metrics are computed from daily bars inside each base. Market-cap history is not part
        of this data snapshot, so the comparison focuses on price and volume.
      </p>
    </div>
  );
}
