import { useState } from "react";
import { Link } from "react-router-dom";
import { clamp, signed, slug } from "../../lib/api";

export interface RotationPoint {
  group: string;
  key?: string;
  rs: number;
  mom: number;
  n: number;
}

export type Quadrant = "leading" | "improving" | "weakening" | "lagging";

export function quadrantOf(p: RotationPoint): Quadrant {
  if (p.rs >= 50) return p.mom >= 0 ? "leading" : "weakening";
  return p.mom >= 0 ? "improving" : "lagging";
}

export const QUADRANT_META: Record<
  Quadrant,
  { label: string; color: string; blurb: string }
> = {
  leading: {
    label: "Leading",
    color: "var(--accent)",
    blurb: "Strong relative strength and momentum still building",
  },
  improving: {
    label: "Improving",
    color: "var(--banana)",
    blurb: "Weaker RS, but momentum is turning up",
  },
  weakening: {
    label: "Weakening",
    color: "var(--faint)",
    blurb: "Still strong on RS, but momentum is fading",
  },
  lagging: {
    label: "Lagging",
    color: "var(--down)",
    blurb: "Weak RS and falling momentum",
  },
};

const W = 720;
const H = 430;
const PAD_L = 50;
const PAD_R = 22;
const PAD_T = 22;
const PAD_B = 42;
const PLOT_W = W - PAD_L - PAD_R;
const PLOT_H = H - PAD_T - PAD_B;

function radius(n: number): number {
  return clamp(4 + Math.sqrt(Math.max(1, n)) * 1.15, 5, 22);
}

export function RotationScatter({ points }: { points: RotationPoint[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const maxAbs = Math.max(
    5,
    Math.ceil(Math.max(1, ...points.map((p) => Math.abs(p.mom))) * 1.1),
  );

  const x = (rs: number) => PAD_L + (clamp(rs, 0, 100) / 100) * PLOT_W;
  const y = (mom: number) => PAD_T + ((maxAbs - clamp(mom, -maxAbs, maxAbs)) / (maxAbs * 2)) * PLOT_H;

  const xTicks = [0, 25, 50, 75, 100];
  const yTicks = [-maxAbs, -maxAbs / 2, 0, maxAbs / 2, maxAbs];
  const hoverPoint = points.find((p) => p.group === hover) ?? null;

  const byQuadrant: Record<Quadrant, number> = { leading: 0, improving: 0, weakening: 0, lagging: 0 };
  for (const p of points) byQuadrant[quadrantOf(p)] += 1;
  const ariaSummary =
    points.length === 0
      ? "Rotation scatter with no groups"
      : `Rotation scatter of ${points.length} groups. ${byQuadrant.leading} leading, ${byQuadrant.improving} improving, ${byQuadrant.weakening} weakening, ${byQuadrant.lagging} lagging.`;

  // Place labels without overlapping each other or another bubble: try right,
  // left, above and below, and drop a label rather than stack it on a dot.
  const labels: { text: string; x: number; y: number; anchor: "start" | "middle" | "end" }[] = [];
  {
    const boxes: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const candidates = [...points].sort((a, b) => b.n - a.n).slice(0, 6);
    for (const p of candidates) {
      const text = p.group.length > 28 ? `${p.group.slice(0, 27)}…` : p.group;
      const w = text.length * 5.4 + 4;
      const h = 12;
      const r = radius(p.n);
      const cx = x(p.rs);
      const cy = y(p.mom);
      const options: [number, number, "start" | "middle" | "end"][] = [
        [cx + r + 5, cy + 3, "start"],
        [cx - r - 5, cy + 3, "end"],
        [cx, cy - r - 6, "middle"],
        [cx, cy + r + 13, "middle"],
      ];
      for (const [lx, ly, anchor] of options) {
        const x0 = anchor === "start" ? lx : anchor === "end" ? lx - w : lx - w / 2;
        const x1 = x0 + w;
        const y0 = ly - h + 3;
        const y1 = ly + 3;
        if (x0 < PAD_L + 2 || x1 > PAD_L + PLOT_W - 2) continue;
        if (boxes.some((b) => !(x1 < b.x0 - 3 || x0 > b.x1 + 3 || y1 < b.y0 - 3 || y0 > b.y1 + 3))) continue;
        const hitsBubble = points.some((q) => {
          if (q.group === p.group) return false;
          const qx = x(q.rs);
          const qy = y(q.mom);
          const qr = radius(q.n) + 3;
          const dx = qx < x0 ? x0 - qx : qx > x1 ? qx - x1 : 0;
          const dy = qy < y0 ? y0 - qy : qy > y1 ? qy - y1 : 0;
          return dx * dx + dy * dy < qr * qr;
        });
        if (hitsBubble && labels.length > 0) continue;
        boxes.push({ x0, x1, y0, y1 });
        labels.push({ text, x: lx, y: ly, anchor });
        break;
      }
    }
  }

  return (
    <div className="mkt-scatter">
      <div className="mkt-legend" aria-hidden="true">
        {(Object.keys(QUADRANT_META) as Quadrant[]).map((q) => (
          <span key={q} className="mkt-legend-item">
            <i style={{ background: QUADRANT_META[q].color }} /> {QUADRANT_META[q].label}
          </span>
        ))}
        <span className="mkt-legend-note">bubble size = number of stocks</span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={ariaSummary}
        className="mkt-scatter-svg"
        onMouseLeave={() => setHover(null)}
      >
        {/* quadrant fills */}
        <rect x={PAD_L} y={PAD_T} width={PLOT_W / 2} height={PLOT_H / 2} fill="var(--banana)" opacity="0.06" />
        <rect x={x(50)} y={PAD_T} width={PLOT_W / 2} height={PLOT_H / 2} fill="var(--accent)" opacity="0.07" />
        <rect x={PAD_L} y={y(0)} width={PLOT_W / 2} height={PLOT_H / 2} fill="var(--down)" opacity="0.05" />
        <rect x={x(50)} y={y(0)} width={PLOT_W / 2} height={PLOT_H / 2} fill="var(--faint)" opacity="0.06" />

        {/* grid */}
        {xTicks.map((t) => (
          <g key={`x${t}`}>
            <line
              x1={x(t)}
              x2={x(t)}
              y1={PAD_T}
              y2={PAD_T + PLOT_H}
              stroke="var(--ch-grid)"
              strokeWidth={t === 50 ? 1.2 : 1}
              strokeDasharray={t === 50 ? "4 4" : "2 4"}
            />
            <text x={x(t)} y={H - 22} textAnchor="middle" fontSize="9.5" fill="var(--faint)">
              {t}
            </text>
          </g>
        ))}
        {yTicks.map((t) => (
          <g key={`y${t}`}>
            <line
              x1={PAD_L}
              x2={PAD_L + PLOT_W}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--ch-grid)"
              strokeWidth={t === 0 ? 1.2 : 1}
              strokeDasharray={t === 0 ? "4 4" : "2 4"}
            />
            <text x={PAD_L - 7} y={y(t) + 3} textAnchor="end" fontSize="9.5" fill="var(--faint)" className="num">
              {signed(t, Number.isInteger(t) ? 0 : 1)}
            </text>
          </g>
        ))}

        {/* quadrant labels */}
        <text x={PAD_L + PLOT_W - 8} y={PAD_T + 16} textAnchor="end" fontSize="10" fontWeight="700" fill="var(--accent)" opacity="0.9">
          LEADING
        </text>
        <text x={PAD_L + 8} y={PAD_T + 16} fontSize="10" fontWeight="700" fill="var(--banana-ink)" opacity="0.9">
          IMPROVING
        </text>
        <text x={PAD_L + PLOT_W - 8} y={PAD_T + PLOT_H - 9} textAnchor="end" fontSize="10" fontWeight="700" fill="var(--faint)">
          WEAKENING
        </text>
        <text x={PAD_L + 8} y={PAD_T + PLOT_H - 9} fontSize="10" fontWeight="700" fill="var(--down)" opacity="0.9">
          LAGGING
        </text>

        {/* axis titles */}
        <text x={PAD_L + PLOT_W / 2} y={H - 4} textAnchor="middle" fontSize="9.5" fill="var(--muted)">
          Relative strength rating →
        </text>
        <text
          x={12}
          y={PAD_T + PLOT_H / 2}
          textAnchor="middle"
          fontSize="9.5"
          fill="var(--muted)"
          transform={`rotate(-90 12 ${PAD_T + PLOT_H / 2})`}
        >
          Momentum →
        </text>

        {/* bubbles */}
        {points.map((p) => {
          const q = quadrantOf(p);
          const r = radius(p.n);
          const cx = x(p.rs);
          const cy = y(p.mom);
          return (
            <g
              key={p.group}
              onMouseEnter={() => setHover(p.group)}
              onFocus={() => setHover(p.group)}
              onBlur={() => setHover(null)}
              style={{ cursor: "pointer" }}
            >
              <circle
                cx={cx}
                cy={cy}
                r={r + 5}
                fill="transparent"
                aria-hidden="true"
              />
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={QUADRANT_META[q].color}
                fillOpacity={hover && hover !== p.group ? 0.45 : 0.82}
                stroke="var(--paper)"
                strokeWidth="1.5"
              />
              <title>
                {p.group}: RS {p.rs}, momentum {signed(p.mom, 1)}, {p.n} stocks ({QUADRANT_META[q].label})
              </title>
            </g>
          );
        })}

        {/* label the biggest groups, collision-free */}
        {labels.map((l) => (
          <text
            key={`label-${l.text}`}
            x={l.x}
            y={l.y}
            textAnchor={l.anchor}
            fontSize="9.5"
            fontWeight="600"
            fill="var(--ink-2)"
            stroke="var(--paper)"
            strokeWidth="2.5"
            paintOrder="stroke"
            pointerEvents="none"
          >
            {l.text}
          </text>
        ))}
      </svg>

      {hoverPoint && (
        <div
          className="mkt-scatter-tip"
          style={{
            left: `${clamp((x(hoverPoint.rs) / W) * 100, 12, 88)}%`,
            top: `${clamp((y(hoverPoint.mom) / H) * 100, 20, 82)}%`,
          }}
          role="status"
        >
          <b>{hoverPoint.group}</b>
          <span className="xsmall muted">
            {QUADRANT_META[quadrantOf(hoverPoint)].label} · {hoverPoint.n} stocks
          </span>
          <span className="xsmall num">
            RS {hoverPoint.rs} · momentum {signed(hoverPoint.mom, 1)}
          </span>
        </div>
      )}

      <div className="mkt-scatter-list" aria-label="Rotation map — keyboard list of groups">
        {[...points]
          .sort((a, b) => b.rs - a.rs)
          .map((p) => {
            const q = quadrantOf(p);
            return (
              <Link
                key={`list-${p.group}`}
                to={`/market/sectors?sector=${encodeURIComponent(p.key ?? slug(p.group))}`}
                className="mkt-scatter-pill"
                onFocus={() => setHover(p.group)}
                onBlur={() => setHover(null)}
              >
                <i style={{ background: QUADRANT_META[q].color }} />
                {p.group}
                <b className="num">RS {p.rs}</b>
                <span className={`num ${p.mom >= 0 ? "up" : "down"}`}>{signed(p.mom, 1)}</span>
              </Link>
            );
          })}
      </div>
    </div>
  );
}
