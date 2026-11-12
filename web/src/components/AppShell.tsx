import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BookOpen,
  ChevronDown,
  House,
  LineChart,
  LogOut,
  Menu,
  Moon,
  Search,
  Star,
  Sun,
  TrendingUp,
  User,
  X,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { Logo } from "./Logo";
import { SearchDialog } from "./SearchDialog";
import { AuthDialog } from "./AuthDialog";

const MARKET_LINKS = [
  { to: "/market/breadth", label: "Market breadth" },
  { to: "/market/rotation", label: "Sector rotation" },
  { to: "/market/sectors", label: "Sectors" },
  { to: "/market/compare", label: "Compare" },
];

const LEARN_LINKS = [
  { to: "/how-it-works", label: "How it works" },
  { to: "/pricing", label: "Pricing" },
  { to: "/about", label: "About us" },
];

function useOutside<T extends HTMLElement>(active: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!active) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [active, onClose]);
  return ref;
}

export function Nav() {
  const { user, setAuthOpen, signOut, theme, toggleTheme, setSearchOpen } = useApp();
  const [menu, setMenu] = useState<"market" | "learn" | "account" | null>(null);
  const [mobile, setMobile] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  const marketRef = useOutside<HTMLDivElement>(menu === "market", () => setMenu(null));
  const learnRef = useOutside<HTMLDivElement>(menu === "learn", () => setMenu(null));
  const accountRef = useOutside<HTMLDivElement>(menu === "account", () => setMenu(null));

  useEffect(() => {
    setMenu(null);
    setMobile(false);
  }, [loc.pathname]);

  const marketActive = loc.pathname.startsWith("/market") || loc.pathname.startsWith("/indices") || loc.pathname.startsWith("/industry");
  const learnActive = ["/how-it-works", "/pricing", "/about", "/resources"].includes(loc.pathname);

  return (
    <header className="nav">
      <div className="nav-in">
        <Link to="/" className="brand" aria-label="Stock Patterns home">
          <Logo size={40} />
          <span className="brand-text">
            <span className="wordmark">
              Stock <b>Patterns</b>
            </span>
            <span className="tagline">Structure before signals.</span>
          </span>
        </Link>

        <div className="nav-search">
          <button onClick={() => setSearchOpen(true)} aria-label="Search any stock">
            <Search size={15} />
            <span>Search any stock</span>
            <kbd>⌘K</kbd>
          </button>
        </div>

        <nav className="nav-tabs" aria-label="Primary">
          <NavLink to="/" end className={({ isActive }) => `nav-tab ${isActive ? "active" : ""}`}>
            <House size={15} />
            <span>Home</span>
          </NavLink>
          <NavLink to="/screens" className={({ isActive }) => `nav-tab ${isActive ? "active" : ""}`}>
            <LineChart size={15} />
            <span>Screens</span>
          </NavLink>
          <div className="nav-menu" ref={marketRef}>
            <button
              className={`nav-tab ${marketActive ? "active" : ""}`}
              onClick={() => setMenu(menu === "market" ? null : "market")}
              aria-expanded={menu === "market"}
            >
              <TrendingUp size={15} />
              <span>Market</span>
              <ChevronDown size={12} style={{ opacity: 0.6 }} />
            </button>
            {menu === "market" && (
              <div className="nav-drop">
                {MARKET_LINKS.map((l) => (
                  <Link key={l.to} to={l.to}>
                    {l.label}
                  </Link>
                ))}
                <Link to="/indices">All indices</Link>
                <Link to="/industry">Industries</Link>
              </div>
            )}
          </div>
          <NavLink to="/watchlist" className={({ isActive }) => `nav-tab ${isActive ? "active" : ""}`}>
            <Star size={15} />
            <span>Watchlist</span>
          </NavLink>
          <div className="nav-menu" ref={learnRef}>
            <button
              className={`nav-tab ${learnActive ? "active" : ""}`}
              onClick={() => setMenu(menu === "learn" ? null : "learn")}
              aria-expanded={menu === "learn"}
            >
              <BookOpen size={15} />
              <span>Learn</span>
              <ChevronDown size={12} style={{ opacity: 0.6 }} />
            </button>
            {menu === "learn" && (
              <div className="nav-drop">
                {LEARN_LINKS.map((l) => (
                  <Link key={l.to} to={l.to}>
                    {l.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </nav>

        <div className="nav-actions">
          <button
            className="btn btn-ghost btn-icon only-sm"
            onClick={() => setSearchOpen(true)}
            aria-label="Search stocks"
            title="Search"
          >
            <Search size={17} />
          </button>
          <button className="btn btn-ghost btn-icon nav-theme" onClick={toggleTheme} aria-label="Toggle theme" title="Toggle theme">
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button className="btn btn-ghost btn-icon only-sm" onClick={() => setMobile((v) => !v)} aria-label="Open menu">
            {mobile ? <X size={18} /> : <Menu size={18} />}
          </button>
          <div className="nav-menu" ref={accountRef}>
            {user ? (
              <button className="btn btn-sm hide-sm" onClick={() => setMenu(menu === "account" ? null : "account")}>
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 999,
                    background: "var(--accent-soft)",
                    color: "var(--accent-ink)",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                {user.name.split(" ")[0]}
                <ChevronDown size={12} />
              </button>
            ) : (
              <button className="btn btn-sm btn-ghost hide-sm" onClick={() => setAuthOpen(true)}>
                Sign in
              </button>
            )}
            {menu === "account" && (
              <div className="nav-drop">
                <div style={{ padding: "6px 10px 8px", borderBottom: "1px solid var(--border-soft)", marginBottom: 4 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>{user?.name}</div>
                  <div className="xsmall muted">{user?.email}</div>
                </div>
                <button onClick={() => nav("/watchlist")}>
                  <Star size={14} /> My watchlist
                </button>
                <button
                  onClick={() => {
                    signOut();
                    setMenu(null);
                  }}
                >
                  <LogOut size={14} /> Sign out
                </button>
              </div>
            )}
          </div>
          <Link to="/pricing" className="btn btn-sm btn-primary">
            Sign up free
          </Link>
        </div>
      </div>

      {mobile && (
        <div
          style={{
            position: "absolute",
            top: "var(--navh)",
            left: 0,
            right: 0,
            background: "var(--paper)",
            borderBottom: "1px solid var(--border)",
            padding: "10px 14px 16px",
            display: "grid",
            gap: 2,
            boxShadow: "var(--shadow)",
          }}
        >
          {[
            { to: "/", label: "Home" },
            { to: "/screens", label: "Screens" },
            { to: "/market/breadth", label: "Market breadth" },
            { to: "/market/rotation", label: "Sector rotation" },
            { to: "/market/sectors", label: "Sectors" },
            { to: "/market/compare", label: "Compare" },
            { to: "/indices", label: "Indices" },
            { to: "/industry", label: "Industries" },
            { to: "/backtest", label: "Backtest" },
            { to: "/watchlist", label: "Watchlist" },
            { to: "/how-it-works", label: "How it works" },
            { to: "/pricing", label: "Pricing" },
          ].map((l) => (
            <Link key={l.to} to={l.to} style={{ padding: "9px 8px", borderRadius: 7, fontSize: 14 }}>
              {l.label}
            </Link>
          ))}
          <button
            type="button"
            className="btn btn-ghost"
            style={{ marginTop: 6, justifyContent: "flex-start" }}
            onClick={toggleTheme}
          >
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            {theme === "dark" ? "Light theme" : "Dark theme"}
          </button>
          {!user && (
            <button
              className="btn btn-primary"
              style={{ marginTop: 8 }}
              onClick={() => {
                setMobile(false);
                setAuthOpen(true);
              }}
            >
              <User size={15} /> Sign in
            </button>
          )}
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap foot-in">
        <div className="foot-left">
          <b style={{ color: "var(--ink)", fontSize: 12 }}>Stock Patterns</b> is a demo stock-screening,
          charting and market-analytics platform for Indian equities. It is not investment advice, and we
          are not registered with SEBI as an investment adviser or research analyst. Backtests are
          hypothetical, and past performance does not predict future results.
          <div className="foot-credit">
            Prices: NSE end-of-day via Yahoo Finance. Constituents: NiftyIndices.com. Delayed data for
            study only — verify everything against the exchange.
          </div>
          <div className="foot-meta">A reverse-engineering study · built independently</div>
        </div>
        <nav className="foot-links" aria-label="Sections and legal">
          <Link to="/screens">Screens</Link>
          <Link to="/market/breadth">Market</Link>
          <Link to="/indices">Indices</Link>
          <Link to="/industry">Industries</Link>
          <Link to="/backtest">Backtest</Link>
          <Link to="/how-it-works">How it works</Link>
          <span className="foot-legal">
            <Link to="/about">About us</Link>
            <Link to="/about#share-note">Share a note</Link>
            <Link to="/terms">Terms of Service</Link>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/refund-policy">Refunds &amp; Cancellations</Link>
            <span className="foot-copy">© 2026 Stock Patterns demo</span>
          </span>
        </nav>
      </div>
    </footer>
  );
}

export function Splash() {
  const [show, setShow] = useState(() => {
    try {
      if (new URLSearchParams(location.search).has("nosplash")) return false;
      if (sessionStorage.getItem("btSplash")) return false;
      return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!show) return;
    try {
      sessionStorage.setItem("btSplash", "1");
    } catch {
      /* ignore */
    }
    const t = setTimeout(() => setShow(false), 1500);
    return () => clearTimeout(t);
  }, [show]);
  if (!show) return null;
  return (
    <div className="splash" aria-hidden="true">
      <div className="splash-inner">
        <Logo size={86} />
        <div className="splash-word">
          Stock <b>Patterns</b>
        </div>
        <div className="splash-line">See the structure. Size the risk.</div>
      </div>
    </div>
  );
}

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  return (
    <div
      role="status"
      style={{
        position: "fixed",
        left: "50%",
        bottom: 24,
        transform: "translateX(-50%)",
        zIndex: 120,
        background: "var(--ink)",
        color: "var(--paper)",
        padding: "9px 14px",
        borderRadius: 9,
        fontSize: 12.5,
        boxShadow: "var(--shadow-lg)",
        animation: "pop .16s ease both",
      }}
    >
      {toast}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Splash />
      <Nav />
      <main className="main" id="main">{children}</main>
      <Footer />
      <SearchDialog />
      <AuthDialog />
      <Toast />
    </div>
  );
}

