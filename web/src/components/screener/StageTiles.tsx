import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { AsyncState } from "../../lib/hooks";
import type { StockRow, StocksResponse } from "../../types";
import { useCardData } from "../../lib/cardData";
import { inr, pct, shortDate } from "../../lib/api";

interface AnnouncementItem {
  d: string;
  isin: string;
  sym: string;
  name: string;
  label: string;
  detail?: string;
  kind?: string;
}

interface AnnouncementsResponse {
  ok: boolean;
  items: AnnouncementItem[];
}

export interface LearnPanelProps {
  counts: Record<string, number>;
  screen: string;
  onStage: (key: string) => void;
  feed: AsyncState<StocksResponse>;
  news: AsyncState<AnnouncementsResponse>;
}

const TILES = [
  {
    key: "forming",
    label: "Forming",
    desc: "Tightening bases building the right side.",
  },
  {
    key: "fresh",
    label: "Fresh breakouts",
    desc: "Out of the base in the last few sessions.",
  },
  {
    key: "climbing",
    label: "Climbing",
    desc: "Holding above the pivot, still early.",
  },
  {
    key: "played",
    label: "Played out",
    desc: "Extended moves that already paid.",
  },
];

function median(values: number[]): number | null {
  const nums = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (!nums.length) return null;
  return nums[Math.floor(nums.length / 2)];
}

function FeedRow({ row }: { row: StockRow }) {
  const card = useCardData(row.isin);
  const pivot = row.pivot ?? row.base?.pivot ?? null;
  const above = pivot && pivot > 0 ? ((row.price - pivot) / pivot) * 100 : null;

  const ratio = useMemo(() => {
    if (!card?.bars.length) return null;
    const vol = median(card.bars.slice(-21, -1).map((b) => b.v));
    if (!vol) return null;
    return row.volume / vol;
  }, [card, row.volume]);

  return (
    <Link to={`/stock/${row.isin}`} className="scr-feed-row">
      <span className="scr-feed-main">
        <span className="scr-feed-name">
          <b>{row.name}</b>
          <span className="badge badge-accent xsmall">Fresh</span>
        </span>
        <span className="scr-feed-text xsmall muted">
          {above === null ? (
            <>
              Closed <b className="num">{inr(row.price)}</b> in a fresh breakout
              {ratio ? (
                <>
                  , on <b className="num">{ratio.toFixed(1)}x</b> its 20-day median volume
                </>
              ) : null}
              .
            </>
          ) : (
            <>
              Closed <b className="num">{inr(row.price)}</b> —{" "}
              <b className="num">{Math.abs(above).toFixed(1)}%</b> {above >= 0 ? "above" : "below"} the{" "}
              <b className="num">{inr(pivot, 1)}</b> pivot
              {ratio ? (
                <>
                  , on <b className="num">{ratio.toFixed(1)}x</b> its 20-day median volume
                </>
              ) : null}
              .
            </>
          )}
        </span>
      </span>
      <span className={`num scr-feed-pct ${row.chg >= 0 ? "up" : "down"}`}>{pct(row.chg)}</span>
    </Link>
  );
}

function FeedSkeleton() {
  return (
    <div className="scr-feed-skel" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="skel" style={{ height: 48, marginBottom: 8 }} />
      ))}
    </div>
  );
}

export function LearnPanel({ counts, screen, onStage, feed, news }: LearnPanelProps) {
  const [mode, setMode] = useState<"moves" | "news">("moves");
  const rows = feed.data?.rows ?? [];
  const items = news.data?.items ?? [];

  return (
    <section className="scr-learn" aria-labelledby="learn-title">
      <div className="scr-learn-main card">
        <span className="eyebrow">The daily read</span>
        <h2 id="learn-title" className="scr-learn-title">
          See the setups before they resolve.
        </h2>
        <p className="sub scr-learn-sub">
          The whole universe is measured after every close. Only names quietly building a real base —
          or clearing one — make this list.
        </p>

        <div className="scr-tiles">
          {TILES.map((t) => {
            const active = screen === t.key;
            return (
              <button
                key={t.key}
                type="button"
                className={`scr-tile ${active ? "active" : ""}`}
                aria-pressed={active}
                onClick={() => onStage(t.key)}
              >
                <span className="scr-tile-top">
                  <span className="scr-tile-count num">
                    {typeof counts[t.key] === "number" ? counts[t.key].toLocaleString("en-IN") : "—"}
                  </span>
                  <span className="scr-tile-tap">Tap to view →</span>
                </span>
                <span className="scr-tile-label">{t.label}</span>
                <span className="scr-tile-desc">{t.desc}</span>
              </button>
            );
          })}
        </div>

        <div className="scr-learn-foot">
          <span className="xsmall muted">
            One scan, one standard — only names in a defined setup appear here.
          </span>
          <Link to="/backtest" className="btn btn-sm">
            Backtest <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      <aside className="scr-feed card" aria-labelledby="feed-title">
        <div className="scr-feed-head">
          <div>
            <h3 id="feed-title" className="scr-feed-title">
              What changed since last close
            </h3>
            <span className="xsmall faint">{mode === "moves" ? "Fresh breakouts" : "Recent filings"}</span>
          </div>
          <div className="seg" role="group" aria-label="Feed type">
            <button
              type="button"
              className={mode === "moves" ? "active" : ""}
              aria-pressed={mode === "moves"}
              onClick={() => setMode("moves")}
            >
              Stage moves
            </button>
            <button
              type="button"
              className={mode === "news" ? "active" : ""}
              aria-pressed={mode === "news"}
              onClick={() => setMode("news")}
            >
              Announcements
            </button>
          </div>
        </div>

        <div className="scr-feed-list">
          {mode === "moves" ? (
            feed.loading && !feed.data ? (
              <FeedSkeleton />
            ) : feed.error ? (
              <div className="scr-feed-empty xsmall muted">
                Couldn’t load breakouts.{" "}
                <button type="button" className="link btn-reset" onClick={feed.reload}>
                  Retry
                </button>
              </div>
            ) : rows.length === 0 ? (
              <div className="scr-feed-empty xsmall muted">No fresh breakouts yet today.</div>
            ) : (
              rows.slice(0, 4).map((r) => <FeedRow key={r.isin} row={r} />)
            )
          ) : news.loading && !news.data ? (
            <FeedSkeleton />
          ) : news.error ? (
            <div className="scr-feed-empty xsmall muted">
              Couldn’t load announcements.{" "}
              <button type="button" className="link btn-reset" onClick={news.reload}>
                Retry
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="scr-feed-empty xsmall muted">No announcements since the last close.</div>
          ) : (
            items.slice(0, 4).map((a) => (
              <Link key={`${a.isin}-${a.d}-${a.label}`} to={`/stock/${a.isin}`} className="scr-feed-row">
                <span className="scr-feed-main">
                  <span className="scr-feed-name">
                    <b>{a.name}</b>
                    <span className="badge badge-line xsmall">{a.kind ?? "news"}</span>
                  </span>
                  <span className="scr-feed-text xsmall muted">{a.label}</span>
                </span>
                <span className="xsmall faint num">{shortDate(a.d)}</span>
              </Link>
            ))
          )}
        </div>

        <div className="scr-feed-foot">
          <Link to={mode === "moves" ? "/screens?screen=fresh" : "/screens?screen=fresh&ann=1"}>
            Show the full feed →
          </Link>
        </div>
      </aside>
    </section>
  );
}
