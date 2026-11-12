import { ShieldAlert } from "lucide-react";
import type { StockRow } from "../../types";
import { inr } from "../../lib/api";

export interface TradePanelProps {
  row: StockRow;
}

const CAPITAL = 1_000_000;
const RISK_PCT = 1.5;

export function TradePanel({ row }: TradePanelProps) {
  const base = row.base;
  const pivot = row.pivot ?? base?.pivot ?? null;

  if (!pivot) {
    return (
      <section className="card stk-trade" aria-labelledby="trade-title">
        <div className="card-h">
          <h2 id="trade-title" className="card-title">
            The trade plan, if it triggers
          </h2>
        </div>
        <div className="card-pad">
          <p className="sub">
            There is no active pivot for {row.name} right now — the stock is not in a defined base. A
            trade plan appears here when a new base sets up.
          </p>
        </div>
      </section>
    );
  }

  const stop = base ? Math.min(pivot - 0.01, Math.max(pivot * 0.92, base.lo)) : pivot * 0.92;
  const riskPerShare = Math.max(0, pivot - stop);
  const riskBudget = (CAPITAL * RISK_PCT) / 100;
  const shares =
    riskPerShare > 0
      ? Math.min(Math.floor(riskBudget / riskPerShare), Math.floor(CAPITAL / pivot))
      : 0;
  const positionValue = shares * pivot;
  const pctCapital = (positionValue / CAPITAL) * 100;
  const stopPct = pivot > 0 ? ((stop - pivot) / pivot) * 100 : 0;

  return (
    <section className="card stk-trade" aria-labelledby="trade-title">
      <div className="card-h">
        <h2 id="trade-title" className="card-title">
          The trade plan, if it triggers
        </h2>
        <span className="badge badge-warn">
          <ShieldAlert size={11} /> Hypothetical
        </span>
      </div>
      <div className="card-pad">
        <div className="trade-grid">
          <div className="trade-cell">
            <span className="stat-label">Entry pivot</span>
            <b className="trade-value num">{inr(pivot)}</b>
            <span className="trade-sub xsmall muted">
              {base ? `Base ${base.n} · ${base.weeks}w` : "Current resistance"}
            </span>
          </div>
          <div className="trade-cell">
            <span className="stat-label">Suggested stop</span>
            <b className="trade-value num">{inr(stop)}</b>
            <span className="trade-sub xsmall muted">
              {stopPct.toFixed(1)}% · 8% or base low
            </span>
          </div>
          <div className="trade-cell">
            <span className="stat-label">Risk per share</span>
            <b className="trade-value num">{inr(riskPerShare)}</b>
            <span className="trade-sub xsmall muted">Entry minus stop</span>
          </div>
          <div className="trade-cell">
            <span className="stat-label">Position size</span>
            <b className="trade-value num">{shares.toLocaleString("en-IN")} sh</b>
            <span className="trade-sub xsmall muted">₹15,000 risk · 1.5% of ₹10L</span>
          </div>
          <div className="trade-cell">
            <span className="stat-label">Position value</span>
            <b className="trade-value num">₹{positionValue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</b>
            <span className="trade-sub xsmall muted">{pctCapital.toFixed(1)}% of the account</span>
          </div>
        </div>
        <p className="notice stk-trade-note">
          A hypothetical illustration on a ₹10,00,000 account risking{" "}
          <b className="num">₹{riskBudget.toLocaleString("en-IN")}</b> per trade. Position size is floored
          to whole shares. This is not investment advice and ignores brokerage, slippage and gaps.
        </p>
      </div>
    </section>
  );
}
