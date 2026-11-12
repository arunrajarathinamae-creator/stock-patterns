import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import type { StockRow } from "../../types";
import { inr, pct } from "../../lib/api";
import { RsMeter, StageBadge } from "../StockCard";

export function PeersGrid({ peers }: { peers: StockRow[] }) {
  if (!peers.length) {
    return <p className="sub">No close peers are mapped for this stock yet.</p>;
  }

  return (
    <div className="peers-grid">
      {peers.slice(0, 8).map((p) => (
        <Link key={p.isin} to={`/stock/${p.isin}`} className="peer-row">
          <span className="peer-main">
            <span className="peer-name">
              <b>{p.name}</b>
              <span className="badge badge-muted xsmall mono">{p.sym}</span>
            </span>
            <span className="peer-meta xsmall muted">{p.industry}</span>
          </span>
          <span className="peer-side">
            <StageBadge stage={p.stage} base={p.base?.n} />
            <span className="peer-quote num xsmall">
              {inr(p.price)}{" "}
              <b className={p.chg >= 0 ? "up" : "down"}>{pct(p.chg)}</b>
            </span>
            <RsMeter rs={p.rs} />
          </span>
          <ArrowUpRight size={13} className="peer-go" />
        </Link>
      ))}
    </div>
  );
}
