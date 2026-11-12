import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus } from "lucide-react";

interface QA {
  q: string;
  a: ReactNode;
}

interface Group {
  key: string;
  label: string;
  items: QA[];
}

const GROUPS: Group[] = [
  {
    key: "basics",
    label: "The basics",
    items: [
      {
        q: "What exactly is Stock Patterns?",
        a: (
          <>
            A demo stock-screening and market-analytics app for Indian equities. It organises the
            Nifty 500 universe around price bases and four stages, then lets you screen, chart,
            compare, watchlist and backtest. Prices are real NSE end-of-day observations; the
            screens, stages and backtests are this build's own analysis.
          </>
        ),
      },
      {
        q: "What is a base, in one paragraph?",
        a: (
          <>
            A base is a sideways pause after a prior advance, where supply and demand argue to a
            draw. On the chart it looks like a range: a resistance line on top (the pivot), a low
            below it, and weeks of shrinking movement in between. A healthy base shows depth
            contracting and volume drying up, not a slow bleed.
          </>
        ),
      },
      {
        q: "What are the four stages?",
        a: (
          <>
            <b>Forming</b> — a base is still building and the pivot has not been cleared.{" "}
            <b>Fresh breakout</b> — price has closed through the pivot recently, usually on heavy
            volume. <b>Climbing</b> — the move is underway and holding above the breakout level.{" "}
            <b>Played out</b> — the advance has extended, stalled or failed. The stage is a
            description of structure, not a recommendation.
          </>
        ),
      },
      {
        q: "Is this investment advice?",
        a: (
          <>
            No. Stock Patterns is an educational demo, not a registered investment adviser or research
            analyst, and it is not registered with SEBI in any capacity. Nothing here is a
            recommendation to buy or sell. Talk to a qualified professional before risking money.
          </>
        ),
      },
    ],
  },
  {
    key: "charts",
    label: "Reading the charts",
    items: [
      {
        q: "What is a pivot, exactly?",
        a: (
          <>
            The pivot is the upper boundary of the base — the price that has repeatedly turned the
            stock back. It is drawn from the base&rsquo;s highs, not from a round number. A breakout
            is a convincing close above it, ideally with volume well above the base&rsquo;s average.
            A wick through the line is not a breakout.
          </>
        ),
      },
      {
        q: "What does the RS rating mean?",
        a: (
          <>
            RS is a 1-to-99 percentile of relative price strength versus the whole demo universe,
            weighted across several lookbacks. It is not the RSI oscillator. A stock at RS 90 has
            outperformed roughly 90% of the universe; a leader in this app is RS 80 or higher and in
            a confirmed uptrend.
          </>
        ),
      },
      {
        q: "What is a squat or a shakeout?",
        a: (
          <>
            Both are dips inside a base. A <b>squat</b> briefly undercuts a prior low on light
            volume, then recovers — often the last flush before a move. A <b>shakeout</b> is a
            sharper, high-volume dip that scares out weak holders. The app counts them as context;
            neither is bullish on its own.
          </>
        ),
      },
      {
        q: "Why does the app care about volatility contraction?",
        a: (
          <>
            Tightening ranges inside a base suggest supply is being absorbed rather than dumped. The
            app measures how much the weekly range has contracted from the start of the base to the
            end. A series of tighter pullbacks is a useful clue, but it is still only one clue among
            price, volume and market context.
          </>
        ),
      },
      {
        q: "How should I read depth and weeks?",
        a: (
          <>
            <b>Depth</b> is the fall from pivot to the base low as a percentage. <b>Weeks</b> is how
            long the base has held. A 12-week base that is 8% deep is a very different animal from a
            9-week base that is 32% deep. The app shows both beside the chart so you can judge the
            trade-off.
          </>
        ),
      },
    ],
  },
  {
    key: "data",
    label: "Data and tools",
    items: [
      {
        q: "Where does the market data come from?",
        a: (
          <>
            Nifty 500 constituents come from the official NiftyIndices.com CSV. Daily OHLCV comes
            from Yahoo Finance's NSE feed and is adjusted for splits and dividends. The Node service
            then derives moving averages, relative strength, bases, stages, breadth, sectors and
            index members from those bars. Data is end-of-day, not live.
          </>
        ),
      },
      {
        q: "Are the backtests real?",
        a: (
          <>
            Not in the sense of a real trading record. They are hypothetical simulations over
            historical NSE prices. They include user-set
            costs, stops and position limits, but they cannot account for liquidity, slippage,
            corporate actions or the fact that the future is not a re-run of the past. Read them as
            a logic check on your rules, never as expected returns.
          </>
        ),
      },
      {
        q: "Can I trust announcements and earnings dates?",
        a: (
          <>
            This build does not include a live corporate-filings feed, so announcement and earnings
            panels are intentionally empty or omitted. Always read the original exchange filing.
          </>
        ),
      },
    ],
  },
];

export function Faq() {
  const [open, setOpen] = useState<string>("basics-0");

  return (
    <section className="mk-sec" id="faq" aria-labelledby="faq-title">
      <div className="wrap mk-faq-wrap">
        <div className="mk-faq-intro">
          <p className="eyebrow">Questions</p>
          <h2 id="faq-title" className="mk-h2">
            The things people ask before the first screen.
          </h2>
          <p className="sub">
            Straight answers about bases, pivots, the four stages and what this demo is — and is not.
          </p>
          <div className="mk-faq-note">
            <b>Still curious?</b>
            <span>
              Read the method in plain language on{" "}
              <Link className="link" to="/how-it-works">
                How it works
              </Link>
              .
            </span>
          </div>
        </div>

        <div className="mk-faq-groups">
          {GROUPS.map((g) => (
            <div className="mk-faq-group" key={g.key}>
              <h3 className="mk-faq-group-title">{g.label}</h3>
              {g.items.map((item, i) => {
                const id = `${g.key}-${i}`;
                const isOpen = open === id;
                return (
                  <div className={`mk-faq-item ${isOpen ? "open" : ""}`} key={id}>
                    <h4 style={{ margin: 0 }}>
                      <button
                        className="mk-faq-q"
                        aria-expanded={isOpen}
                        aria-controls={`faq-a-${id}`}
                        id={`faq-q-${id}`}
                        onClick={() => setOpen(isOpen ? "" : id)}
                      >
                        <span>{item.q}</span>
                        <span className="mk-faq-icon" aria-hidden="true">
                          {isOpen ? <Minus size={14} /> : <Plus size={14} />}
                        </span>
                      </button>
                    </h4>
                    <div
                      className="mk-faq-a"
                      id={`faq-a-${id}`}
                      role="region"
                      aria-labelledby={`faq-q-${id}`}
                      aria-hidden={!isOpen}
                    >
                      <div>
                        <p>{item.a}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
