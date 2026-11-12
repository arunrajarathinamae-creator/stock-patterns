import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Copy, Mail, Sparkles } from "lucide-react";
import "../styles/marketing.css";
import { useApp } from "../components/AppProvider";
import { useTestimonials } from "../lib/testimonials";

const STATS = [
  { b: "499", s: "NSE companies, one Nifty 500 universe" },
  { b: "4", s: "stages: Forming, Fresh, Climbing, Played out" },
  { b: "10 yrs", s: "of daily NSE price history" },
  { b: "0", s: "payments, trackers or server-side profiles" },
];

const BUILT = [
  {
    b: "React + TypeScript",
    s: "A Vite single-page app. React 19, react-router and hand-built SVG charts — no chart library, no component kit.",
  },
  {
    b: "Node market engine",
    s: "A dependency-free Node service ingests the Nifty 500 list and daily NSE bars, then derives bases, stages, breadth, indices and backtests.",
  },
  {
    b: "Local-first",
    s: "Theme, watchlist and the demo profile live in localStorage. There is no database and no account server.",
  },
];

function ShareNote() {
  const { add } = useTestimonials();
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const item = add(name, text);
    if (!item) {
      setError("Add at least a few words before saving.");
      return;
    }
    setError("");
    setSaved(true);
  }

  return (
    <section id="share-note" className="mk-sec" aria-labelledby="share-note-title">
      <div className="mk-share-note card">
        <p className="eyebrow">Your turn</p>
        <h2 id="share-note-title">What did you notice?</h2>
        <p className="sub">
          Add a short note about the method or the build. It stays in this browser and appears in the
          home-page section. Nothing is sent to a server.
        </p>
        {saved ? (
          <p className="notice" role="status">
            Added. <Link to="/">See it on the home page</Link>.
          </p>
        ) : (
          <form onSubmit={submit} style={{ display: "grid", gap: 12, marginTop: 14 }}>
            <label className="field">
              <span>Name (optional)</span>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                placeholder="A visitor"
                autoComplete="name"
              />
            </label>
            <label className="field">
              <span>Your note</span>
              <textarea
                className="input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={320}
                rows={3}
                required
                placeholder="What became clearer after using the demo?"
                style={{ height: "auto", minHeight: 88, padding: "9px 11px", resize: "vertical" }}
                aria-describedby={error ? "share-note-error" : undefined}
              />
            </label>
            {error ? (
              <p id="share-note-error" role="alert" className="xsmall down" style={{ margin: 0 }}>
                {error}
              </p>
            ) : null}
            <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-primary">
                Add your note
              </button>
              <span className="xsmall faint">Up to 320 characters · saved on this device only</span>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

export default function About() {
  const { notify } = useApp();

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText("hello@stockpatterns.demo");
      notify("Email address copied");
    } catch {
      notify("Copy is unavailable — select the address manually");
    }
  };

  return (
    <div className="mk-page wrap">
      <header className="mk-about-hero">
        <div>
          <p className="eyebrow">About the demo</p>
          <h1>A study in reading price, not a tip sheet.</h1>
          <p className="mk-page-lead">
            Stock Patterns is an independently built demonstration of a stock-screening product:
            the real Nifty 500 universe, a real information architecture, and a deliberate refusal
            to pretend it is more than a study.
          </p>
          <div className="row" style={{ marginTop: 18, flexWrap: "wrap", gap: 8 }}>
            <Link className="btn btn-primary" to="/screens">
              Explore the screens <ArrowUpRight size={14} />
            </Link>
            <Link className="btn" to="/how-it-works">
              Read the method
            </Link>
            <Link className="btn btn-ghost" to="/pricing">
              See the demo plans
            </Link>
          </div>
        </div>
        <div className="mk-about-stats" aria-label="Demo at a glance">
          {STATS.map((s) => (
            <div key={s.b} className="mk-about-stat card">
              <b>{s.b}</b>
              <span>{s.s}</span>
            </div>
          ))}
        </div>
      </header>

      <div className="mk-about-grid">
        <div className="mk-prose">
          <section aria-labelledby="why-title">
            <p className="eyebrow">Why it exists</p>
            <h2 id="why-title">A public product, rebuilt as a private question.</h2>
            <p>
              This build began as an interface study. The question was not &ldquo;can we copy a
              website?&rdquo; but &ldquo;how does a screening product turn a method into a set of
              screens, charts and daily decisions?&rdquo; Public products are the best available
              teachers of information architecture, so the exercise was to reconstruct the
              <em> structure</em> from scratch — new name, new copy, new code and a working market
              data pipeline.
            </p>
            <p>
              Stock Patterns is not affiliated with, endorsed by or derived from the assets of any
              real broker, exchange, data vendor or advisory. Company names and prices are real NSE
              end-of-day observations; no logos, proprietary copy or exchange assets are used. The
              screen definitions, stage logic and presentation are original to this demo.
            </p>
            <div className="mk-demo-banner" style={{ marginTop: 14 }} role="note">
              <Sparkles size={14} />
              <span>
                <b>Prices are real; conclusions are the demo.</b> NSE end-of-day data is delayed and
                may be adjusted for splits and dividends. Verify every number against the exchange
                before using it for anything.
              </span>
            </div>
          </section>

          <section aria-labelledby="inside-title" style={{ marginTop: 32 }}>
            <p className="eyebrow">What is inside</p>
            <h2 id="inside-title">The whole surface, not a landing page.</h2>
            <p>
              The demo includes the parts that usually get skipped in a mock-up: a working universe
              with bases and stages, stock pages with eight historical bases, market breadth over
              time, a sector-rotation quadrant, index and industry views, a compare tool, a backtest
              runner, announcements and a local watchlist.
            </p>
            <p>
              The point is to make the <em>relationships</em> legible. A stage badge means the same
              thing on the home page, inside a screen and on a watchlist. Breadth is not decoration;
              it is the same uptrend rule applied to the whole universe. A backtest uses the same
              screen definitions you can browse.
            </p>
            <ul>
              <li>Screens for Forming, Fresh breakout, Climbing and Played out, plus leaders, high-52, pullbacks, squats and powering-up names.</li>
              <li>Charts drawn from OHLCV bars with base boxes, pivots, moving averages and volume.</li>
              <li>Market breadth, sector rotation, industries and indices sharing one real dataset.</li>
              <li>A backtester with explicit stops, exits, costs and position sizing — labelled hypothetical throughout.</li>
            </ul>
          </section>

          <section aria-labelledby="built-title" style={{ marginTop: 32 }}>
            <p className="eyebrow">How it is built</p>
            <h2 id="built-title">Small stack, deliberate constraints.</h2>
            <p>
              The front end is a Vite + React 19 + TypeScript app. Charts are hand-built SVG so the
              base boxes, pivots and hover states can be drawn exactly the way the method needs them.
              Colour lives in CSS custom properties, with a real dark theme rather than an inverted
              afterthought.
            </p>
            <div className="mk-built">
              {BUILT.map((b) => (
                <div key={b.b} className="mk-built-card">
                  <b>{b.b}</b>
                  <span>{b.s}</span>
                </div>
              ))}
            </div>
            <p style={{ marginTop: 12 }}>
              The API is a small Node service with a deterministic market engine. It needs no external
              data feed, which makes the demo reproducible: the same seed produces the same universe,
              the same bases and the same backtests on every run.
            </p>
          </section>

          <section aria-labelledby="rules-title" style={{ marginTop: 32 }}>
            <p className="eyebrow">Ground rules</p>
            <h2 id="rules-title">What we refused to fake.</h2>
            <p>
              A demo is still a piece of software with claims attached. These are the lines the build
              holds itself to:
            </p>
            <ul>
              <li>
                <b>No investment advice.</b> No buy calls, no target prices presented as expectations,
                no personalised recommendations.
              </li>
              <li>
                <b>No SEBI registration claim.</b> Stock Patterns is not an investment adviser or
                research analyst, registered or otherwise.
              </li>
              <li>
                <b>Real prices, no live feed.</b> NSE end-of-day bars come via Yahoo Finance and the
                Nifty 500 list via NiftyIndices.com. Data is delayed, corporate actions are adjusted,
                and nothing here is an execution feed.
              </li>
              <li>
                <b>No fake social proof.</b> There are no invented testimonials or brand logos. The
                home-page note section appears only after a visitor adds a note on this device.
              </li>
              <li>
                <b>No dark patterns.</b> No auto-debit, no countdown timers, no invented scarcity and
                no payment form that pretends to work.
              </li>
            </ul>
          </section>
        </div>

        <aside className="mk-contact card" aria-labelledby="contact-title">
          <p className="eyebrow">Contact</p>
          <h2 id="contact-title">Say hello to the demo.</h2>
          <p>
            Questions about the build, a correction, or a note on the information architecture? The
            address is fictional, but the inbox-shaped hole is real.
          </p>
          <a className="mk-contact-mail" href="mailto:hello@stockpatterns.demo">
            <Mail size={13} /> hello@stockpatterns.demo
          </a>
          <div className="mk-contact-actions">
            <button className="btn btn-sm" onClick={copyEmail}>
              <Copy size={12} /> Copy address
            </button>
            <Link className="btn btn-sm btn-ghost" to="/how-it-works">
              The method
            </Link>
          </div>
          <div className="mk-contact-meta">
            <div className="row" style={{ gap: 5 }}>
              <Check size={11} /> Independent build · no affiliation
            </div>
            <div className="row" style={{ gap: 5 }}>
              <Check size={11} /> Bengaluru, India (in the fiction)
            </div>
            <div className="row" style={{ gap: 5 }}>
              <Check size={11} /> Replies whenever the demo is awake
            </div>
          </div>
          <div className="mk-demo-banner" style={{ fontSize: 10.5 }}>
            <span>
              <b>Demo notice.</b> This site is a study, not a company. Nothing here is an offer of
              services or advice.
            </span>
          </div>
        </aside>
      </div>

      <ShareNote />

      <section className="mk-sec" aria-labelledby="about-cta-title">
        <div className="mk-cta">
          <div className="mk-cta-art" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="mk-cta-copy">
            <p className="eyebrow" style={{ color: "var(--banana-ink)" }}>
              The best way to judge it
            </p>
            <h2 id="about-cta-title" className="mk-cta-title">
              Open a chart. Read one base. Then decide.
            </h2>
            <p>
              The demo is free and local. No account is needed to browse, and the method page explains
              every line you will see on the chart.
            </p>
          </div>
          <div className="mk-cta-actions">
            <Link className="btn btn-lg btn-primary" to="/screens">
              Open the screens <ArrowUpRight size={14} />
            </Link>
            <Link className="btn btn-lg mk-btn-on-dark" to="/how-it-works">
              How it works
            </Link>
            <Link className="btn btn-lg btn-ghost mk-cta-ghost" to="/pricing">
              Pricing
            </Link>
          </div>
          <p className="mk-cta-fine">
            Demo only · NSE end-of-day data · not investment advice · no SEBI registration
          </p>
        </div>
      </section>
    </div>
  );
}
