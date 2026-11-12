import { useRef, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BarChart3,
  Bookmark,
  Compass,
  Filter,
  Grid2x2,
  Layers,
  LineChart,
  Repeat,
  Search,
  Sparkles,
  Table2,
  TrendingUp,
} from "lucide-react";
import type { StockRow } from "../../types";
import { useCardData } from "../../lib/cardData";
import { MiniChart } from "../MiniChart";
import { compact, inr, pct } from "../../lib/api";

interface Feature {
  key: string;
  n: string;
  title: string;
  desc: string;
  icon: ComponentType<{ size?: number }>;
  chip: { label: string; to: string };
}

const FEATURES: Feature[] = [
  {
    key: "screens",
    n: "01",
    title: "Screens and the four stages",
    desc: "Every listed company sits in exactly one stage: Forming, Fresh breakout, Climbing or Played out. Browse a stage as a screen, or combine stages with your own filters.",
    icon: Grid2x2,
    chip: { label: "Open screens", to: "/screens" },
  },
  {
    key: "reading",
    n: "02",
    title: "Reading a stock",
    desc: "One page per company: the last eight bases drawn on the chart, pivot, depth, RS rating, moving averages, volume dry-up and the events that moved it.",
    icon: LineChart,
    chip: { label: "Chart", to: "/screens" },
  },
  {
    key: "builder",
    n: "03",
    title: "Building your own screen",
    desc: "Start from a stage, then add rules for RS, distance to high, base depth, tightness and volume. Save it and it stays one click away.",
    icon: Filter,
    chip: { label: "Build a screen", to: "/screens" },
  },
  {
    key: "backtest",
    n: "04",
    title: "Backtesting a screen",
    desc: "Run a screen over a decade of NSE history with explicit stops, exits, costs and position sizing. Every result is labelled hypothetical, because it is.",
    icon: BarChart3,
    chip: { label: "Backtest", to: "/backtest" },
  },
  {
    key: "breadth",
    n: "05",
    title: "Market breadth",
    desc: "See what share of the universe is in an uptrend, above its 50- and 200-day averages, near highs and breaking out. Context before conviction.",
    icon: TrendingUp,
    chip: { label: "Market breadth", to: "/market/breadth" },
  },
  {
    key: "rotation",
    n: "06",
    title: "Sector rotation",
    desc: "A four-quadrant map of relative strength against momentum, so you can tell a sector that is leading from one that is merely large.",
    icon: Compass,
    chip: { label: "Sector rotation", to: "/market/rotation" },
  },
  {
    key: "compare",
    n: "07",
    title: "Compare",
    desc: "Put two to five stocks, indices or sectors on one normalised axis and settle the question with price instead of memory.",
    icon: Repeat,
    chip: { label: "Compare", to: "/market/compare" },
  },
  {
    key: "indices",
    n: "08",
    title: "All indices",
    desc: "The same base-and-stage language applied to broad, sector and thematic indices, with a stage for the index itself.",
    icon: Layers,
    chip: { label: "All indices", to: "/indices" },
  },
  {
    key: "watchlist",
    n: "09",
    title: "Your watchlist",
    desc: "Star a company anywhere in the app. The watchlist keeps the same columns, charts and stage badges, and lives in your browser.",
    icon: Bookmark,
    chip: { label: "Watchlist", to: "/watchlist" },
  },
];

const FALLBACK_ROWS: StockRow[] = [
  {
    isin: "demo-1",
    sym: "SAHYAUTO",
    name: "Sahyadri Motors",
    sector: "Consumer Discretionary",
    industry: "Passenger Vehicles",
    price: 1284.6,
    chg: 3.42,
    asOf: "2026-11-11",
    o: 1249,
    h: 1291,
    l: 1244,
    volume: 4180000,
    mcap: 18400,
    rs: 92,
    dma50: 1198,
    dma150: 1102,
    dma200: 1040,
    vs50: 7.2,
    vs150: 16.5,
    vs200: 23.5,
    fromHigh: -0.8,
    aboveLow: 42.1,
    inUptrend: true,
    leader: true,
    stage: "fresh",
    stageLabel: "Fresh breakout",
    base: null,
    bases: [],
    pivot: 1268,
    squats: 2,
    shakeouts: 1,
    poweringUp: true,
    coolingOff: false,
    band: "fo",
    spark: [],
    announcements: [],
    earnings: null,
  },
  {
    isin: "demo-2",
    sym: "KAVPORT",
    name: "Kaveri Ports",
    sector: "Industrials",
    industry: "Ports & Logistics",
    price: 742.15,
    chg: 1.18,
    asOf: "2026-11-11",
    o: 736,
    h: 749,
    l: 731,
    volume: 1290000,
    mcap: 9200,
    rs: 88,
    dma50: 704,
    dma150: 662,
    dma200: 640,
    vs50: 5.4,
    vs150: 12.1,
    vs200: 16,
    fromHigh: -2.1,
    aboveLow: 31,
    inUptrend: true,
    leader: true,
    stage: "climbing",
    stageLabel: "Climbing",
    base: null,
    bases: [],
    pivot: 725,
    squats: 0,
    shakeouts: 0,
    poweringUp: false,
    coolingOff: false,
    band: "5% band",
    spark: [],
    announcements: [],
    earnings: null,
  },
  {
    isin: "demo-3",
    sym: "NILFOOD",
    name: "Nilgiri Foods",
    sector: "Consumer Staples",
    industry: "Packaged Foods",
    price: 486.4,
    chg: -0.62,
    asOf: "2026-11-11",
    o: 490,
    h: 494,
    l: 481,
    volume: 640000,
    mcap: 5100,
    rs: 74,
    dma50: 478,
    dma150: 469,
    dma200: 451,
    vs50: 1.8,
    vs150: 3.7,
    vs200: 7.8,
    fromHigh: -6.4,
    aboveLow: 18,
    inUptrend: true,
    leader: false,
    stage: "forming",
    stageLabel: "Forming",
    base: null,
    bases: [],
    pivot: 502,
    squats: 1,
    shakeouts: 0,
    poweringUp: false,
    coolingOff: true,
    band: "20% band",
    spark: [],
    announcements: [],
    earnings: null,
  },
];

const CHIPS = [
  { label: "Market breadth", to: "/market/breadth" },
  { label: "Sector rotation", to: "/market/rotation" },
  { label: "Compare", to: "/market/compare" },
  { label: "Backtest", to: "/backtest" },
];

const NO_CARD_DATA = { bars: [], bases: [], pivot: null };

export function HowItWorksClips({ rows }: { rows: StockRow[] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const feature = FEATURES[active];
  const previewRows = rows.length ? rows.slice(0, 3) : FALLBACK_ROWS;
  const first = previewRows[0];
  const chartTo = rows[0] ? `/stock/${rows[0].isin}` : "/screens";
  const chips = [
    { label: "Chart", to: chartTo },
    { label: "Bases", to: chartTo },
    ...CHIPS,
  ];

  const focusTab = (i: number) => {
    const next = (i + FEATURES.length) % FEATURES.length;
    setActive(next);
    refs.current[next]?.focus();
  };

  return (
    <section className="mk-sec" aria-labelledby="how-title">
      <div className="wrap">
        <div className="mk-how card">
          <div className="mk-how-head">
            <div>
              <p className="eyebrow">How it works</p>
              <h2 id="how-title" className="mk-h2">
                A tour of the working product
              </h2>
              <p className="sub" style={{ marginTop: 8, maxWidth: "56ch" }}>
                Nine small surfaces that share one idea: price structure first, everything else
                second. Pick a step to see what it is for.
              </p>
            </div>
            <span className="badge badge-muted hide-sm">A guided tour of the demo</span>
          </div>

          <div className="mk-how-grid">
            <div
              className="mk-how-list"
              role="tablist"
              aria-label="Product features"
              aria-orientation="vertical"
            >
              {FEATURES.map((f, i) => {
                const Icon = f.icon;
                const selected = i === active;
                return (
                  <button
                    key={f.key}
                    ref={(el) => {
                      refs.current[i] = el;
                    }}
                    className={`mk-how-item ${selected ? "on" : ""}`}
                    role="tab"
                    id={`how-tab-${f.key}`}
                    aria-selected={selected}
                    aria-controls="how-panel"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActive(i)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                        e.preventDefault();
                        focusTab(i + 1);
                      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                        e.preventDefault();
                        focusTab(i - 1);
                      } else if (e.key === "Home") {
                        e.preventDefault();
                        focusTab(0);
                      } else if (e.key === "End") {
                        e.preventDefault();
                        focusTab(FEATURES.length - 1);
                      }
                    }}
                  >
                    <span className="mk-how-n mono">{f.n}</span>
                    <span className="mk-how-copy">
                      <span className="mk-how-title">
                        {f.title}
                        <Icon size={13} />
                      </span>
                      <span className="mk-how-desc">{f.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              className="mk-how-side"
              role="tabpanel"
              id="how-panel"
              aria-labelledby={`how-tab-${feature.key}`}
              tabIndex={0}
            >
              <div className="mk-window" aria-hidden="true">
                <div className="mk-window-bar">
                  <span className="mk-window-dot" />
                  <span className="mk-window-dot" />
                  <span className="mk-window-dot" />
                  <span className="mk-window-url mono">stockpatterns.demo/screens</span>
                  <span className="mk-window-live">
                    <i /> demo
                  </span>
                </div>

                <div className="mk-app">
                  <aside className="mk-app-nav" aria-hidden="true">
                    <span className="mk-app-brand">Stock <b>Patterns</b></span>
                    <span className="mk-app-navitem on">
                      <Sparkles size={12} /> Brief
                    </span>
                    <span className="mk-app-navitem">
                      <Grid2x2 size={12} /> Screens
                    </span>
                    <span className="mk-app-navitem">
                      <TrendingUp size={12} /> Market
                    </span>
                    <span className="mk-app-navitem">
                      <Bookmark size={12} /> Watchlist
                    </span>
                    <span className="mk-app-navfoot">₹ INR · demo</span>
                  </aside>

                  <div className="mk-app-main">
                    <div className="mk-app-head">
                      <span>
                        <span className="mk-app-eyebrow">SCREENS</span>
                        <b className="mk-app-title">{feature.title}</b>
                      </span>
                      <span className="badge badge-accent">{previewRows.length} shown</span>
                    </div>

                    <div className="mk-app-filters">
                      <span className="mk-app-filter on">All stages</span>
                      <span className="mk-app-filter">Forming</span>
                      <span className="mk-app-filter">Fresh</span>
                      <span className="mk-app-filter">Climbing</span>
                      <span className="mk-app-filter mk-app-filter-ghost">
                        <Search size={10} /> RS 80+
                      </span>
                    </div>

                    <div className="mk-app-table">
                      <div className="mk-app-tr mk-app-th">
                        <span>Company</span>
                        <span>Stage</span>
                        <span className="r">Price</span>
                        <span className="r">Chg</span>
                      </div>
                      {previewRows.map((r) => (
                        <div className="mk-app-tr" key={r.isin}>
                          <span className="mk-app-co">
                            <b>{r.name}</b>
                            <small className="mono">
                              {r.sym} · RS {r.rs}
                            </small>
                          </span>
                          <span>
                            <span className={`stage stage-${r.stage}`}>
                              {r.stage === "fresh"
                                ? "Fresh"
                                : r.stage === "climbing"
                                  ? "Climbing"
                                  : r.stage === "played"
                                    ? "Played"
                                    : "Forming"}
                            </span>
                          </span>
                          <span className="r num">{inr(r.price)}</span>
                          <span className={`r num ${r.chg >= 0 ? "up" : "down"}`}>{pct(r.chg)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="mk-app-chart">
                      <div className="mk-app-chart-h">
                        <span>
                          <Table2 size={11} /> {first?.name ?? "Featured chart"}
                        </span>
                        <span className="mono">
                          {first ? `RS ${first.rs} · ${compact(first.volume)} vol` : "—"}
                        </span>
                      </div>
                      <PreviewChart row={first} />
                    </div>
                  </div>
                </div>
              </div>

              <p className="mk-how-caption" aria-live="polite">
                <b>
                  {feature.n} · {feature.title}.
                </b>{" "}
                {feature.desc}
              </p>

              <div className="mk-how-chips">
                {chips.map((c) => (
                  <Link key={c.label} to={c.to} className="chip">
                    {c.label} <ArrowUpRight size={11} />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PreviewChart({ row }: { row: StockRow | undefined }) {
  const isin = row && !row.isin.startsWith("demo-") ? row.isin : "";
  const real = useCardData(isin, isin ? undefined : NO_CARD_DATA);
  if (real?.bars.length) {
    return (
      <div className="mk-app-mini">
        <MiniChart
          bars={real.bars.slice(-70)}
          bases={real.bases}
          pivot={real.pivot}
          height={112}
          showDates={false}
        />
      </div>
    );
  }
  return (
    <div className="mk-app-mini">
      <svg viewBox="0 0 320 100" className="mk-app-abstract" role="img" aria-label="Illustrative base and breakout chart">
        <line x1="4" y1="78" x2="316" y2="78" stroke="var(--border)" strokeDasharray="3 5" />
        <line x1="4" y1="44" x2="316" y2="44" stroke="var(--border)" strokeDasharray="3 5" />
        <rect x="34" y="52" width="148" height="30" rx="3" fill="var(--accent-soft)" stroke="var(--accent-line)" strokeDasharray="3 3" />
        <line x1="20" y1="52" x2="300" y2="52" stroke="var(--accent)" strokeDasharray="4 4" />
        <path
          d="M22 76 L46 66 L66 72 L88 60 L108 68 L130 58 L152 64 L172 56 L192 60 L210 48 L232 38 L252 42 L276 24 L298 18"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="298" cy="18" r="3" fill="var(--banana)" stroke="var(--ink)" strokeWidth="1.2" />
      </svg>
    </div>
  );
}
