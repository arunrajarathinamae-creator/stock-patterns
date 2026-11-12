import { Link } from "react-router-dom";
import { ArrowRight, Compass, Search } from "lucide-react";
import "../styles/marketing.css";
import { useApp } from "../components/AppProvider";

const SUGGESTIONS = [
  { to: "/screens", label: "Screens" },
  { to: "/market/breadth", label: "Market breadth" },
  { to: "/market/rotation", label: "Sector rotation" },
  { to: "/indices", label: "Indices" },
  { to: "/backtest", label: "Backtest" },
  { to: "/how-it-works", label: "How it works" },
];

export default function NotFound() {
  const { setSearchOpen } = useApp();

  return (
    <div className="mk-page wrap">
      <div className="mk-404">
        <div className="mk-404-code" aria-hidden="true">
          404
        </div>
        <p className="eyebrow" style={{ marginTop: 22 }}>
          Off the chart
        </p>
        <h1>This base never formed.</h1>
        <p>
          The page you asked for is not in the demo. It may have been renamed, or the link may point
          at a route that only exists in the fiction. Try a search, or start from a screen that does
          exist.
        </p>

        <div className="mk-404-actions">
          <button className="btn btn-primary" onClick={() => setSearchOpen(true)}>
            <Search size={14} /> Search a stock
          </button>
          <Link className="btn" to="/">
            Back to the brief <ArrowRight size={13} />
          </Link>
          <Link className="btn btn-ghost" to="/screens">
            <Compass size={13} /> Browse screens
          </Link>
        </div>

        <div className="mk-404-links">
          <span>Or go somewhere useful</span>
          {SUGGESTIONS.map((s) => (
            <Link key={s.to} className="chip" to={s.to}>
              {s.label}
            </Link>
          ))}
        </div>

        <p className="xsmall faint" style={{ marginTop: 26 }}>
          Still lost? The <Link className="link" to="/how-it-works">method page</Link> explains what
          each route is meant to show.
        </p>
      </div>
    </div>
  );
}
