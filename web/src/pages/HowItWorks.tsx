import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Info,
  ShieldAlert,
} from "lucide-react";
import "../styles/marketing.css";

const NAV = [
  { id: "idea", label: "The idea" },
  { id: "stages", label: "Four stages" },
  { id: "anatomy", label: "Anatomy of a breakout" },
  { id: "narrowing", label: "Narrowing the market" },
  { id: "trade", label: "Once it triggers" },
  { id: "not", label: "What this is not" },
];

const STAGES = [
  {
    stage: "forming",
    name: "Forming",
    line: "A base is under construction",
    body: "Price is moving sideways after an advance. The pivot is still overhead, depth is still relevant, and the question is whether supply keeps shrinking. Nothing has triggered yet.",
    next: "Watch for depth to contract and volume to dry up.",
  },
  {
    stage: "fresh",
    name: "Fresh breakout",
    line: "The pivot has just been cleared",
    body: "A convincing close above the pivot, ideally on above-average volume. The base has done its job and the stock is now in the earliest, most fragile part of the move.",
    next: "The stop is defined; the trade is either on or it is not.",
  },
  {
    stage: "climbing",
    name: "Climbing",
    line: "Holding above the breakout",
    body: "The advance is underway and price is holding above the pivot. The original base is history; the relevant question becomes where the next higher low forms.",
    next: "Manage the position, do not re-litigate the entry.",
  },
  {
    stage: "played",
    name: "Played out",
    line: "Extended, stalled or failed",
    body: "The move has run its course, or the breakout failed and price is back inside the old range. A played-out stock is not automatically a short — it is simply no longer a fresh setup.",
    next: "Step aside and wait for a new base to form.",
  },
];

const FUNNEL = [
  {
    n: "01",
    title: "Universe",
    body: "Every Nifty 500 name, mapped to a sector and industry group.",
    note: "≈500 names",
  },
  {
    n: "02",
    title: "Liquidity",
    body: "Enough traded value that a real position could enter and exit without moving the tape.",
    note: "example: ₹5cr+ median",
  },
  {
    n: "03",
    title: "Trend",
    body: "Price above the 50-day, which is above the 150-day, which is above the 200-day.",
    note: "stage 2 structure",
  },
  {
    n: "04",
    title: "Base",
    body: "A constructive pause: understandable depth, enough weeks, volume contracting.",
    note: "example: <35% deep",
  },
  {
    n: "05",
    title: "Trigger",
    body: "A close through the pivot on expanding volume — the point where the base stops being a guess.",
    note: "pivot + volume",
  },
];

const RISK = [
  {
    n: "01",
    title: "Size the risk first",
    body: "Decide what a wrong trade costs before deciding what a right one makes. One and a half percent of account equity is the ceiling in this example — not per idea, per trade.",
    badge: "1.5% risk",
    math: (
      <>
        <b>₹5,00,000</b> × 1.5% = <b>₹7,500</b> risk budget
      </>
    ),
  },
  {
    n: "02",
    title: "Place the stop before the entry",
    body: "The stop belongs under the structure that would prove the breakout wrong: below the pivot, or below the base low. Around eight percent is a working distance, not a rule from the sky.",
    badge: "≈8% stop",
    math: (
      <>
        entry <b>₹1,284</b> · stop <b>₹1,181</b> · ₹103 risk / share → <b>72 shares</b>
      </>
    ),
  },
  {
    n: "03",
    title: "Lock in no-loss",
    body: "When the trade has earned roughly one to two times the initial risk, lift the stop to the entry (after costs). The trade can still fail, but it can no longer turn a winner into a loss.",
    badge: "move to break-even",
  },
  {
    n: "04",
    title: "Trail with structure",
    body: "Follow the 10- or 20-week moving average, or the last meaningful higher low. Give the trend room to breathe; do not tighten the stop because a headline made you nervous.",
    badge: "trail the trend",
  },
  {
    n: "05",
    title: "Step off",
    body: "Exhaustion, a climax week, a failed base or a close below the trailing level ends the trade. Take the exit, record the result and wait for the next base instead of forcing a new one.",
    badge: "exit with a reason",
  },
];

export default function HowItWorks() {
  const [active, setActive] = useState("idea");

  useEffect(() => {
    const els = NAV.map((n) => document.getElementById(n.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-16% 0px -68% 0px", threshold: [0, 0.05, 0.25, 0.6] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="mk-page wrap">
      <div className="mk-doc">
        <nav className="mk-doc-nav" aria-label="On this page">
          <span className="mk-doc-nav-title">On this page</span>
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} className={active === n.id ? "on" : ""}>
              {n.label}
            </a>
          ))}
          <a href="#faq" className="faint">
            Questions
          </a>
        </nav>

        <div className="mk-doc-main">
          <header className="mk-doc-head">
            <p className="eyebrow">How it works</p>
            <h1>The method, in plain language.</h1>
            <p className="mk-page-lead">
              Stock Patterns is not a prediction machine. It is a way of organising price so the same
              questions are asked in the same order, every evening. Here is the whole method — the
              four stages, the anatomy of a breakout, the filters, and the risk flow after a
              trigger.
            </p>
            <div className="row" style={{ marginTop: 14, flexWrap: "wrap", gap: 7 }}>
              <span className="badge badge-accent">
                <Check size={11} /> Structure first
              </span>
              <span className="badge badge-muted">NSE end-of-day</span>
              <span className="badge badge-muted">No signals, no advice</span>
            </div>
          </header>

          {/* ---------- idea ---------- */}
          <section className="mk-doc-sec" id="idea" aria-labelledby="idea-title">
            <p className="eyebrow">The idea</p>
            <h2 id="idea-title">Price leaves a structure. Structure can be read.</h2>
            <p>
              A stock does not move in a straight line. It advances, pauses, advances again. The
              pause is the interesting part: it is where the market decides whether the last advance
              was absorbed or merely interrupted. We call a constructive pause a <b>base</b>, and we
              describe the whole cycle with four stages so that a chart is never just &ldquo;up&rdquo;
              or &ldquo;down&rdquo;.
            </p>
            <p>
              The app does not try to value a company, forecast earnings or rank stories. It measures
              the shape of the pause, the location of the trigger, and how many other stocks are
              doing the same thing. That is a deliberately narrow brief — and a useful one to study.
            </p>
            <div className="mk-notice-card">
              <h3>Four working principles</h3>
              <ul>
                <li>
                  <b>Price is the final judge.</b> A good story with a broken chart is still a broken
                  chart.
                </li>
                <li>
                  <b>Risk is defined before return.</b> Every setup has a level that would prove it
                  wrong.
                </li>
                <li>
                  <b>Context beats conviction.</b> A breakout in a weak market is a harder trade than
                  the same chart in a strong one.
                </li>
                <li>
                  <b>Fewer, better questions.</b> The same screens, in the same order, make
                  comparison honest.
                </li>
              </ul>
            </div>
          </section>

          {/* ---------- stages ---------- */}
          <section className="mk-doc-sec" id="stages" aria-labelledby="stages-title">
            <p className="eyebrow">The four stages</p>
            <h2 id="stages-title">Every stock is somewhere. Usually it is not a trade.</h2>
            <p>
              The stages are descriptive, not predictive. They exist so that &ldquo;what is this
              chart doing?&rdquo; has a short answer, and so that a fresh breakout is never confused
              with a stock that has already run for six months.
            </p>
            <div className="mk-stage-grid">
              {STAGES.map((s) => (
                <article className="mk-stage-card" key={s.stage}>
                  <div className="mk-stage-card-top">
                    <span className={`stage stage-${s.stage}`}>{s.name}</span>
                    <span className="xsmall muted" style={{ margin: 0 }}>
                      {s.line}
                    </span>
                  </div>
                  <h3>{s.name}</h3>
                  <p>{s.body}</p>
                  <span className="xsmall">{s.next}</span>
                </article>
              ))}
            </div>
          </section>

          {/* ---------- anatomy ---------- */}
          <section className="mk-doc-sec" id="anatomy" aria-labelledby="anatomy-title">
            <p className="eyebrow">Anatomy</p>
            <h2 id="anatomy-title">A breakout has four prices that matter.</h2>
            <p>
              The pivot is where the base ends. The stop is where the idea is wrong. The entry is a
              close through the pivot, not a touch of it. The target is a reward reference, never a
              promise. Everything else on the chart is context.
            </p>

            <div className="mk-diagram">
              <svg viewBox="0 0 760 340" role="img" aria-labelledby="diagram-title diagram-desc">
                <title id="diagram-title">Annotated base and breakout diagram</title>
                <desc id="diagram-desc">
                  A price chart showing a sideways base below a dashed pivot line, a breakout candle
                  through the pivot, a stop line about eight percent below entry and a target line
                  above the breakout.
                </desc>

                {/* horizontal grid */}
                {[70, 120, 170, 220, 270].map((y) => (
                  <line
                    key={y}
                    x1="24"
                    x2="700"
                    y1={y}
                    y2={y}
                    stroke="var(--border-soft)"
                    strokeWidth="1"
                  />
                ))}

                {/* base zone */}
                <rect
                  x="88"
                  y="186"
                  width="330"
                  height="90"
                  rx="4"
                  fill="var(--accent-soft)"
                  stroke="var(--accent-line)"
                  strokeDasharray="4 4"
                />

                {/* base low */}
                <line
                  x1="88"
                  x2="418"
                  y1="276"
                  y2="276"
                  stroke="var(--ch-axis)"
                  strokeWidth="1"
                  strokeDasharray="2 4"
                  opacity="0.9"
                />
                <text x="92" y="288" className="d-small">
                  base low ₹1,050
                </text>

                {/* pivot */}
                <line
                  x1="60"
                  x2="720"
                  y1="186"
                  y2="186"
                  stroke="var(--accent)"
                  strokeWidth="1.4"
                  strokeDasharray="6 4"
                />
                <rect x="24" y="170" width="104" height="14" rx="3" fill="var(--accent)" />
                <text x="30" y="180" className="d-badge">
                  PIVOT ₹1,284
                </text>

                {/* target */}
                <line
                  x1="436"
                  x2="716"
                  y1="66"
                  y2="66"
                  stroke="var(--banana)"
                  strokeWidth="1.3"
                  strokeDasharray="3 5"
                />

                {/* stop */}
                <line
                  x1="60"
                  x2="720"
                  y1="238"
                  y2="238"
                  stroke="var(--down)"
                  strokeWidth="1.2"
                  strokeDasharray="5 4"
                  opacity="0.8"
                />

                {/* candles before base */}
                {[
                  [32, 252, 24, "up"],
                  [50, 240, 24, "up"],
                  [68, 226, 24, "up"],
                  [84, 210, 34, "down"],
                ].map(([x, y, h, d], i) => (
                  <g key={`pre-${i}`}>
                    <line
                      x1={Number(x) + 4}
                      x2={Number(x) + 4}
                      y1={Number(y) - 6}
                      y2={Number(y) + Number(h) + 5}
                      stroke={d === "up" ? "var(--ch-up)" : "var(--ch-down)"}
                    />
                    <rect
                      x={x}
                      y={y}
                      width="8"
                      height={h}
                      rx="1"
                      fill={d === "up" ? "var(--ch-up)" : "var(--ch-down)"}
                    />
                  </g>
                ))}

                {/* base candles */}
                {[
                  [102, 206, 46, 1], [122, 214, 38, 0], [142, 222, 34, 1], [162, 208, 44, 1],
                  [182, 230, 30, 0], [202, 216, 38, 1], [222, 226, 28, 0], [242, 198, 50, 1],
                  [262, 212, 32, 0], [282, 220, 28, 1], [302, 200, 40, 1], [322, 214, 24, 0],
                  [342, 206, 30, 1], [362, 196, 26, 1], [382, 202, 20, 0], [402, 190, 16, 1],
                ].map(([x, y, h, up], i) => (
                  <g key={`base-${i}`}>
                    <line
                      x1={Number(x) + 4}
                      x2={Number(x) + 4}
                      y1={Number(y) - 4}
                      y2={Number(y) + Number(h) + 4}
                      stroke={up ? "var(--ch-up)" : "var(--ch-down)"}
                      opacity="0.8"
                    />
                    <rect
                      x={x}
                      y={y}
                      width="8"
                      height={h}
                      rx="1"
                      fill={up ? "var(--ch-up)" : "var(--ch-down)"}
                      opacity="0.85"
                    />
                  </g>
                ))}

                {/* breakout candle */}
                <line x1="440" x2="440" y1="104" y2="206" stroke="var(--ch-up)" strokeWidth="1.4" />
                <rect x="434" y="118" width="12" height="70" rx="1.5" fill="var(--accent)" />
                <circle cx="440" cy="104" r="3.2" fill="var(--banana)" stroke="var(--ink)" strokeWidth="1.2" />
                <text x="410" y="98" className="d-label" style={{ fill: "var(--accent-ink)" }}>
                  BREAKOUT CLOSE
                </text>

                {/* run */}
                {[
                  [462, 132, 30, 1], [482, 116, 30, 1], [502, 124, 20, 0], [522, 100, 30, 1],
                  [542, 108, 18, 1], [562, 86, 26, 1], [582, 94, 16, 0], [602, 72, 24, 1],
                  [622, 80, 14, 1], [642, 60, 20, 1], [662, 68, 12, 0],
                ].map(([x, y, h, up], i) => (
                  <g key={`run-${i}`}>
                    <line
                      x1={Number(x) + 4}
                      x2={Number(x) + 4}
                      y1={Number(y) - 3}
                      y2={Number(y) + Number(h) + 4}
                      stroke={up ? "var(--ch-up)" : "var(--ch-down)"}
                      opacity="0.85"
                    />
                    <rect
                      x={x}
                      y={y}
                      width="8"
                      height={h}
                      rx="1"
                      fill={up ? "var(--ch-up)" : "var(--ch-down)"}
                      opacity="0.9"
                    />
                  </g>
                ))}

                {/* annotation badges, drawn above the candles so they stay legible */}
                <text x="104" y="272" className="d-label" style={{ fill: "var(--accent-ink)" }}>
                  Base · 9 weeks · 18% deep
                </text>
                <rect x="566" y="50" width="110" height="14" rx="3" fill="var(--banana)" />
                <text x="574" y="60" className="d-badge d-target">
                  TARGET 2–3R
                </text>
                <rect x="56" y="241" width="152" height="15" rx="3" fill="var(--down)" />
                <text x="62" y="251.5" className="d-badge">
                  STOP ≈8% BELOW ENTRY
                </text>

                {/* right-hand axis */}
                {[
                  [66, "1,490"],
                  [186, "1,284"],
                  [238, "1,181"],
                  [276, "1,050"],
                ].map(([y, label]) => (
                  <text key={label} x="724" y={Number(y) + 3} className="d-small">
                    {label}
                  </text>
                ))}

                {/* entry marker */}
                <line
                  x1="432"
                  x2="432"
                  y1="186"
                  y2="300"
                  stroke="var(--ch-axis)"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
                <text x="436" y="306" className="d-small">
                  entry: close &gt; pivot
                </text>
              </svg>
            </div>

            <div className="mk-legend">
              <span className="mk-legend-item">
                <b>1</b> <span>The base: weeks of sideways work, depth contracting.</span>
              </span>
              <span className="mk-legend-item">
                <b>2</b> <span>The pivot: resistance drawn from the base&rsquo;s own highs.</span>
              </span>
              <span className="mk-legend-item">
                <b>3</b> <span>The breakout: a close through the pivot, ideally on volume.</span>
              </span>
              <span className="mk-legend-item">
                <b>4</b> <span>The stop and target: risk defined, reward only referenced.</span>
              </span>
            </div>
          </section>

          {/* ---------- narrowing ---------- */}
          <section className="mk-doc-sec" id="narrowing" aria-labelledby="narrowing-title">
            <p className="eyebrow">From hundreds to a handful</p>
            <h2 id="narrowing-title">The market is narrowed, not predicted.</h2>
            <p>
              Each filter removes a different kind of noise. Liquidity removes names you could not
              actually trade. Trend removes names fighting their own averages. Base quality removes
              the messy, wide, tired pauses. The trigger removes everything that has not yet been
              confirmed. What is left is short enough to read properly.
            </p>

            <div className="mk-funnel">
              {FUNNEL.map((step, i) => (
                <div key={step.n} style={{ display: "contents" }}>
                  <div className="mk-funnel-step">
                    <small>{step.n}</small>
                    <b>{step.title}</b>
                    <span>{step.body}</span>
                    <span className="badge badge-muted" style={{ marginTop: 7, height: 18 }}>
                      {step.note}
                    </span>
                  </div>
                  {i < FUNNEL.length - 1 && (
                    <ChevronRight size={14} className="mk-funnel-arrow" aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>

            <div className="mk-notice-card">
              <h3>What each filter is allowed to say</h3>
              <ul>
                <li>
                  <b>Liquidity:</b> &ldquo;this is tradable&rdquo;. It says nothing about quality.
                </li>
                <li>
                  <b>Trend:</b> &ldquo;buyers have been in control&rdquo;. It does not mean they will
                  stay.
                </li>
                <li>
                  <b>Base:</b> &ldquo;supply is being absorbed&rdquo;. It does not make the pivot safe.
                </li>
                <li>
                  <b>Trigger:</b> &ldquo;the pause is over&rdquo;. It is the start of a trade, not the
                  end of the thinking.
                </li>
              </ul>
            </div>
            <p className="mk-doc-kicker" style={{ marginTop: 10 }}>
              Filter values on this page are illustrative examples. The screens let you see exactly
              which rule produced each row.
            </p>
          </section>

          {/* ---------- trade ---------- */}
          <section className="mk-doc-sec" id="trade" aria-labelledby="trade-title">
            <p className="eyebrow">The trade</p>
            <h2 id="trade-title">Once it triggers, the job changes.</h2>
            <p>
              Before the trigger you are deciding whether to participate. After it, you are managing a
              position with a defined risk. These five steps are the demo&rsquo;s default risk flow;
              they are deliberately conservative and deliberately boring.
            </p>

            <div className="mk-risk">
              {RISK.map((step) => (
                <div className="mk-risk-step" data-n={step.n} key={step.n}>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                  <span className="badge badge-accent">{step.badge}</span>
                  {step.math && <div className="mk-math">{step.math}</div>}
                </div>
              ))}
            </div>

            <div className="mk-notice-card" style={{ marginTop: 22 }}>
              <h3>The arithmetic that keeps you honest</h3>
              <ul>
                <li>
                  Risk is a fixed fraction of equity, so ten losing trades in a row cost roughly 14%
                  — painful, not fatal.
                </li>
                <li>
                  Position size is an output, not an input. It falls out of the stop distance and the
                  risk budget.
                </li>
                <li>
                  A wider stop means fewer shares, not more risk. A tighter stop does not make a bad
                  setup good.
                </li>
                <li>
                  The target is a reference for reward, never a reason to hold through a broken
                  structure.
                </li>
              </ul>
            </div>
          </section>

          {/* ---------- not ---------- */}
          <section className="mk-doc-sec" id="not" aria-labelledby="not-title">
            <p className="eyebrow">Boundaries</p>
            <h2 id="not-title">What this is not.</h2>
            <p>
              A demo can be useful and still be honest about its limits. These are ours, stated
              plainly.
            </p>
            <div className="mk-notice-card" style={{ borderLeftColor: "var(--down)" }}>
              <h3>
                <ShieldAlert size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                Not advice, not live, not a track record.
              </h3>
              <ul>
                <li>
                  <b>Not investment advice.</b> Nothing here is a recommendation, a solicitation or a
                  personalised suggestion.
                </li>
                <li>
                  <b>Not a registered adviser.</b> Stock Patterns is not registered with SEBI as an
                  investment adviser or research analyst, and does not claim to be.
                </li>
                <li>
                  <b>Not live data.</b> Prices are NSE end-of-day observations, delayed and adjusted
                  for corporate actions. Announcements are not part of this data build.
                </li>
                <li>
                  <b>Not a forecast.</b> Backtests are hypothetical. A method that worked in a
                  simulation can fail in the real market for a dozen reasons.
                </li>
                <li>
                  <b>Not a signal service.</b> The screens describe structure. The decision, the
                  sizing and the consequences are yours.
                </li>
              </ul>
            </div>

            <div className="mk-doc-cta">
              <span>
                <b>Read it, then look at it.</b> The fastest way to understand the method is to open
                a screen and inspect one base.
              </span>
              <span className="row" style={{ gap: 8 }}>
                <Link className="btn btn-sm btn-primary" to="/screens">
                  Open screens <ArrowUpRight size={12} />
                </Link>
                <Link className="btn btn-sm btn-ghost" to="/pricing">
                  See pricing
                </Link>
              </span>
            </div>
          </section>

          <section className="mk-doc-sec" id="faq" aria-labelledby="hiw-faq-title">
            <p className="eyebrow">Loose ends</p>
            <h2 id="hiw-faq-title">Two questions the method usually raises.</h2>
            <h3>Why not just buy every breakout?</h3>
            <p>
              Because most breakouts are not the same trade. A breakout from a tight base in a
              leading sector, in a market with broad participation, is a different proposition from a
              wide, tired range in a lagging group. The filters and the market strip exist to make
              that difference visible before you size a position.
            </p>
            <h3>What happens when the market is weak?</h3>
            <p>
              Fewer setups pass, and the ones that do tend to fail more often. The breadth page is
              there to make that context explicit. In the demo&rsquo;s risk flow, a weak tape is a
              reason to take less risk — not a reason to lower the standard.
            </p>
            <div className="mk-doc-cta">
              <span>
                <b>Want the long version with charts?</b> The FAQ covers bases, pivots, RS and
                backtests.
              </span>
              <span className="row" style={{ gap: 8 }}>
                <Link className="btn btn-sm" to="/#faq">
                  Home FAQ <ArrowRight size={12} />
                </Link>
                <button className="btn btn-sm btn-ghost" onClick={() => window.scrollTo({ top: 0 })}>
                  Back to top
                </button>
              </span>
            </div>
          </section>

          <p className="mk-doc-kicker" style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
            <Info size={13} style={{ flex: "none", marginTop: 2 }} />
            Stock Patterns is an independently built demo and an interface study. It has no affiliation
            with any real broker, exchange, data vendor or advisory. Prices are public NSE end-of-day
            observations, shown for study only.
          </p>
        </div>
      </div>
    </div>
  );
}
