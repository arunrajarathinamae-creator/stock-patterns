import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { IndustryInfo } from "../../types";
import { Sparkline } from "./shared";

export function IndustryTile({ industry, rank }: { industry: IndustryInfo; rank: number }) {
  return (
    <Link to={`/industry/${industry.key}`} className="mkt-ity-tile card">
      <div className="mkt-ity-top">
        <div style={{ minWidth: 0 }}>
          <span className="mkt-ity-group">{industry.group}</span>
          <h3 className="mkt-ity-name">{industry.label}</h3>
        </div>
        <span className="mkt-ity-rank num" title="Rank by relative-strength rating">
          #{rank}
        </span>
      </div>

      <div className="mkt-ity-stats">
        <div>
          <span>Stocks</span>
          <b className="num">{industry.n}</b>
        </div>
        <div>
          <span>Median RS</span>
          <b className="num">{industry.medRs}</b>
        </div>
        <div>
          <span>% up</span>
          <b className={`num ${industry.pctUp >= 50 ? "up" : "down"}`}>{Math.round(industry.pctUp)}%</b>
        </div>
      </div>

      <div className="mkt-ity-spark">
        <Sparkline
          values={industry.trail}
          height={42}
          label={`${industry.label}: relative strength trend ending at ${industry.rs}`}
        />
      </div>

      <div className="mkt-ity-foot">
        <span className="badge badge-muted">RS {industry.rs}</span>
        {industry.leaders > 0 && <span className="badge badge-banana">{industry.leaders} leaders</span>}
        {industry.breakouts > 0 && <span className="badge badge-up">{industry.breakouts} breakouts</span>}
        <span className="grow" />
        <ChevronRight size={14} className="muted" />
      </div>
    </Link>
  );
}

export function IndustryTileSkeleton() {
  return (
    <div className="mkt-ity-tile card" aria-hidden="true">
      <div className="skel" style={{ height: 9, width: "32%", marginBottom: 8 }} />
      <div className="skel" style={{ height: 16, width: "68%", marginBottom: 14 }} />
      <div className="skel" style={{ height: 34, width: "100%", marginBottom: 12 }} />
      <div className="skel" style={{ height: 42, width: "100%", marginBottom: 12 }} />
      <div className="skel" style={{ height: 18, width: "48%" }} />
    </div>
  );
}
