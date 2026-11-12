import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  ChevronRight,
  Pencil,
  Share2,
  Star,
} from "lucide-react";
import type { StockRow } from "../../types";
import { bandName, inr, longDate, pct } from "../../lib/api";
import { StageBadge } from "../StockCard";

export interface StockToolbarProps {
  watched: boolean;
  onWatch: () => void;
  onShare: () => void;
  onAnnouncements: () => void;
  onMovements: () => void;
}

export function StockToolbar({ watched, onWatch, onShare, onAnnouncements, onMovements }: StockToolbarProps) {
  return (
    <div className="stk-toolbar" role="region" aria-label="Stock tools">
      <div className="stk-toolbar-left">
        <Link to="/screens" className="btn btn-sm btn-ghost stk-back">
          <ArrowLeft size={14} /> Screens
        </Link>
        <span className="divider-v" />
        <Link to="/backtest" className="btn btn-sm btn-ghost stk-backtest">
          Backtest <ChevronRight size={12} />
        </Link>
        <button type="button" className="chip stk-chart-link" onClick={onMovements}>
          Chart
        </button>
        <button type="button" className="chip" onClick={onAnnouncements}>
          <Bell size={12} /> Announcements
        </button>
      </div>
      <div className="stk-toolbar-right">
        <button type="button" className="btn btn-sm" onClick={onShare} aria-label="Copy link to this stock">
          <Share2 size={13} /> <span className="hide-sm">Share</span>
        </button>
        <button
          type="button"
          className={`btn btn-sm btn-icon ${watched ? "btn-green" : ""}`}
          onClick={onWatch}
          aria-pressed={watched}
          aria-label={watched ? "Remove from watchlist" : "Add to watchlist"}
          title={watched ? "Remove from watchlist" : "Add to watchlist"}
        >
          <Star size={14} fill={watched ? "currentColor" : "none"} />
        </button>
      </div>
    </div>
  );
}

export interface StockHeaderProps {
  row: StockRow;
  watched: boolean;
  onWatch: () => void;
  onNotes: () => void;
  indices?: string[];
}

function bandLabel(band: string): string {
  return bandName(band);
}

export function StockHeader({ row, watched, onWatch, onNotes, indices }: StockHeaderProps) {
  const prevClose = row.chg > -100 ? row.price / (1 + row.chg / 100) : row.price;
  const changeAbs = row.price - prevClose;
  const changeClass = row.chg >= 0 ? "up" : "down";

  const memberships =
    indices && indices.length
      ? indices
      : row.mcap >= 200000
        ? ["Nifty 50", "Nifty 100", "Nifty 500"]
        : row.mcap >= 50000
          ? ["Nifty 100", "Nifty 500"]
          : ["Nifty 500"];

  return (
    <header className="stk-head">
      <div className="stk-head-left">
        <div className="stk-name-row">
          <h1 className="stk-name">{row.name}</h1>
          <span className="badge badge-muted mono stk-sym">{row.sym}</span>
          <span className="badge badge-line">{bandLabel(row.band)}</span>
        </div>
        <div className="stk-subline xsmall muted">
          {row.sector} · {row.industry}
        </div>
        <div className="stk-badges">
          <StageBadge stage={row.stage} base={row.base?.n} />
          {row.leader && <span className="badge badge-banana">RS leader</span>}
          {row.poweringUp && <span className="badge badge-up">Powering up</span>}
          {row.coolingOff && <span className="badge badge-down">Cooling off</span>}
          {row.inUptrend && <span className="badge badge-muted">Stage 2 uptrend</span>}
        </div>
        <div className="stk-indices xsmall" aria-label="Index memberships">
          <span className="faint">Index</span>
          {memberships.map((name) => (
            <Link key={name} to={`/indices?q=${encodeURIComponent(name)}`} className="stk-index-link">
              {name}
            </Link>
          ))}
        </div>
      </div>

      <div className="stk-head-right">
        <div className="stk-quote">
          <span className="stk-price num">{inr(row.price)}</span>
          <span className={`stk-change num ${changeClass}`}>
            {changeAbs >= 0 ? "+" : "−"}₹{Math.abs(changeAbs).toFixed(2)} ({pct(row.chg)})
          </span>
        </div>
        <div className="stk-quote-meta xsmall muted">
          <span>{longDate(row.asOf)}</span>
          {row.mcap > 0 ? (
            <>
              <span className="stk-dot" aria-hidden="true" />
              <span>
                MCap <b className="num">₹{Math.round(row.mcap).toLocaleString("en-IN")} Cr</b>
              </span>
            </>
          ) : null}
        </div>
        <div className="stk-head-actions">
          <button
            type="button"
            className={`btn btn-sm ${watched ? "btn-green" : ""}`}
            onClick={onWatch}
            aria-pressed={watched}
          >
            <Star size={14} fill={watched ? "currentColor" : "none"} />
            {watched ? "Watching" : "Watch"}
          </button>
          <button type="button" className="btn btn-sm" onClick={onNotes}>
            <Pencil size={13} /> Notes
          </button>
          <Link to="/screens" className="btn btn-sm btn-ghost hide-sm">
            More setups <ArrowUpRight size={12} />
          </Link>
        </div>
      </div>
    </header>
  );
}
