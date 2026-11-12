import { useEffect, useMemo, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { PageHead, Pager, SkeletonCards } from "../components/ui";
import { SectorBars } from "../components/market/SectorBars";
import {
  ErrorState,
  MomArrow,
  NoteStrip,
  PeriodTabs,
  SegTabs,
  Sparkline,
  TableSkeleton,
  WatchlistCta,
  readParam,
  writeParams,
} from "../components/market/shared";
import type { SectorsResponse } from "../components/market/types";
import { EmptyState, RsMeter, StockCard } from "../components/StockCard";
import { useFetch } from "../lib/hooks";
import { slug } from "../lib/api";
import type { StocksResponse } from "../types";
import "../styles/market.css";

const WINDOWS = ["1W", "1M", "3M", "6M", "1Y"] as const;
type Win = (typeof WINDOWS)[number];
type SortKey = "rs" | "mom" | "breakouts";

function validWindow(v: string | null): Win {
  return v && (WINDOWS as readonly string[]).includes(v) ? (v as Win) : "1M";
}

function validSort(v: string | null): SortKey {
  return v === "mom" || v === "breakouts" ? v : "rs";
}

export default function MarketSectors() {
  const [win, setWin] = useState<Win>(() => validWindow(readParam("window")));
  const [sort, setSort] = useState<SortKey>(() => validSort(readParam("sort")));
  const [selected, setSelected] = useState<string | null>(() => readParam("sector"));
  const [page, setPage] = useState(() => Math.max(1, Number(readParam("page")) || 1));

  const sectors = useFetch<SectorsResponse>(`/api/sectors?window=${encodeURIComponent(win)}`);
  const groups = sectors.data?.groups ?? [];

  const selectedGroup = useMemo(
    () => groups.find((g) => (g.key ?? slug(g.group)) === selected) ?? null,
    [groups, selected],
  );
  const sectorQuery = selectedGroup?.group ?? selected ?? "";

  const stocks = useFetch<StocksResponse>(
    selected ? `/api/stocks?sector=${encodeURIComponent(sectorQuery)}&per=24&page=${page}` : null,
  );

  const sorted = useMemo(() => {
    const copy = [...groups];
    copy.sort((a, b) => {
      if (sort === "mom") return b.mom - a.mom;
      if (sort === "breakouts") return b.breakouts - a.breakouts || b.rs - a.rs;
      return b.rs - a.rs;
    });
    return copy;
  }, [groups, sort]);

  const strongest = useMemo(
    () => (groups.length ? [...groups].sort((a, b) => b.rs - a.rs)[0] : null),
    [groups],
  );
  const weakest = useMemo(
    () => (groups.length ? [...groups].sort((a, b) => a.rs - b.rs)[0] : null),
    [groups],
  );
  const bestMom = useMemo(
    () => (groups.length ? [...groups].sort((a, b) => b.mom - a.mom)[0] : null),
    [groups],
  );

  function changeWindow(w: Win) {
    setWin(w);
    writeParams({ window: w === "1M" ? null : w });
  }

  function changeSort(s: SortKey) {
    setSort(s);
    writeParams({ sort: s === "rs" ? null : s });
  }

  function selectSector(key: string) {
    setSelected(key);
    setPage(1);
    writeParams({ sector: key, page: null });
    requestAnimationFrame(() => {
      document.getElementById("sector-stocks")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  useEffect(() => {
    if (!selected) return;
    const t = setTimeout(() => {
      document.getElementById("sector-stocks")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 180);
    return () => clearTimeout(t);
  }, [selected]);

  function clearSector() {
    setSelected(null);
    setPage(1);
    writeParams({ sector: null, page: null });
  }

  return (
    <div className="page wrap">
      <PageHead
        eyebrow="Market"
        title="Sectors"
        lead="Which parts of the market are doing the work? Rank sector groups by relative strength, momentum or fresh breakouts, then pull up the stocks inside a group."
      />

      <div className="mkt-toolbar">
        <PeriodTabs
          ariaLabel="Sector window"
          value={win}
          onChange={changeWindow}
          items={WINDOWS.map((w) => ({ value: w, label: w }))}
        />
        <span className="mkt-toolbar-divider" aria-hidden="true" />
        <span className="mkt-toolbar-label">Sort by</span>
        <SegTabs
          ariaLabel="Sort sectors"
          value={sort}
          onChange={changeSort}
          items={[
            { value: "rs", label: "RS" },
            { value: "mom", label: "Momentum" },
            { value: "breakouts", label: "Breakouts" },
          ]}
        />
        <span className="grow" />
        <span className="xsmall muted">
          {groups.length} groups · {win} window
        </span>
      </div>

      {groups.length > 0 && strongest && weakest && bestMom && (
        <div className="mkt-summary">
          <div className="mkt-summary-item card">
            <span className="mkt-summary-kicker">Strongest sector</span>
            <b>{strongest.group}</b>
            <span className="row" style={{ gap: 8 }}>
              <RsMeter rs={strongest.rs} />
              <span className={`xsmall num ${strongest.mom >= 0 ? "up" : "down"}`}>
                {strongest.mom > 0 ? "+" : ""}
                {strongest.mom} mom
              </span>
            </span>
          </div>
          <div className="mkt-summary-item card">
            <span className="mkt-summary-kicker">Weakest sector</span>
            <b>{weakest.group}</b>
            <span className="row" style={{ gap: 8 }}>
              <RsMeter rs={weakest.rs} />
              <span className={`xsmall num ${weakest.mom >= 0 ? "up" : "down"}`}>
                {weakest.mom > 0 ? "+" : ""}
                {weakest.mom} mom
              </span>
            </span>
          </div>
          <div className="mkt-summary-item card">
            <span className="mkt-summary-kicker">Fastest improving</span>
            <b>{bestMom.group}</b>
            <span className="row" style={{ gap: 8 }}>
              <MomArrow mom={bestMom.mom} />
              <span className="xsmall muted">{bestMom.n} stocks</span>
            </span>
          </div>
        </div>
      )}

      {sectors.loading && (
        <>
          <div className="card" style={{ padding: 16 }} aria-hidden="true">
            <div className="skel" style={{ height: 380 }} />
          </div>
          <div style={{ marginTop: 14 }}>
            <TableSkeleton rows={8} cols={7} />
          </div>
        </>
      )}

      {!sectors.loading && sectors.error && (
        <ErrorState title="Sector data is unavailable" message={sectors.error} onRetry={sectors.reload} />
      )}

      {!sectors.loading && !sectors.error && sectors.data && (
        <>
          {groups.length === 0 ? (
            <EmptyState title="No sectors for this window">Try another window as the data fills in.</EmptyState>
          ) : (
            <>
              <div className="card mkt-bars-card">
                <div className="mkt-card-head">
                  <div>
                    <div className="card-title">Sector relative strength</div>
                    <p className="xsmall muted" style={{ marginTop: 3 }}>
                      Bar = RS rating · triangle = momentum over {win} · click a bar or a row to see its stocks
                    </p>
                  </div>
                  <span className="badge badge-muted">{win}</span>
                </div>
                <div className="mkt-bars-wrap">
                  <SectorBars
                    groups={sorted}
                    selectedKey={selectedGroup ? (selectedGroup.key ?? selectedGroup.group) : selected}
                    onSelect={(key) => selectSector(key)}
                  />
                </div>
              </div>

              <div className="card mkt-table-card" style={{ marginTop: 14 }}>
                <div className="mkt-card-head">
                  <div>
                    <div className="card-title">Sector table</div>
                    <p className="xsmall muted" style={{ marginTop: 3 }}>
                      Sorted by {sort === "rs" ? "relative strength" : sort === "mom" ? "momentum" : "breakouts"}
                    </p>
                  </div>
                </div>
                <div className="tbl-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th scope="col">Sector</th>
                        <th scope="col">RS</th>
                        <th scope="col">Momentum</th>
                        <th className="r" scope="col">Stocks</th>
                        <th className="r" scope="col">% up</th>
                        <th className="r" scope="col">Breakouts</th>
                        <th className="r" scope="col">Leaders</th>
                        <th scope="col">Trend</th>
                        <th className="r" scope="col">
                          <span className="sr-only">Open</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sorted.map((g) => {
                        const key = g.key ?? slug(g.group);
                        const on = key === selected;
                        return (
                          <tr
                            key={g.group}
                            className={on ? "on" : ""}
                            onClick={() => selectSector(key)}
                            style={{ cursor: "pointer" }}
                          >
                            <td>
                              <button
                                type="button"
                                className="mkt-ind-link mkt-linkbtn"
                                onClick={() => selectSector(key)}
                              >
                                <b>{g.group}</b>
                                <span className="xsmall muted">{g.n} stocks</span>
                              </button>
                            </td>
                            <td>
                              <RsMeter rs={g.rs} />
                            </td>
                            <td>
                              <MomArrow mom={g.mom} />
                            </td>
                            <td className="r num">{g.n}</td>
                            <td className={`r num ${g.pctUp >= 50 ? "up" : "down"}`}>{Math.round(g.pctUp)}%</td>
                            <td className="r num">{g.breakouts}</td>
                            <td className="r num">{g.leaders}</td>
                            <td style={{ minWidth: 92 }}>
                              <Sparkline
                                values={g.trail}
                                height={26}
                                fill={false}
                                label={`${g.group} relative strength trend`}
                              />
                            </td>
                            <td className="r">
                              <button
                                type="button"
                                className="mkt-row-go"
                                onClick={() => selectSector(key)}
                                aria-label={`Show stocks in ${g.group}`}
                              >
                                <ChevronRight size={13} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="section" id="sector-stocks">
                {selected ? (
                  <>
                    <div className="section-h">
                      <div>
                        <h2 className="section-title">{selectedGroup?.group ?? sectorQuery}</h2>
                        <p className="xsmall muted">
                          {stocks.data ? `${stocks.data.total} liquid stocks` : "Loading stocks…"}
                          {selectedGroup ? ` · RS ${selectedGroup.rs} · ${selectedGroup.breakouts} breakouts` : ""}
                        </p>
                      </div>
                      <button className="btn btn-sm btn-ghost" onClick={clearSector}>
                        <X size={13} /> Clear sector
                      </button>
                    </div>

                    {stocks.loading && <SkeletonCards n={4} />}

                    {!stocks.loading && stocks.error && (
                      <ErrorState
                        title="Could not load stocks for this sector"
                        message={stocks.error}
                        onRetry={stocks.reload}
                      />
                    )}

                    {!stocks.loading && !stocks.error && stocks.data && (
                      <>
                        {stocks.data.rows.length === 0 ? (
                          <EmptyState title="No stocks in this sector">
                            The sector aggregate exists, but the stock endpoint returned no liquid names for
                            “{sectorQuery}”. Try another group.
                          </EmptyState>
                        ) : (
                          <div className="cards-grid">
                            {stocks.data.rows.map((r, i) => (
                              <StockCard
                                key={r.isin}
                                row={r}
                                rank={(page - 1) * 24 + i + 1}
                              />
                            ))}
                          </div>
                        )}
                        <div className="mkt-pager-row">
                          {stocks.data.total > 0 && (
                            <Pager
                              page={page}
                              per={stocks.data.per || 24}
                              total={stocks.data.total}
                              onPage={(p) => {
                                setPage(p);
                                writeParams({ page: p === 1 ? null : String(p) });
                              }}
                            />
                          )}
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <div className="mkt-select-hint card">
                    <div className="mkt-select-hint-title">Pick a sector to see the stocks inside</div>
                    <p className="sub">
                      Click a bar in the chart or the arrow in the table. The stock grid keeps the same
                      card view as the screener, with the base and trend marked.
                    </p>
                  </div>
                )}
              </div>

              <div className="mkt-after-grid">
                <NoteStrip>
                  A sector’s RS rating is the median RS of its liquid members. Momentum is the change in
                  that rating over the selected window. Breakouts count members clearing a base pivot.
                </NoteStrip>
                <WatchlistCta title="Save the sectors that matter">
                  Open a group, add the names you like to the watchlist, and leave the rest for later.
                </WatchlistCta>
              </div>
            </>
          )}
        </>
      )}

      {!sectors.loading && !sectors.error && groups.length === 0 && (
        <div className="mkt-after-grid">
          <WatchlistCta />
        </div>
      )}
    </div>
  );
}
