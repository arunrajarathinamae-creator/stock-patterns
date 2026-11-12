import { useState } from "react";
import { clamp, slug } from "../../lib/api";
import { signed } from "../../lib/api";

export interface SectorBarGroup {
  key?: string;
  group: string;
  rs: number;
  mom: number;
  n: number;
  breakouts?: number;
}

const W = 760;
const TOP = 30;
const ROW = 31;
const BOTTOM = 8;
const LABEL_X = 12;
const BAR_X = 170;
const BAR_W = 375;
const RS_X = 552;
const MOM_X = 592;
const MOM_W = 145;

/** Wrap a long group name into the two lines the row height allows. */
function labelLines(s: string): string[] {
  if (s.length <= 24) return [s];
  const words = s.split(" ");
  const lines = [""];
  for (const word of words) {
    const i = lines.length - 1;
    if (!lines[i]) lines[i] = word;
    else if (`${lines[i]} ${word}`.length <= 22) lines[i] += ` ${word}`;
    else if (lines.length < 2) lines.push(word);
    else {
      lines[1] = `${lines[1].slice(0, 20)}…`;
      break;
    }
  }
  if (lines[1] && lines[1].length > 23) lines[1] = `${lines[1].slice(0, 22)}…`;
  return lines;
}

export function SectorBars({
  groups,
  selectedKey,
  onSelect,
}: {
  groups: SectorBarGroup[];
  selectedKey?: string | null;
  onSelect: (key: string) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const height = TOP + groups.length * ROW + BOTTOM;
  const maxMom = Math.max(4, Math.ceil(Math.max(1, ...groups.map((g) => Math.abs(g.mom))) * 1.1));
  const momZero = MOM_X + MOM_W / 2;
  const momScale = (mom: number) => momZero + (clamp(mom, -maxMom, maxMom) / maxMom) * (MOM_W / 2 - 8);

  const hovered = groups.find((g) => g.group === hover) ?? null;
  const hoveredIndex = hovered ? groups.indexOf(hovered) : -1;
  const ariaSummary =
    groups.length === 0
      ? "Sector relative strength bar chart with no data"
      : `Sector relative strength for ${groups.length} groups. Strongest ${groups[0]?.group} at ${groups[0]?.rs}.`;

  return (
    <div className="mkt-bars">
      <svg
        viewBox={`0 0 ${W} ${height}`}
        role="img"
        aria-label={ariaSummary}
        className="mkt-bars-svg"
        onMouseLeave={() => setHover(null)}
      >
        <text x={BAR_X} y={13} fontSize="9" fontWeight="700" fill="var(--faint)" letterSpacing="0.06em">
          RELATIVE STRENGTH
        </text>
        <text x={momZero} y={13} textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--faint)" letterSpacing="0.06em">
          MOMENTUM
        </text>
        <line x1={momZero} x2={momZero} y1={TOP - 7} y2={height - BOTTOM} stroke="var(--border)" strokeDasharray="2 4" />

        {groups.map((g, i) => {
          const y = TOP + i * ROW;
          const cy = y + ROW / 2;
          const active = selectedKey && (g.key ?? g.group) === selectedKey;
          const w = (clamp(g.rs, 0, 100) / 100) * BAR_W;
          const m = g.mom >= 0 ? "var(--up)" : "var(--down)";
          return (
            <g
              key={g.group}
              onMouseEnter={() => setHover(g.group)}
              style={{ cursor: "pointer" }}
              onClick={() => onSelect(g.key ?? slug(g.group))}
            >
              <title>
                {g.group}: RS {g.rs}, momentum {signed(g.mom, 1)}, {g.n} stocks
              </title>
              {active && (
                <rect x={4} y={y + 1} width={W - 8} height={ROW - 2} rx={6} fill="var(--accent-soft)" />
              )}
              {labelLines(g.group).map((line, li, all) => (
                <text
                  key={line}
                  x={LABEL_X}
                  y={cy + (all.length === 2 ? 0 : 3.5) + li * 11}
                  fontSize="10.5"
                  fontWeight={active ? 700 : 500}
                  fill={active ? "var(--accent-ink)" : "var(--ink-2)"}
                >
                  {line}
                </text>
              ))}
              <rect x={BAR_X} y={cy - 5} width={BAR_W} height={10} rx={5} fill="var(--surface-2)" />
              <rect
                x={BAR_X}
                y={cy - 5}
                width={Math.max(3, w)}
                height={10}
                rx={5}
                fill={active ? "var(--accent)" : "var(--accent-line)"}
              />
              <text x={RS_X} y={cy + 3.5} fontSize="9.5" fill="var(--muted)" className="num">
                {g.rs}
              </text>
              <line
                x1={MOM_X}
                x2={MOM_X + MOM_W}
                y1={cy}
                y2={cy}
                stroke="var(--border-soft)"
                strokeWidth="1"
              />
              <path
                d={`M${momScale(g.mom)},${cy - 5} L${momScale(g.mom) + 4.5},${cy + 2.5} L${momScale(g.mom) - 4.5},${cy + 2.5} Z`}
                fill={m}
                opacity={hover === g.group || active ? 1 : 0.78}
              />
              <circle cx={momScale(g.mom)} cy={cy} r="2" fill={m} opacity="0.5" />
            </g>
          );
        })}
      </svg>

      {hovered && hoveredIndex >= 0 && (
        <div
          className="mkt-bars-tip"
          style={{
            left: `${(Math.min(W - 70, Math.max(90, BAR_X + (clamp(hovered.rs, 0, 100) / 100) * BAR_W)) / W) * 100}%`,
            top: `${((TOP + hoveredIndex * ROW) / height) * 100}%`,
          }}
          role="status"
        >
          <b>{hovered.group}</b>
          <span className="xsmall muted">
            RS {hovered.rs} · momentum {signed(hovered.mom, 1)}
          </span>
          <span className="xsmall muted">
            {hovered.n} stocks{typeof hovered.breakouts === "number" ? ` · ${hovered.breakouts} breakouts` : ""}
          </span>
        </div>
      )}
    </div>
  );
}
