import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Info,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Star,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { PageHead } from "../components/ui";
import { useApp } from "../components/AppProvider";
import { StockCard, StageBadge, RsMeter } from "../components/StockCard";
import { getJSON, inr, pct, shortDate } from "../lib/api";
import { useFetch, useLocalStorage } from "../lib/hooks";
import type { StockDetail, StockRow, StocksResponse } from "../types";
import "../styles/watchlist.css";

/* ------------------------------------------------------------------ */
/* Per-stock note                                                     */
/* ------------------------------------------------------------------ */

function NoteField({ isin, name }: { isin: string; name: string }) {
  const [note, setNote] = useLocalStorage<string>(`btNote:${isin}`, "");
  const [open, setOpen] = useState(false);
  const id = `wl-note-${isin}`;
  return (
    <div className="wl-note">
      <button
        type="button"
        className={`wl-note-btn${note ? " has" : ""}`}
        aria-expanded={open}
        aria-controls={`${id}-pop`}
        onClick={() => setOpen((o) => !o)}
      >
        <Pencil size={11} /> {note ? "Note" : "Add note"}
      </button>
      {open && (
        <div className="wl-note-pop" id={`${id}-pop`}>
          <label htmlFor={`${id}-ta`} className="wl-note-label">
            Note for {name}
          </label>
          <textarea
            id={`${id}-ta`}
            className="input wl-note-ta"
            rows={3}
            maxLength={180}
            autoFocus
            value={note}
            placeholder="Why is this on your list?"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setOpen(false);
              }
            }}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="spread">
            <span className="xsmall faint">{note.length}/180 · saved on this device</span>
            <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                       */
/* ------------------------------------------------------------------ */

function ViewSeg({
  view,
  onChange,
}: {
  view: "grid" | "list";
  onChange: (v: "grid" | "list") => void;
}) {
  return (
    <div className="seg wl-seg" role="group" aria-label="Layout">
      <button
        type="button"
        className={view === "grid" ? "active" : ""}
        aria-pressed={view === "grid"}
        onClick={() => onChange("grid")}
      >
        <LayoutGrid size={12} /> Cards
      </button>
      <button
        type="button"
        className={view === "list" ? "active" : ""}
        aria-pressed={view === "list"}
        onClick={() => onChange("list")}
      >
        <List size={12} /> List
      </button>
    </div>
  );
}

function SummaryStrip({
  rows,
  watched,
  freshest,
  missing,
}: {
  rows: StockRow[];
  watched: number;
  freshest: StockRow | null;
  missing: number;
}) {
  const up = rows.filter((r) => r.inUptrend).length;
  const leaders = rows.filter((r) => r.leader).length;
  const avgRs = rows.length ? Math.round(rows.reduce((s, r) => s + r.rs, 0) / rows.length) : 0;
  return (
    <section className="card wl-summary" aria-label="Watchlist summary">
      <div className="wl-sum-item">
        <span className="wl-sum-k">Stocks</span>
        <b className="num">{rows.length}</b>
        <span className="wl-sum-s">
          {missing > 0 ? `${missing} unavailable` : `${watched} saved on this device`}
        </span>
      </div>
      <div className="wl-sum-item">
        <span className="wl-sum-k">In uptrend</span>
        <b className="num">{up}</b>
        <span className="wl-sum-s">
          {rows.length ? `${Math.round((up / rows.length) * 100)}% of the list` : "—"}
        </span>
      </div>
      <div className="wl-sum-item">
        <span className="wl-sum-k">Leaders</span>
        <b className="num">{leaders}</b>
        <span className="wl-sum-s">RS 80+ and Stage 2</span>
      </div>
      <div className="wl-sum-item">
        <span className="wl-sum-k">Average RS</span>
        <b className="num">{avgRs || "—"}</b>
        <span className="wl-sum-s">relative strength</span>
      </div>
      <div className="wl-sum-item">
        <span className="wl-sum-k">Freshest breakout</span>
        <b className="num">{freshest?.base?.out ? shortDate(freshest.base.out) : "—"}</b>
        <span className="wl-sum-s">{freshest ? freshest.sym : "none in the list"}</span>
      </div>
    </section>
  );
}

function StrengthPanel({ rows }: { rows: StockRow[] }) {
  const sectors = new Map<string, number>();
  for (const r of rows) sectors.set(r.sector, (sectors.get(r.sector) ?? 0) + 1);
  const ranked = [...sectors.entries()].sort((a, b) => b[1] - a[1]);
  const [topSector, topN] = ranked[0] ?? ["", 0];
  const concentrated = rows.length >= 3 && topN / rows.length >= 0.6;
  const inUptrend = rows.filter((r) => r.inUptrend).length;

  return (
    <section className="card wl-strength" aria-labelledby="wl-strength-title">
      <div className="wl-strength-h">
        <div>
          <h2 className="card-title" id="wl-strength-title">
            Strength vs the method
          </h2>
          <p className="xsmall muted">RS and stage for every name on your list.</p>
        </div>
        <TrendingUp size={16} className="muted" aria-hidden="true" />
      </div>

      <ul className="wl-str-list">
        {rows.map((r) => (
          <li key={r.isin}>
            <Link to={`/stock/${r.isin}`} className="wl-str">
              <span className="wl-str-top">
                <span className="wl-str-name">{r.name}</span>
                <RsMeter rs={r.rs} />
              </span>
              <span className="wl-str-meta">
                <StageBadge stage={r.stage} base={r.base?.n} />
                <span className={r.inUptrend ? "green" : "faint"}>
                  {r.inUptrend ? "Above all averages" : `vs 50DMA ${pct(r.vs50, 1)}`}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {concentrated ? (
        <div className="notice wl-conc">
          <AlertTriangle size={14} />
          <span>
            <b>
              {topN} of {rows.length}
            </b>{" "}
            names sit in {topSector}. The list is effectively one sector bet, so the strength reading
            above overstates how diversified it is.
          </span>
        </div>
      ) : (
        <div className="wl-health">
          <Check size={13} />
          <span>
            {inUptrend} of {rows.length} names are in a confirmed uptrend across {sectors.size}{" "}
            {sectors.size === 1 ? "sector" : "sectors"}.
          </span>
        </div>
      )}

      <p className="wl-strength-note">
        RS is a percentile against the whole universe. A high RS does not mean the stock is in a
        valid base — stage tells you where it is in the cycle.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state                                                        */
/* ------------------------------------------------------------------ */

function EmptyWatchlist({
  suggestions,
  loading,
  error,
  onReload,
  onAdd,
  user,
  onSignIn,
}: {
  suggestions: StockRow[];
  loading: boolean;
  error: string | null;
  onReload: () => void;
  onAdd: (isin: string) => void;
  user: unknown;
  onSignIn: () => void;
}) {
  const { setSearchOpen } = useApp();
  return (
    <section className="card wl-empty">
      <div className="wl-empty-main">
        <div className="wl-empty-icon" aria-hidden="true">
          <Star size={22} />
        </div>
        <div className="eyebrow">Watchlist</div>
        <h2 className="wl-empty-title">A short list of names worth watching</h2>
        <p className="lead wl-empty-lead">
          Save any stock from a screen and it waits here, with its base, stage and relative strength
          in one place. No portfolio, no pretend money — just the names you want to follow.
        </p>

        <button type="button" className="wl-search" onClick={() => setSearchOpen(true)}>
          <Search size={17} />
          <span>Search any stock by name or symbol…</span>
          <kbd>/</kbd>
        </button>

        <div className="wl-empty-tips">
          <span>
            <Star size={12} /> Tap the star on any card to save it
          </span>
          <span>
            <Pencil size={12} /> Keep a one-line reason on each name
          </span>
          <span>
            <Check size={12} /> Nothing here is a recommendation
          </span>
        </div>

        {!user && (
          <p className="wl-empty-auth">
            Your list lives in this browser.{" "}
            <button type="button" className="link" onClick={onSignIn}>
              Sign in
            </button>{" "}
            to carry it across devices.
          </p>
        )}
      </div>

      <aside className="wl-suggest" aria-label="Suggested stocks">
        <div className="wl-suggest-h">
          <span className="eyebrow">High RS right now</span>
          <Link to="/screens" className="xsmall link">
            Browse screens <ArrowRight size={11} />
          </Link>
        </div>

        {loading ? (
          <div className="wl-sug-skeletons" aria-hidden="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <div className="wl-sug wl-sug-skel" key={i}>
                <div className="skel" style={{ height: 14, width: "52%" }} />
                <div className="skel" style={{ height: 10, width: "34%", marginTop: 6 }} />
                <div className="skel" style={{ height: 25, marginTop: 10 }} />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="wl-sug-error">
            <span className="sub">Suggestions could not load.</span>
            <button type="button" className="btn btn-sm" onClick={onReload}>
              <RotateCw size={12} /> Retry
            </button>
          </div>
        ) : suggestions.length ? (
          <ul className="wl-sug-list">
            {suggestions.map((r) => (
              <li className="wl-sug" key={r.isin}>
                <div className="wl-sug-top">
                  <Link to={`/stock/${r.isin}`} className="wl-sug-name">
                    {r.name}
                  </Link>
                  <span className="num wl-sug-price">
                    {inr(r.price)}
                    <small className={r.chg >= 0 ? "up" : "down"}>{pct(r.chg)}</small>
                  </span>
                </div>
                <div className="wl-sug-meta">
                  <span className="bt-sym static">{r.sym}</span>
                  <RsMeter rs={r.rs} />
                  <StageBadge stage={r.stage} base={r.base?.n} />
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-green wl-sug-add"
                  onClick={() => onAdd(r.isin)}
                  aria-label={`Add ${r.name} to watchlist`}
                >
                  <Plus size={12} /> Add
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="wl-sug-error">
            <span className="sub">No suggestions available right now.</span>
            <Link to="/screens" className="btn btn-sm">
              Open screens
            </Link>
          </div>
        )}

        <p className="xsmall faint wl-sug-note">
          Ranked by relative strength, not a recommendation. Adding one builds your list.
        </p>
      </aside>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export default function Watchlist() {
  const {
    watchlist,
    toggleWatch,
    user,
    setSearchOpen,
    setAuthOpen,
    notify,
  } = useApp();
  const [view, setView] = useLocalStorage<"grid" | "list">("btWatchView", "grid");
  const [sort, setSort] = useState<"rs" | "chg" | "name">("rs");
  const [extras, setExtras] = useState<Record<string, StockRow>>({});
  const [extraStatus, setExtraStatus] = useState<"idle" | "loading" | "done">("idle");
  const attempted = useRef<Set<string>>(new Set());
  const inFlight = useRef(0);
  const watchKey = watchlist.join(",");

  const list = useFetch<StocksResponse>("/api/stocks?screen=all&per=100");
  const suggest = useFetch<StocksResponse>(
    watchlist.length === 0 ? "/api/stocks?screen=all&per=100&sort=rs&dir=desc" : null,
  );

  /* resolve saved ISINs that fall outside the first 100 rows */
  useEffect(() => {
    if (!list.data) return;
    const known = new Set(list.data.rows.map((r) => r.isin));
    const todo = watchlist.filter((isin) => !known.has(isin) && !attempted.current.has(isin));
    if (!todo.length) {
      if (inFlight.current === 0) setExtraStatus("done");
      return;
    }
    todo.forEach((isin) => attempted.current.add(isin));
    inFlight.current += todo.length;
    setExtraStatus("loading");
    Promise.allSettled(
      todo.map((isin) =>
        getJSON<StockDetail>(`/api/stock/${isin}`).then((d) => [isin, d.row] as const),
      ),
    ).then((results) => {
      const next: Record<string, StockRow> = {};
      for (const r of results) {
        if (r.status === "fulfilled") {
          const [isin, row] = r.value;
          next[isin] = row;
        }
      }
      inFlight.current = Math.max(0, inFlight.current - todo.length);
      setExtras((m) => ({ ...m, ...next }));
      if (inFlight.current === 0) setExtraStatus("done");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.data, watchKey]);

  const baseRows = list.data?.rows ?? [];
  const rows = useMemo(() => {
    const found: StockRow[] = [];
    for (const isin of watchlist) {
      const row = baseRows.find((r) => r.isin === isin) ?? extras[isin];
      if (row) found.push(row);
    }
    found.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "chg") return b.chg - a.chg;
      return b.rs - a.rs;
    });
    return found;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchKey, list.data, extras, sort]);

  const missing =
    extraStatus === "done" ? Math.max(0, watchlist.length - rows.length) : 0;
  const resolving = extraStatus === "loading";
  const loading =
    list.loading ||
    (watchlist.length > 0 && rows.length === 0 && !list.error && extraStatus !== "done");

  const freshest = useMemo(() => {
    const withOut = rows
      .filter((r) => r.base?.out)
      .sort((a, b) => (b.base?.out ?? "").localeCompare(a.base?.out ?? ""));
    return withOut[0] ?? rows.find((r) => r.stage === "fresh") ?? null;
  }, [rows]);

  const suggestions = useMemo(
    () =>
      [...(suggest.data?.rows ?? [])]
        .filter((r) => !watchlist.includes(r.isin))
        .sort((a, b) => b.rs - a.rs)
        .slice(0, 3),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [suggest.data, watchKey],
  );

  const empty = watchlist.length === 0;
  const hasRows = rows.length > 0;

  return (
    <div className="page wrap wl-page">
      <PageHead
        eyebrow="Your list"
        title={
          empty ? (
            "Watchlist"
          ) : (
            <>
              Your watchlist <span className="wl-count num">{rows.length || watchlist.length}</span>
            </>
          )
        }
        lead={
          empty
            ? "The handful of names you actually follow, kept in one place."
            : "Saved names with their base, stage and strength side by side."
        }
        right={
          empty ? undefined : (
            <>
              <button type="button" className="btn" onClick={() => setSearchOpen(true)}>
                <Search size={14} /> Add stock
              </button>
              <ViewSeg view={view} onChange={setView} />
            </>
          )
        }
      />

      {empty ? (
        <EmptyWatchlist
          suggestions={suggestions}
          loading={suggest.loading}
          error={suggest.error}
          onReload={suggest.reload}
          onAdd={toggleWatch}
          user={user}
          onSignIn={() => setAuthOpen(true)}
        />
      ) : loading ? (
        <div className="wl-loading" aria-busy="true" aria-label="Loading watchlist">
          <div className="card wl-summary">
            {Array.from({ length: 5 }).map((_, i) => (
              <div className="wl-sum-item" key={i}>
                <div className="skel" style={{ height: 9, width: 52 }} />
                <div className="skel" style={{ height: 20, width: 38, marginTop: 6 }} />
                <div className="skel" style={{ height: 8, width: 66, marginTop: 5 }} />
              </div>
            ))}
          </div>
          <div className="cards-grid">
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="card" key={i} style={{ padding: 16 }}>
                <div className="skel" style={{ height: 16, width: "55%", marginBottom: 8 }} />
                <div className="skel" style={{ height: 10, width: "35%", marginBottom: 14 }} />
                <div className="skel" style={{ height: 150 }} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {!user && (
            <div className="wl-banner">
              <Info size={14} />
              <span>
                This list is saved in this browser only.{" "}
                <button type="button" className="link" onClick={() => setAuthOpen(true)}>
                  Sign in
                </button>{" "}
                to keep it across devices.
              </span>
            </div>
          )}

          <SummaryStrip
            rows={rows}
            watched={watchlist.length}
            freshest={freshest}
            missing={missing}
          />

          <div className="wl-layout">
            <div className="wl-main">
              <div className="wl-toolbar">
                <div className="wl-toolbar-l">
                  <span className="wl-toolbar-count">
                    <b className="num">{rows.length}</b>{" "}
                    {rows.length === 1 ? "name" : "names"}
                  </span>
                  {resolving && <span className="xsmall faint">Loading saved names…</span>}
                  {missing > 0 && (
                    <span className="xsmall warn">
                      {missing} couldn&rsquo;t be loaded
                    </span>
                  )}
                </div>
                <div className="wl-toolbar-r">
                  <label htmlFor="wl-sort" className="wl-sort-label">
                    Sort
                  </label>
                  <select
                    id="wl-sort"
                    className="select wl-sort"
                    value={sort}
                    onChange={(e) => setSort(e.target.value as "rs" | "chg" | "name")}
                  >
                    <option value="rs">RS, high to low</option>
                    <option value="chg">Day change</option>
                    <option value="name">Name, A to Z</option>
                  </select>
                </div>
              </div>

              {list.error && !hasRows ? (
                <div className="card wl-error" role="alert">
                  <AlertTriangle size={20} className="wl-error-icon" />
                  <h2>Your list could not load</h2>
                  <p className="sub">
                    The stock service did not answer ({list.error}). Your saved names are still on
                    this device.
                  </p>
                  <button type="button" className="btn btn-primary" onClick={list.reload}>
                    <RotateCw size={14} /> Try again
                  </button>
                </div>
              ) : hasRows ? (
                view === "grid" ? (
                  <div className="cards-grid wl-cards">
                    {rows.map((row) => (
                      <div className="wl-card" key={row.isin}>
                        <StockCard row={row} />
                        <div className="wl-card-foot">
                          <NoteField isin={row.isin} name={row.name} />
                          <button
                            type="button"
                            className="wl-remove"
                            onClick={() => toggleWatch(row.isin)}
                            aria-label={`Remove ${row.name} from watchlist`}
                          >
                            <Trash2 size={12} /> Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="card wl-list">
                    {rows.map((row) => (
                      <div className="wl-row" key={row.isin}>
                        <Link to={`/stock/${row.isin}`} className="wl-row-main">
                          <span className="bt-sym static">{row.sym}</span>
                          <span className="wl-row-names">
                            <b>{row.name}</b>
                            <small>
                              {row.industry} · {row.sector}
                            </small>
                          </span>
                        </Link>
                        <span className="wl-row-stage">
                          <StageBadge stage={row.stage} base={row.base?.n} />
                        </span>
                        <span className="wl-row-price num">
                          <b>{inr(row.price)}</b>
                          <small className={row.chg >= 0 ? "up" : "down"}>{pct(row.chg)}</small>
                        </span>
                        <span className="wl-row-rs">
                          <RsMeter rs={row.rs} />
                        </span>
                        <span className={`wl-row-trend xsmall ${row.inUptrend ? "green" : "faint"}`}>
                          {row.inUptrend ? "Stage 2" : `${pct(row.vs50, 1)} vs 50DMA`}
                        </span>
                        <span className="wl-row-actions">
                          <NoteField isin={row.isin} name={row.name} />
                          <button
                            type="button"
                            className="wl-remove icon"
                            onClick={() => toggleWatch(row.isin)}
                            aria-label={`Remove ${row.name} from watchlist`}
                          >
                            <X size={14} />
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="card wl-norows">
                  <div className="empty-title">None of your saves are available</div>
                  <p className="sub">
                    The saved ISINs may belong to a different demo universe. Remove them and start
                    again from a screen.
                  </p>
                  <div className="row" style={{ justifyContent: "center", flexWrap: "wrap" }}>
                    <Link to="/screens" className="btn">
                      Browse screens
                    </Link>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        watchlist.forEach((isin) => toggleWatch(isin));
                        notify("Cleared unavailable names");
                      }}
                    >
                      Clear the list
                    </button>
                  </div>
                </div>
              )}

              {missing > 0 && (
                <div className="notice wl-missing">
                  <Info size={14} />
                  <span>
                    {missing} saved {missing === 1 ? "name" : "names"} could not be found in this
                    universe.{" "}
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        const known = new Set(rows.map((r) => r.isin));
                        watchlist.filter((i) => !known.has(i)).forEach((i) => toggleWatch(i));
                      }}
                    >
                      Remove the missing names
                    </button>
                    .
                  </span>
                </div>
              )}
            </div>

            {hasRows && <StrengthPanel rows={rows} />}
          </div>
        </>
      )}
    </div>
  );
}
