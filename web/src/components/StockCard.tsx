import { Link } from "react-router-dom";
import { ArrowUpRight, Bell, LineChart as LineIcon, Pencil, Star } from "lucide-react";
import type { StockRow } from "../types";
import { useApp } from "./AppProvider";
import { MiniChart } from "./MiniChart";
import { useCardData } from "../lib/cardData";
import { bandName, compact, inr, longDate, pct, slug, weekdayDate } from "../lib/api";

const STAGE_LABEL: Record<string, string> = {
  forming: "Forming",
  fresh: "Fresh breakout",
  climbing: "Climbing",
  played: "Played out",
  base: "Base",
};

export function StageBadge({ stage, base, children }: { stage: string; base?: number; children?: React.ReactNode }) {
  return (
    <span className={`stage stage-${stage}`}>
      {children ?? STAGE_LABEL[stage] ?? stage}
      {base ? ` B${base}` : ""}
    </span>
  );
}

interface Props {
  row: StockRow;
  view?: "grid" | "list";
  rank?: number;
  tone?: "stock" | "index";
}

export function StockCard({ row, view = "grid", rank, tone = "stock" }: Props) {
  const { inWatchlist, toggleWatch, notify } = useApp();
  const card = useCardData(row.isin);
  const watched = inWatchlist(row.isin);
  const stage = row.base && row.stage !== "base" ? row.base.n : undefined;
  const href = `/stock/${row.isin}`;
  const last = row.base;
  const changeClass = row.chg >= 0 ? "up" : "down";

  if (view === "list") {
    return (
      <Link to={href} className="stock-list-row">
        <span className="stock-rank">{rank ? `#${rank}` : ""}</span>
        <span className="stock-list-main">
          <span className="stock-list-title">
            <b className="stock-name">{row.name}</b>
            <span className="badge badge-muted xsmall">{row.sym}</span>
            {row.leader && <span className="badge badge-banana">Leader</span>}
          </span>
          <span className="xsmall muted">
            {row.industry} · {row.sector}
          </span>
        </span>
        <span className="stock-list-stage">
          <StageBadge stage={row.stage} base={stage} />
        </span>
        <span className="stock-list-price num">
          <b>{inr(row.price)}</b>
          <span className={`xsmall ${changeClass}`}>{pct(row.chg)}</span>
        </span>
        <span className="stock-list-rs num xsmall muted">RS {row.rs}</span>
        <span className="stock-list-depth num xsmall muted">
          {row.base ? `depth ${row.base.depth.toFixed(0)}%` : "—"}
        </span>
        <span className="stock-list-trend xsmall faint">{row.inUptrend ? "Stage 2" : "—"}</span>
      </Link>
    );
  }

  return (
    <article className={`stock-card ${tone === "index" ? "stock-card-index" : ""}`}>
      <div className="stock-top">
        <div className="row" style={{ gap: 6 }}>
          {rank ? <span className="stock-rank">#{rank}</span> : null}
          <StageBadge stage={row.stage} base={stage} />
          {row.base && <span className="xsmall faint">{row.base.depth.toFixed(0)}% deep · {row.base.weeks}w</span>}
          {(row as StockRow & { modelBasket?: boolean }).modelBasket && (
            <span className="badge badge-muted" title="Derived from constituent prices, not an official index level">
              Model basket
            </span>
          )}
        </div>
        <Link to={href} className="stock-link xsmall">
          <LineIcon size={12} /> Tech chart <ArrowUpRight size={11} />
        </Link>
      </div>

      <div className="stock-head">
        <Link to={href} className="stock-title-wrap">
          <h3 className="stock-name">{row.name}</h3>
          {row.leader && <span className="badge badge-banana">Leader</span>}
        </Link>
        <div className="stock-price">
          <Link to={href} className="num">
            {inr(row.price)}
          </Link>
          <span className={`num xsmall ${changeClass}`}>{pct(row.chg)}</span>
        </div>
      </div>

      <div className="stock-tags">
        {tone === "index" ? (
          <span className="stock-tag">Index · {row.bases.length ? `${row.base?.weeks ?? 0}w base` : "—"}</span>
        ) : (
          <>
            <Link
              to={`/industry/${slug(row.industry)}`}
              className="stock-tag"
            >
              {row.industry}
            </Link>
            <span className="stock-tag stock-tag-plain">{row.sector}</span>
          </>
        )}
        <button
          className={`stock-star ${watched ? "on" : ""}`}
          aria-label={watched ? "Remove from watchlist" : "Add to watchlist"}
          onClick={(e) => {
            e.preventDefault();
            toggleWatch(row.isin);
          }}
        >
          <Star size={12} fill={watched ? "currentColor" : "none"} />
        </button>
        {tone === "index" ? null : <span className="band">{bandName(row.band)}</span>}
      </div>

      <div className="stock-quote xsmall">
        <span className="muted">{weekdayDate(row.asOf)}</span>
        <span className="num">
          O {inr(row.o)} H {inr(row.h)} L {inr(row.l)} C <b>{inr(row.price)}</b>
        </span>
        <span className={`num ${changeClass}`}>({pct(row.chg)})</span>
      </div>
      <div className="stock-vol xsmall">
        <span>
          Vol <b className="num">{compact(row.volume)}</b> · RS <b className="num">{row.rs}</b>
        </span>
        {row.mcap ? <span className="faint">MCap ₹{Math.round(row.mcap).toLocaleString("en-IN")} Cr</span> : null}
      </div>

      <div className="stock-chart">
        {card ? (
          card.bars.length ? (
            <MiniChart
              bars={card.bars}
              bases={card.bases}
              pivot={card.pivot}
              height={158}
              label={`${row.name} price chart`}
            />
          ) : (
            <div className="skel" style={{ height: 158 }} />
          )
        ) : (
          <div className="skel" style={{ height: 158 }} />
        )}
      </div>

      <div className="stock-foot">
        <div className="row" style={{ gap: 6 }}>
          {row.squats > 0 && (
            <span className="mini-tag" title="Low-volume shakeouts inside the base">
              ⊙ squat {row.squats > 1 ? row.squats : ""}
            </span>
          )}
          {row.announcements?.length ? (
            <span className="mini-tag" title={row.announcements.map((a) => `${a.d}: ${a.label}`).join("\n")}>
              <Bell size={11} /> {row.announcements[0].label}
            </span>
          ) : null}
          {last && last.end === null && (
            <span className="mini-tag faint">base {last.weeks}w</span>
          )}
        </div>
        <div className="row" style={{ gap: 6 }}>
          {row.earnings && <span className="mini-tag faint">Q2 earnings · {row.earnings.d.slice(8)} {month(row.earnings.d)}</span>}
          {row.poweringUp && <span className="badge badge-up">Powering up</span>}
          {row.coolingOff && <span className="badge badge-down">Cooling off</span>}
        </div>
      </div>

      <div className="stock-actions">
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => toggleWatch(row.isin)}
          title={watched ? "Remove from watchlist" : "Add to watchlist"}
        >
          <Star size={13} fill={watched ? "currentColor" : "none"} /> {watched ? "Watching" : "Watch"}
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => notify("Notes are a demo-only feature in this build")}
          title="Notes"
        >
          <Pencil size={12} /> Note
        </button>
        <span className="grow" />
        <Link to={href} className="btn btn-sm btn-ghost">
          Open <ArrowUpRight size={12} />
        </Link>
      </div>
    </article>
  );
}

function month(iso: string): string {
  const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return m[Number(iso.slice(5, 7)) - 1] ?? "";
}

export function RsMeter({ rs }: { rs: number }) {
  return (
    <span className="rs-meter" title={`Relative strength ${rs}`}>
      <i style={{ width: `${Math.max(4, rs)}%` }} />
      <b className="num">{rs}</b>
    </span>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="empty card">
      <div className="empty-title">{title}</div>
      <div className="sub">{children}</div>
    </div>
  );
}

export { longDate };
