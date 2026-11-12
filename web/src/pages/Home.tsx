import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check, Search } from "lucide-react";
import "../styles/marketing.css";
import { useApp } from "../components/AppProvider";
import { useFetch } from "../lib/hooks";
import type { Meta, StockRow, StocksResponse } from "../types";
import { FeaturedStock } from "../components/home/FeaturedStock";
import { MarketHealthStrip } from "../components/home/MarketHealthStrip";
import { Testimonials } from "../components/home/Testimonials";
import { HowItWorksClips } from "../components/home/HowItWorksClips";
import { Faq } from "../components/home/Faq";

export default function Home() {
  const { setSearchOpen, setAuthOpen } = useApp();
  const meta = useFetch<Meta>("/api/meta");
  const fresh = useFetch<StocksResponse>("/api/stocks?screen=fresh&per=4");
  const forming = useFetch<StocksResponse>("/api/stocks?screen=forming&per=3");
  const leaders = useFetch<StocksResponse>("/api/stocks?screen=leaders&per=4");

  const freshRows = [...(fresh.data?.rows ?? [])].sort(
    (a, b) =>
      (b.base?.out ?? "").localeCompare(a.base?.out ?? "") || b.rs - a.rs,
  );
  const formingRows = [...(forming.data?.rows ?? [])].sort((a, b) => b.rs - a.rs);
  const leaderRows = [...(leaders.data?.rows ?? [])].sort((a, b) => b.rs - a.rs);

  const featured = (freshRows.length ? freshRows : formingRows).slice(0, 3);
  const suggested: StockRow[] = (
    leaderRows.length ? leaderRows : freshRows.length ? freshRows : formingRows
  ).slice(0, 3);
  const stocksLoading = fresh.loading || (fresh.error != null && forming.loading);
  const stocksError = fresh.error && forming.error ? fresh.error : null;
  const previewRows = (leaderRows.length ? leaderRows : freshRows).slice(0, 3);

  useEffect(() => {
    if (!window.location.hash) return;
    const t = window.setTimeout(() => {
      try {
        const el = document.querySelector(window.location.hash);
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch {
        /* malformed hash — ignore */
      }
    }, 80);
    return () => window.clearTimeout(t);
  }, []);

  const reloadStocks = () => {
    fresh.reload();
    forming.reload();
    leaders.reload();
  };

  return (
    <div className="mk-page">
      {/* ---------------- hero ---------------- */}
      <section className="wrap mk-hero" aria-labelledby="hero-title">
        <div className="mk-hero-left">
          <p className="eyebrow">
            <span className="mk-eyebrow-line" aria-hidden="true" />
            Indian equities
          </p>
          <h1 id="hero-title" className="mk-hero-h1">
            A base-first map of the Indian market.
          </h1>
          <p className="mk-hero-lead">
            Stock Patterns reads the structure in price — bases, pivots and four stages — and turns
            499 NSE stocks into a short, ranked list you can actually study.
          </p>

          <button
            className="mk-search"
            onClick={() => setSearchOpen(true)}
            aria-label="Search any stock"
          >
            <Search size={19} />
            <span className="mk-search-ph">Search any stock — try Sahyadri Motors</span>
            <kbd>⌘K</kbd>
          </button>

          <div className="mk-suggest">
            <span className="mk-suggest-label">or look at</span>
            <div className="mk-suggest-chips">
              {stocksLoading && !suggested.length
                ? [0, 1, 2].map((i) => (
                    <span key={i} className="skel" style={{ height: 28, width: 118, borderRadius: 999 }} />
                  ))
                : suggested.map((row) => (
                    <Link key={row.isin} to={`/stock/${row.isin}`} className="chip mk-stock-chip">
                      <span className={`dot ${row.chg >= 0 ? "up" : "down"}`} />
                      <b>{row.name}</b>
                      <span className="mk-chip-rs num">RS {row.rs}</span>
                    </Link>
                  ))}
              {!stocksLoading && !suggested.length && (
                <>
                  <Link to="/screens" className="chip mk-stock-chip">
                    <b>Screens</b> <ArrowUpRight size={11} />
                  </Link>
                  <Link to="/market/breadth" className="chip mk-stock-chip">
                    <b>Market breadth</b> <ArrowUpRight size={11} />
                  </Link>
                  <Link to="/how-it-works" className="chip mk-stock-chip">
                    <b>The method</b> <ArrowUpRight size={11} />
                  </Link>
                </>
              )}
            </div>
          </div>

          <ul className="mk-hero-points">
            <li>
              <Check size={13} /> 499 NSE names, one consistent method
            </li>
            <li>
              <Check size={13} /> Free demo · no card, no password
            </li>
            <li>
              <Check size={13} /> Built for study, not signals
            </li>
          </ul>
        </div>

        <div className="mk-hero-right">
          <div className="mk-hero-glow" aria-hidden="true" />
          <FeaturedStock
            rows={featured}
            loading={stocksLoading}
            error={stocksError}
            onRetry={reloadStocks}
          />
          <p className="mk-hero-footnote">
            NSE end-of-day data · refreshed when the snapshot is fetched · <span className="nowrap">not live prices</span>
          </p>
        </div>
      </section>

      {/* ---------------- market health ---------------- */}
      <div className="wrap">
        <MarketHealthStrip meta={meta.data} loading={meta.loading} error={meta.error} />
      </div>

      {/* ---------------- testimonials ---------------- */}
      <Testimonials />

      {/* ---------------- how it works ---------------- */}
      <HowItWorksClips rows={previewRows} />

      {/* ---------------- faq ---------------- */}
      <Faq />

      {/* ---------------- final cta ---------------- */}
      <section className="mk-sec" aria-labelledby="cta-title">
        <div className="wrap">
          <div className="mk-cta">
            <div className="mk-cta-art" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className="mk-cta-copy">
              <p className="eyebrow" style={{ color: "var(--banana-ink)" }}>
                Start with structure
              </p>
              <h2 id="cta-title" className="mk-cta-title">
                Build screens and watchlists, and backtest your rules.
              </h2>
              <p>
                The demo is free, the data is real NSE end-of-day, and every number is explainable. Sign in
                locally to keep a watchlist, or wander the screens first.
              </p>
            </div>
            <div className="mk-cta-actions">
              <button className="btn btn-lg btn-primary" onClick={() => setAuthOpen(true)}>
                Sign up free <ArrowRight size={15} />
              </button>
              <Link className="btn btn-lg mk-btn-on-dark" to="/screens">
                Explore the screens
              </Link>
              <Link className="btn btn-lg btn-ghost mk-cta-ghost" to="/backtest">
                See a demo <ArrowUpRight size={13} />
              </Link>
            </div>
            <p className="mk-cta-fine">
              A demo build · no payments are taken · nothing here is investment advice
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
