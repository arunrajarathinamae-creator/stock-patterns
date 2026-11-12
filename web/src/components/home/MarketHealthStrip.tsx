import { Link } from "react-router-dom";
import { ArrowRight, Activity } from "lucide-react";
import type { Meta } from "../../types";
import { longDate } from "../../lib/api";

interface Props {
  meta: Meta | null;
  loading: boolean;
  error: string | null;
}

function regimeTone(regime: string | undefined): "up" | "warn" | "down" {
  const r = (regime ?? "").toLowerCase();
  if (r.includes("risk-on") || r.includes("up")) return "up";
  if (r.includes("risk-off") || r.includes("down")) return "down";
  return "warn";
}

export function MarketHealthStrip({ meta, loading, error }: Props) {
  if (loading) {
    return (
      <div className="mk-strip card" aria-hidden="true">
        <div className="skel" style={{ height: 12, width: 110 }} />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="mk-strip-skel">
            <div className="skel" style={{ height: 8, width: 56, marginBottom: 5 }} />
            <div className="skel" style={{ height: 14, width: 76 }} />
          </div>
        ))}
        <span className="grow" />
        <div className="skel" style={{ height: 26, width: 96, borderRadius: 999 }} />
      </div>
    );
  }

  const health = meta?.health;
  const fresh = meta?.counts?.fresh ?? health?.breaking_out;

  return (
    <Link to="/market/breadth" className="mk-strip card" aria-label="Open market breadth">
      <span className="mk-strip-brand">
        <Activity size={14} />
        <span>
          Market health
          <small>{meta ? longDate(meta.asOf) : error ? "feed unavailable" : "waiting for data"}</small>
        </span>
      </span>

      <span className="mk-strip-metrics">
        <span className="mk-strip-metric">
          <span className="mk-strip-k">Regime</span>
          <span className="mk-strip-v">
            <i className={`mk-regime-dot ${regimeTone(meta?.regime)}`} />
            {meta?.regime ? meta.regime.replace(/-/g, " ") : "—"}
          </span>
        </span>
        <span className="mk-strip-metric">
          <span className="mk-strip-k">In uptrend</span>
          <span className="mk-strip-v num">
            {health?.pct_uptrend != null ? `${health.pct_uptrend}%` : "—"}
            {health?.in_uptrend != null && health?.universe ? (
              <small>{health.in_uptrend}/{health.universe}</small>
            ) : null}
          </span>
        </span>
        <span className="mk-strip-metric">
          <span className="mk-strip-k">Leaders</span>
          <span className="mk-strip-v num">
            {health?.leaders ?? "—"}
            <small>RS 80+</small>
          </span>
        </span>
        <span className="mk-strip-metric">
          <span className="mk-strip-k">Fresh breakouts</span>
          <span className="mk-strip-v num">
            {fresh ?? "—"}
            <small>this week</small>
          </span>
        </span>
      </span>

      <span className="mk-strip-cta">
        Breadth <ArrowRight size={13} />
      </span>
    </Link>
  );
}
