import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  CreditCard,
  Globe2,
  Info,
  Layers,
  LineChart,
  ListChecks,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import "../styles/marketing.css";
import { useApp } from "../components/AppProvider";
import { useFetch } from "../lib/hooks";
import type { Meta } from "../types";

const PLANS = [
  {
    name: "Free demo",
    id: "free",
    price: "₹0",
    cadence: "for 7 days",
    sub: "No card. No password. No auto-debit.",
    cta: "Start the demo",
    highlight: false,
    features: [
      "Every screen and all four stages",
      "Charts with bases, pivot and volume",
      "Market breadth and sector rotation",
      "All indices and industry pages",
      "A watchlist saved in this browser",
      "Unlimited chart reading",
    ],
    foot: "Full access from day one — no drip-fed features.",
  },
  {
    name: "Monthly",
    id: "monthly",
    price: "₹449",
    cadence: "+ GST / month",
    sub: "Billed monthly. Cancel in the demo at any time.",
    cta: "Choose monthly",
    highlight: false,
    features: [
      "Everything in the free demo",
      "Saved screens and custom rules",
      "Backtest any screen over a decade",
      "Compare up to five series",
      "Announcements and earnings tags",
      "Priority feature notes from the build",
    ],
    foot: "No auto-debit — this is a demo checkout, not a mandate.",
  },
  {
    name: "Yearly",
    id: "yearly",
    price: "₹3,999",
    cadence: "+ GST / year",
    sub: "About ₹333 a month. Two months free.",
    cta: "Choose yearly",
    highlight: true,
    features: [
      "Everything in Monthly",
      "26% cheaper than paying monthly",
      "One invoice for the year",
      "Full access from day one",
      "Saved-screen history in the demo",
      "Support a small independent build",
    ],
    foot: "No auto-debit. Nothing is charged in this build.",
  },
];

const TILES = [
  {
    icon: Layers,
    title: "The universe",
    body: "The 499-company Nifty 500 universe, each mapped to a sector, industry and current base.",
  },
  {
    icon: ListChecks,
    title: "Screens",
    body: "Forming, Fresh breakout, Climbing and Played out — plus leaders, tight bases and pullbacks.",
  },
  {
    icon: LineChart,
    title: "Watchlists",
    body: "Star a name from any surface. The list stays in your browser and keeps every column.",
  },
  {
    icon: Sparkles,
    title: "Backtests",
    body: "Replay rules with costs, stops and position limits. Hypothetical by design, labelled clearly.",
  },
  {
    icon: Globe2,
    title: "Indices",
    body: "Forty NSE and BSE index views, ranked and screened with the same stage logic as stocks.",
  },
];

const PAY_FAQ = [
  {
    q: "Is any money actually charged?",
    a: "No. Stock Patterns is a demonstration. The plan buttons open the local sign-in dialog; there is no payment form, no card field, no UPI intent and no server that could take money.",
  },
  {
    q: "Why show prices at all?",
    a: "Because pricing is part of the product surface being studied. The layout, the monthly-versus-yearly comparison and the feature matrix are real interface work; the amounts are illustrative and not an offer.",
  },
  {
    q: "Are the prices inclusive of GST?",
    a: "They are shown the way a real Indian SaaS page often shows them: a base price plus GST. In this demo the totals are meaningless because nothing is sold, invoiced or collected.",
  },
  {
    q: "Will I be auto-debited after the free week?",
    a: "No. There is no free-week timer, no stored mandate and no recurring charge. The free plan is simply the demo, and it continues for as long as you keep the tab open.",
  },
  {
    q: "Can I cancel a plan?",
    a: "There is nothing to cancel. If you create a local profile, clearing the browser storage for this site removes it. You can also sign out from the account menu.",
  },
];



export default function Pricing() {
  const { setAuthOpen } = useApp();
  const meta = useFetch<Meta>("/api/meta");
  const universe = meta.data?.health.universe;

  return (
    <div className="mk-page wrap">
      <header className="mk-page-head">
        <div className="mk-page-head-top">
          <p className="eyebrow">Pricing</p>
          <span className="mk-trial-pill">
            <Sparkles size={12} /> Full access from day one
          </span>
        </div>
        <h1>One method. Three ways to study it.</h1>
        <p className="mk-page-lead">
          Every plan opens the same demo: the full universe, all four stages, charts with base
          boxes, breadth, rotation, compare and backtests. The difference is how long you want to
          keep the notes.
        </p>
      </header>

      <div className="mk-demo-banner" style={{ marginTop: 18 }} role="note">
        <Info size={14} />
        <span>
          <b>Demo pricing.</b> No payments are processed, no card is collected and no subscription
          exists. Amounts show how a real plan comparison would read.{" "}
          <Link className="link" to="/terms" style={{ color: "inherit", textDecoration: "underline" }}>
            Sample terms
          </Link>
          .
        </span>
      </div>

      <section className="mk-plans" aria-label="Plans">
        {PLANS.map((plan) => (
          <article
            key={plan.id}
            className={`mk-plan card ${plan.highlight ? "mk-plan-hl" : ""}`}
            aria-labelledby={`plan-${plan.id}`}
          >
            {plan.highlight && <span className="mk-plan-flag">Save 26% · best value</span>}
            <div>
              <h2 id={`plan-${plan.id}`} className="mk-plan-name">
                {plan.name}
              </h2>
              <p className="mk-plan-for">
                {plan.id === "free"
                  ? "For a first look at the method."
                  : plan.id === "monthly"
                    ? "For a month of deliberate practice."
                    : "For a year of screens and study."}
              </p>
            </div>

            <div className="mk-plan-price">
              <b>{plan.price}</b>
              <span>{plan.cadence}</span>
            </div>
            {plan.highlight ? (
              <div className="mk-plan-sub">≈ ₹333 / month · billed once a year</div>
            ) : (
              <div className="mk-plan-sub">{plan.sub}</div>
            )}

            <button
              className={`btn ${plan.highlight ? "btn-primary" : plan.id === "monthly" ? "btn-green" : ""}`}
              onClick={() => setAuthOpen(true)}
            >
              {plan.cta} <ArrowRight size={13} />
            </button>

            <ul className="mk-plan-list">
              {plan.features.map((f) => (
                <li key={f}>
                  <Check size={12} /> {f}
                </li>
              ))}
            </ul>

            <p className="mk-plan-foot">{plan.foot}</p>
          </article>
        ))}
      </section>

      <div className="mk-plan-sub" style={{ textAlign: "center", marginTop: 12 }}>
        All amounts in INR, exclusive of GST. Nothing is charged in this demo — the buttons open a
        local sign-in dialog only.
      </div>

      <section className="mk-sec" aria-labelledby="tiles-title">
        <div className="mk-sec-head">
          <div>
            <p className="eyebrow">What you get</p>
            <h2 id="tiles-title" className="mk-h2">
              Five surfaces, one consistent universe.
            </h2>
          </div>
          <p className="mk-sec-note">
            {universe ? `${universe} NSE companies` : "The Nifty 500 universe"}
            {meta.data?.counts?.forming != null
              ? ` · ${meta.data.counts.forming} currently forming a base.`
              : "."}
          </p>
        </div>
        <div className="mk-tiles">
          {TILES.map((t) => {
            const Icon = t.icon;
            return (
              <article key={t.title} className="mk-tile card">
                <span className="mk-tile-ic">
                  <Icon size={15} />
                </span>
                <h3>{t.title}</h3>
                <p>{t.body}</p>
              </article>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 12, flexWrap: "wrap", gap: 8 }}>
          <span className="badge badge-accent">
            <ShieldCheck size={11} /> No auto-debit
          </span>
          <span className="badge badge-muted">
            <Wallet size={11} /> No card details
          </span>
          <span className="badge badge-muted">
            <CreditCard size={11} /> No payment gateway
          </span>
          <span className="xsmall faint">Local profile only · NSE end-of-day data</span>
        </div>
      </section>

      <section className="mk-payfaq" aria-labelledby="payfaq-title">
        <div>
          <p className="eyebrow">Payments</p>
          <h2 id="payfaq-title">The honest version of the small print.</h2>
          <p className="sub">
            Everything here is a demonstration of a pricing page, so the payment questions have
            unusually simple answers.
          </p>
          <div className="mk-doc-cta">
            <span>
              <b>Read the sample policies.</b> They are short and written for this demo.
            </span>
            <span className="row" style={{ gap: 8 }}>
              <Link className="btn btn-sm" to="/refund-policy">
                Refunds
              </Link>
              <Link className="btn btn-sm btn-ghost" to="/privacy">
                Privacy
              </Link>
            </span>
          </div>
        </div>
        <div>
          {PAY_FAQ.map((item) => (
            <details className="mk-detail" key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
          <p className="mk-pay-note">
            Prices are illustrative and do not constitute an offer. Stock Patterns is not registered
            with SEBI as an investment adviser or research analyst. Plans, features and amounts may
            change as the demo evolves — which is another way of saying this is a study, not a shop.
          </p>
        </div>
      </section>

      <section className="mk-sec" aria-labelledby="price-cta-title">
        <div className="mk-cta">
          <div className="mk-cta-art" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="mk-cta-copy">
            <p className="eyebrow" style={{ color: "var(--banana-ink)" }}>
              No card required
            </p>
            <h2 id="price-cta-title" className="mk-cta-title">
              Start with the free week, stay for the structure.
            </h2>
            <p>
              Sign in locally to keep a watchlist and a few saved screens. The demo never asks for a
              payment method and never hides a feature behind a fake checkout.
            </p>
          </div>
          <div className="mk-cta-actions">
            <button className="btn btn-lg btn-primary" onClick={() => setAuthOpen(true)}>
              Open the demo <ArrowRight size={15} />
            </button>
            <Link className="btn btn-lg mk-btn-on-dark" to="/screens">
              Browse the screens
            </Link>
            <Link className="btn btn-lg btn-ghost mk-cta-ghost" to="/how-it-works">
              Read the method
            </Link>
          </div>
          <p className="mk-cta-fine">
            Demo only · no payments · not investment advice · NSE end-of-day data
          </p>
        </div>
      </section>
    </div>
  );
}
