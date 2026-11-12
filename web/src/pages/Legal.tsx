import { type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Info } from "lucide-react";
import "../styles/marketing.css";

type LegalKind = "terms" | "privacy" | "refunds";

interface Section {
  title: string;
  body: ReactNode;
}

interface Doc {
  eyebrow: string;
  title: string;
  lead: string;
  updated: string;
  sections: Section[];
}

const CONTACT = (
  <>
    Questions about this sample document can be sent to{" "}
    <a href="mailto:hello@stockpatterns.demo">hello@stockpatterns.demo</a>. The address is fictional,
    but it is the right shape for the demo.
  </>
);

const DOCS: Record<LegalKind, Doc> = {
  terms: {
    eyebrow: "Terms of service",
    title: "Terms for using a demo.",
    lead: "These sample terms describe a free, local, data-driven demonstration. They are written to be read, not to be hidden behind.",
    updated: "12 November 2026",
    sections: [
      {
        title: "About this demo",
        body: (
          <>
            <p>
              Stock Patterns is a demonstration of a stock-screening and market-analytics interface. It
              is an independently built study, not a commercial service. By using the demo you accept
              these sample terms, which exist to describe the boundaries of the exercise.
            </p>
            <p>
              The demo is provided free of charge and without any promise of availability, accuracy,
              fitness or continuity.
            </p>
          </>
        ),
      },
      {
        title: "Accounts are local",
        body: (
          <>
            <p>
              There is no account server. When you &ldquo;sign in&rdquo;, a name and email are stored
              in your browser&rsquo;s localStorage to personalise the header and watchlist. No
              password is created, and no credential is transmitted or verified.
            </p>
            <p>
              Clearing site data removes the local profile. You can also sign out from the account
              menu, which clears the stored user but may leave other demo preferences in place.
            </p>
          </>
        ),
      },
      {
        title: "Acceptable use",
        body: (
          <>
            <p>You may browse, learn from and link to the demo. Please do not:</p>
            <ul>
              <li>present the demo or its output as real market data, advice or a track record;</li>
              <li>use automated traffic in a way that degrades the demo for others;</li>
              <li>attempt to extract non-public infrastructure or bypass security controls;</li>
              <li>use the Stock Patterns name or marks in a way that implies a real advisory business.</li>
            </ul>
          </>
        ),
      },
      {
        title: "Market data",
        body: (
          <>
            <p>
              Company names, symbols and ISINs follow the Nifty 500 constituent list published by
              NiftyIndices.com. Daily prices and volumes are NSE end-of-day observations retrieved
              through Yahoo Finance and adjusted for splits and dividends. Data is delayed and may
              contain errors, gaps or later corrections.
            </p>
            <p>
              The analysis (bases, stages, relative strength, breadth and backtests) is original to
              this demo. The data is for study only and must not be used for research, valuation,
              trading or any decision involving money. Verify everything against the exchange.
            </p>
          </>
        ),
      },
      {
        title: "No investment advice",
        body: (
          <>
            <p>
              Nothing on this site is investment advice, a recommendation, a solicitation or a
              personalised suggestion to buy or sell any security. The stages, screens, charts and
              backtests are educational descriptions of price structure.
            </p>
            <p>
              You are solely responsible for any decision you make. Consult a qualified, registered
              professional before investing.
            </p>
          </>
        ),
      },
      {
        title: "No SEBI registration",
        body: (
          <>
            <p>
              Stock Patterns is not registered with the Securities and Exchange Board of India as an
              investment adviser, research analyst, portfolio manager or broker. It does not provide
              portfolio management, advisory or execution services.
            </p>
            <p>
              No statement on this site should be read as a claim of registration, certification or
              regulatory approval.
            </p>
          </>
        ),
      },
      {
        title: "Intellectual property",
        body: (
          <>
            <p>
              The name Stock Patterns, the interface, the written copy and the code in this build are
              original to the demo. Company names and prices are public NSE end-of-day observations;
              no exchange assets, logos or proprietary copy are used.
            </p>
            <p>
              You may quote short excerpts with a link for commentary or study. Do not republish the
              demo wholesale or present it as your own product.
            </p>
          </>
        ),
      },
      {
        title: "Availability and changes",
        body: (
          <>
            <p>
              The demo may change, break or be withdrawn at any time. Features described on marketing
              pages are illustrative; a live build may lag behind the copy.
            </p>
            <p>
              These terms may be updated as the demo changes. The date at the top of this page is the
              date of the current sample version.
            </p>
          </>
        ),
      },
      {
        title: "Disclaimers",
        body: (
          <>
            <p>
              The demo is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without
              warranties of any kind, express or implied, including merchantability, fitness for a
              particular purpose and non-infringement.
            </p>
            <p>
              Backtests are hypothetical simulations over historical NSE prices. Past or simulated
              performance does not predict future results. No representation is made that any method
              will be profitable or suitable for you.
            </p>
          </>
        ),
      },
      {
        title: "Limitation of liability",
        body: (
          <>
            <p>
              To the maximum extent permitted by law, the demo and its author are not liable for any
              indirect, incidental, special, consequential or punitive loss arising from use of the
              demo, including lost profits or data.
            </p>
            <p>
              Because the demo is free, total liability for any claim relating to it is limited to
              the amount you paid to use it — which is zero.
            </p>
          </>
        ),
      },
      {
        title: "Contact",
        body: CONTACT,
      },
    ],
  },
  privacy: {
    eyebrow: "Privacy policy",
    title: "A privacy policy for a site that keeps things local.",
    lead: "The short version: your preferences stay in your browser, and there is no analytics profile, account server or advertising tracker in this demo.",
    updated: "12 November 2026",
    sections: [
      {
        title: "The short version",
        body: (
          <>
            <p>
              Stock Patterns is a local-first demo. It stores a small amount of preference data in your
              browser and sends ordinary requests to the demo API for market data. It does not create
              a server-side profile, sell data or run advertising trackers.
            </p>
          </>
        ),
      },
      {
        title: "What stays in your browser",
        body: (
          <>
            <p>The demo stores the following in localStorage:</p>
            <ul>
              <li>your chosen theme and card-versus-list view preference;</li>
              <li>a local display name and email, if you use the demo sign-in;</li>
              <li>the list of stocks you have starred;</li>
              <li>any note text you choose to attach to a demo stock.</li>
            </ul>
            <p>
              A session flag is kept in sessionStorage so the intro splash does not repeat in the
              same tab. None of this data leaves your device through any account system. It is
              readable by this site&rsquo;s own JavaScript and is not encrypted at rest.
            </p>
          </>
        ),
      },
      {
        title: "What we do not collect",
        body: (
          <>
            <p>
              The demo does not operate an account database, a payment processor, an advertising
              network or a third-party analytics profile. It does not ask for a password, phone
              number, PAN, bank details or any real trading credential.
            </p>
            <p>
              If you type an email into the demo dialog, treat it as a local display value rather than
              a subscription.
            </p>
          </>
        ),
      },
      {
        title: "Local storage and cookies",
        body: (
          <>
            <p>
              The demo uses localStorage, not authentication cookies. There are no advertising or
              cross-site tracking cookies. Blocking site storage may reset your theme and watchlist,
              but browsing still works.
            </p>
            <p>
              Browser devtools can show every stored value under the site&rsquo;s local storage
              section.
            </p>
          </>
        ),
      },
      {
        title: "Third-party requests",
        body: (
          <>
            <p>
              The app makes requests to its own demo API for market data. The interface loads its
              three typefaces from Google Fonts, so that request is handled by Google under its own
              privacy terms. There are no social widgets, advertising pixels or external chart
              libraries.
            </p>
            <p>
              Your browser or host may still log ordinary request metadata (IP address, user agent,
              timestamp) as part of serving any website. That logging is outside the demo&rsquo;s
              application code.
            </p>
          </>
        ),
      },
      {
        title: "Retention",
        body: (
          <>
            <p>
              Local data remains until you clear it. There is no server-side retention period because
              there is no server-side profile. Clearing site data is the effective delete button.
            </p>
          </>
        ),
      },
      {
        title: "Your choices",
        body: (
          <>
            <p>You can:</p>
            <ul>
              <li>browse the entire demo without signing in;</li>
              <li>use the browser&rsquo;s site-data controls to remove local preferences;</li>
              <li>sign out from the account menu to clear the local display profile;</li>
              <li>block localStorage, with the caveat that the watchlist and theme will not persist.</li>
            </ul>
          </>
        ),
      },
      {
        title: "Security",
        body: (
          <>
            <p>
              The demo does not transmit the local profile to a backend, which removes a class of
              account risk but does not make the browser storage secret. Do not enter sensitive
              information into a demo field.
            </p>
            <p>
              This is a study, not a production service, and no security certification is claimed.
            </p>
          </>
        ),
      },
      {
        title: "Children",
        body: (
          <>
            <p>
              The demo is intended for an adult audience interested in market structure and interface
              design. It is not directed at children and does not knowingly collect personal
              information from them.
            </p>
          </>
        ),
      },
      {
        title: "Changes and contact",
        body: (
          <>
            <p>
              If the demo&rsquo;s data practices change, this page will be updated and the date at the
              top will change. For questions about this sample policy, write to{" "}
              <a href="mailto:hello@stockpatterns.demo">hello@stockpatterns.demo</a>.
            </p>
          </>
        ),
      },
    ],
  },
  refunds: {
    eyebrow: "Refunds & cancellations",
    title: "There is nothing to refund.",
    lead: "This is a free demo with no checkout. This sample policy explains why cancellation and refund questions have unusually short answers.",
    updated: "12 November 2026",
    sections: [
      {
        title: "The short version",
        body: (
          <>
            <p>
              Stock Patterns does not sell a subscription, collect a payment or store a mandate. No
              money changes hands anywhere in this build. There is therefore nothing to refund,
              cancel, pause or extend.
            </p>
          </>
        ),
      },
      {
        title: "Nothing is sold",
        body: (
          <>
            <p>
              The pricing page shows illustrative plans — a free demo, a monthly amount and a yearly
              amount. Those amounts are interface content generated for the study. They are not an
              offer, a quote or a contract.
            </p>
            <p>
              The plan buttons open a local sign-in dialog. There is no payment gateway, card field,
              UPI intent or server endpoint that could process a charge.
            </p>
          </>
        ),
      },
      {
        title: "The free demo",
        body: (
          <>
            <p>
              The demo is free and does not expire. There is no seven-day timer that silently converts
              into a paid plan, because there is no paid plan to convert to.
            </p>
          </>
        ),
      },
      {
        title: "Displayed prices",
        body: (
          <>
            <p>
              Prices are shown in Indian rupees and marked as exclusive of GST, the way a real Indian
              SaaS pricing page might present them. In this demo the totals are illustrative and must
              not be relied on as current or available pricing.
            </p>
          </>
        ),
      },
      {
        title: "If you believe you were charged",
        body: (
          <>
            <p>
              A charge cannot originate from this demo. If you see a transaction that mentions
              Stock Patterns or a similar name, it did not come from this build. Check your bank or card
              statement for the actual merchant and contact that merchant directly.
            </p>
            <p>
              For completeness: this demo has no merchant account, no payment processor relationship
              and no ability to issue a refund.
            </p>
          </>
        ),
      },
      {
        title: "Cancellations",
        body: (
          <>
            <p>
              There is no subscription to cancel and no recurring debit to stop. If you created a
              local profile, you can sign out or clear this site&rsquo;s browser storage at any time.
            </p>
          </>
        ),
      },
      {
        title: "Chargebacks",
        body: (
          <>
            <p>
              Because no payment is processed, there is no transaction to dispute through a chargeback.
              If a third party claims to sell access to this demo, that party is not authorised by the
              demo and any dispute is with them.
            </p>
          </>
        ),
      },
      {
        title: "Changes",
        body: (
          <>
            <p>
              If the demo ever adds a real paid tier, this policy will be replaced with a genuine
              refund and cancellation policy before any payment is accepted. Until then, this sample
              is the whole story.
            </p>
          </>
        ),
      },
      {
        title: "Contact",
        body: CONTACT,
      },
    ],
  },
};

const TITLES: Record<LegalKind, string> = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  refunds: "Refunds & Cancellations",
};

function isKind(kind: string): kind is LegalKind {
  return kind === "terms" || kind === "privacy" || kind === "refunds";
}

export default function Legal({ kind }: { kind: string }) {
  const k: LegalKind = isKind(kind) ? kind : "terms";
  const doc = DOCS[k];

  return (
    <div className="mk-page wrap">
      <header className="mk-legal-head">
        <div className="mk-demo-banner" role="note">
          <Info size={14} />
          <span>
            <b>Sample document for a demo — not legal advice.</b> This page exists to show how a
            short, readable policy might be structured. It is not a contract and has not been reviewed
            by a lawyer.
          </span>
        </div>
        <p className="eyebrow" style={{ marginTop: 22 }}>
          Legal · {doc.eyebrow}
        </p>
        <h1>{doc.title}</h1>
        <p className="mk-page-lead">{doc.lead}</p>
        <div className="mk-legal-meta">
          <span className="badge badge-muted">{TITLES[k]}</span>
          <span>Last updated: {doc.updated}</span>
          <span className="mk-dot-sep" />
          <span>Applies to this demo build only</span>
        </div>
      </header>

      <div className="mk-legal">
        <div className="legal-body">
          <div className="legal-callout">
            <b>Read me first:</b> Stock Patterns is an independently built demonstration of a
            stock-screening interface using publicly available NSE end-of-day data. It provides no
            investment advice, sells nothing, and is not registered with SEBI. Everything below
            describes that demonstration.
          </div>

          {doc.sections.map((s, i) => (
            <section key={s.title}>
              <h3 id={`s-${i + 1}`}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </h3>
              {s.body}
            </section>
          ))}

          <div className="legal-foot">
            <span>Last updated {doc.updated} · sample only</span>
            <span className="row" style={{ gap: 12, flexWrap: "wrap" }}>
              {k !== "terms" && <Link to="/terms">Terms</Link>}
              {k !== "privacy" && <Link to="/privacy">Privacy</Link>}
              {k !== "refunds" && <Link to="/refund-policy">Refunds</Link>}
              <Link to="/about">About</Link>
            </span>
          </div>
        </div>

        <aside className="mk-legal-toc card" aria-label="Contents">
          <b>Contents</b>
          {doc.sections.map((s, i) => (
            <a key={s.title} href={`#s-${i + 1}`}>
              {String(i + 1).padStart(2, "0")} · {s.title}
            </a>
          ))}
        </aside>
      </div>
    </div>
  );
}
