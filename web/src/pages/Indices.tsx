import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { PageHead, Pager, SkeletonCards, ViewToggle } from "../components/ui";
import { ErrorState, SegTabs, readParam, writeParams } from "../components/market/shared";
import type { IndicesResponse } from "../components/market/types";
import { EmptyState, StockCard } from "../components/StockCard";
import { useFetch } from "../lib/hooks";
import { longDate } from "../lib/api";
import type { IndexInfo, ScreenerStage } from "../types";
import { indexInTab as indexMatchesTab, type IndexTab } from "../lib/market";
import "../styles/market.css";

type Exchange = "all" | "nse" | "bse";
type Kind = "all" | "broad" | "sector" | "thematic";

const STAGES: ("all" | ScreenerStage)[] = ["all", "fresh", "climbing", "forming", "played", "base"];
const STAGE_LABEL: Record<string, string> = {
  all: "All",
  fresh: "Fresh breakouts",
  climbing: "Climbing",
  forming: "Forming",
  played: "Played out",
  base: "Base",
};

const EXCHANGE_LABEL: Record<Exchange, string> = { all: "All", nse: "NSE", bse: "BSE" };
const KIND_LABEL: Record<Kind, string> = {
  all: "All types",
  broad: "Broad",
  sector: "Sector",
  thematic: "Thematic",
};

type SortKey = "rs-desc" | "rs-asc" | "chg-desc" | "chg-asc" | "name-asc";

function validExchange(v: string | null, group: string | null): Exchange {
  if (v === "nse" || v === "bse" || v === "all") return v;
  if (group === "nse" || group === "bse") return group;
  return "all";
}

function validKind(v: string | null, group: string | null): Kind {
  if (v === "broad" || v === "sector" || v === "thematic" || v === "all") return v;
  if (group === "broad" || group === "sector" || group === "thematic") return group;
  return "all";
}

function validStage(v: string | null): "all" | ScreenerStage {
  if (v && (STAGES as readonly string[]).includes(v)) return v as "all" | ScreenerStage;
  return "all";
}

function inFacet(r: IndexInfo, facet: Exchange | Kind): boolean {
  return indexMatchesTab(r, facet as IndexTab);
}

export default function Indices() {
  const [exchange, setExchange] = useState<Exchange>(() =>
    validExchange(readParam("exchange"), readParam("group")),
  );
  const [kind, setKind] = useState<Kind>(() => validKind(readParam("type"), readParam("group")));
  const [stage, setStage] = useState<"all" | ScreenerStage>(() => validStage(readParam("stage")));
  const [q, setQ] = useState(() => readParam("q") ?? "");
  const [sort, setSort] = useState<SortKey>(() => {
    const v = readParam("sort");
    return v === "rs-asc" || v === "chg-desc" || v === "chg-asc" || v === "name-asc" ? v : "rs-desc";
  });
  const [view, setView] = useState<"grid" | "list">(() => (readParam("view") === "list" ? "list" : "grid"));
  const [page, setPage] = useState(() => Math.max(1, Number(readParam("page")) || 1));
  const [showAll, setShowAll] = useState(() => readParam("show") === "all");

  const indices = useFetch<IndicesResponse>("/api/indices?group=all");
  const all = indices.data?.indices ?? [];

  const tabRows = useMemo(
    () =>
      all.filter(
        (r) =>
          (exchange === "all" || inFacet(r, exchange)) && (kind === "all" || inFacet(r, kind)),
      ),
    [all, exchange, kind],
  );

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { all: tabRows.length };
    for (const s of STAGES) if (s !== "all") counts[s] = 0;
    for (const r of tabRows) counts[r.stage] = (counts[r.stage] ?? 0) + 1;
    return counts;
  }, [tabRows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return tabRows.filter((r) => {
      if (stage !== "all" && r.stage !== stage) return false;
      if (needle && !`${r.name} ${r.sym} ${r.industry} ${r.kind}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [tabRows, stage, q]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      switch (sort) {
        case "rs-asc":
          return a.rs - b.rs;
        case "chg-desc":
          return b.chg - a.chg;
        case "chg-asc":
          return a.chg - b.chg;
        case "name-asc":
          return a.name.localeCompare(b.name);
        default:
          return b.rs - a.rs;
      }
    });
    return copy;
  }, [filtered, sort]);

  const perPage = showAll ? 40 : 12;
  const pages = Math.max(1, Math.ceil(sorted.length / perPage));
  const safePage = Math.min(page, pages);
  const pageRows = sorted.slice((safePage - 1) * perPage, safePage * perPage);

  function changeExchange(v: Exchange) {
    setExchange(v);
    setPage(1);
    writeParams({ exchange: v === "all" ? null : v, group: null });
  }

  function changeKind(v: Kind) {
    setKind(v);
    setPage(1);
    writeParams({ type: v === "all" ? null : v, group: null });
  }

  function changeStage(s: "all" | ScreenerStage) {
    setStage(s);
    setPage(1);
    writeParams({ stage: s === "all" ? null : s });
  }

  function changeView(v: "grid" | "list") {
    setView(v);
    writeParams({ view: v === "grid" ? null : v });
  }

  function changeSort(v: SortKey) {
    setSort(v);
    setPage(1);
    writeParams({ sort: v === "rs-desc" ? null : v });
  }

  function changePage(p: number) {
    setPage(p);
    writeParams({ page: p === 1 ? null : String(p) });
  }

  function resetFilters() {
    setExchange("all");
    setKind("all");
    setStage("all");
    setQ("");
    setSort("rs-desc");
    setShowAll(false);
    setPage(1);
    writeParams({ exchange: null, type: null, group: null, stage: null, q: null, sort: null, show: null, page: null, view: null });
  }

  function toggleShowAll() {
    if (showAll) {
      setShowAll(false);
      setPage(1);
      writeParams({ show: null, page: null });
      return;
    }
    setExchange("all");
    setKind("all");
    setStage("all");
    setQ("");
    setSort("rs-desc");
    setShowAll(true);
    setPage(1);
    writeParams({ exchange: null, type: null, group: null, stage: null, q: null, sort: null, show: "all", page: null });
  }

  const asOf = all[0]?.asOf ?? null;

  return (
    <div className="page wrap">
      <PageHead
        eyebrow="Market"
        title="Indices"
        lead={
          <>
            Broad-market, sector and strategy indices, screened like stocks.{" "}
            <span className="muted">
              · {all.length ? `${all.length} indices tracked` : "Loading indices…"}
            </span>
          </>
        }
        right={asOf ? <span className="badge badge-muted">As of {longDate(asOf)}</span> : undefined}
      />

      <div className="mkt-tab-scroll" style={{ display: "grid", gap: 8 }}>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <span className="xsmall muted" style={{ minWidth: 64 }}>
            Exchange
          </span>
          <SegTabs
            ariaLabel="Exchange"
            value={exchange}
            onChange={changeExchange}
            items={(["all", "nse", "bse"] as Exchange[]).map((t) => ({
              value: t,
              label: EXCHANGE_LABEL[t],
              count: all.filter((r) => t === "all" || inFacet(r, t)).length || undefined,
            }))}
          />
        </div>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <span className="xsmall muted" style={{ minWidth: 64 }}>
            Type
          </span>
          <SegTabs
            ariaLabel="Index type"
            value={kind}
            onChange={changeKind}
            items={(["all", "broad", "sector", "thematic"] as Kind[]).map((t) => ({
              value: t,
              label: KIND_LABEL[t],
              count: all.filter((r) => t === "all" || inFacet(r, t)).length || undefined,
            }))}
          />
        </div>
      </div>

      <div className="mkt-chip-row">
        <button
          type="button"
          className={`chip ${stage === "all" ? "active" : ""}`}
          onClick={() => changeStage("all")}
          aria-pressed={stage === "all"}
        >
          All {tabRows.length}
        </button>
        {STAGES.filter((s) => s !== "all").map((s) => (
          <button
            key={s}
            type="button"
            className={`chip ${stage === s ? "active" : ""}`}
            onClick={() => changeStage(s as "all" | ScreenerStage)}
            aria-pressed={stage === s}
          >
            {STAGE_LABEL[s]}
            <span className="chip-count">{stageCounts[s] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mkt-toolbar">
        <div className="mkt-search-inline mkt-search-wide">
          <Search size={14} />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
              writeParams({ q: e.target.value.trim() || null, page: null });
            }}
            placeholder="Search indices…"
            aria-label="Search indices"
          />
        </div>
        <span className="grow" />
        <label className="mkt-field">
          <span>Sort</span>
          <select
            className="select"
            value={sort}
            onChange={(e) => changeSort(e.target.value as SortKey)}
            aria-label="Sort indices"
          >
            <option value="rs-desc">RS · high to low</option>
            <option value="rs-asc">RS · low to high</option>
            <option value="chg-desc">Day % · best first</option>
            <option value="chg-asc">Day % · worst first</option>
            <option value="name-asc">Name · A to Z</option>
          </select>
        </label>
        <ViewToggle view={view} onChange={changeView} />
      </div>

      {indices.loading && <SkeletonCards n={6} />}

      {!indices.loading && indices.error && (
        <ErrorState title="Indices are unavailable" message={indices.error} onRetry={indices.reload} />
      )}

      {!indices.loading && !indices.error && indices.data && (
        <>
          <div className="mkt-result-line xsmall muted">
            <span>
              {sorted.length} {sorted.length === 1 ? "index" : "indices"}
              {exchange !== "all" ? ` · ${EXCHANGE_LABEL[exchange]}` : ""}
              {kind !== "all" ? ` · ${KIND_LABEL[kind]}` : ""}
              {stage !== "all" ? ` · ${STAGE_LABEL[stage]}` : ""}
            </span>
            {q && (
              <button type="button" className="mkt-inline-clear" onClick={() => setQ("")}>
                Clear search
              </button>
            )}
          </div>

          {sorted.length === 0 ? (
            <EmptyState title="No indices match these filters">
              Try another exchange, type or stage.{" "}
              <button type="button" className="link" onClick={resetFilters}>
                Reset all filters
              </button>
            </EmptyState>
          ) : view === "grid" ? (
            <div className="cards-grid">
              {pageRows.map((r, i) => (
                <div key={r.isin} className="mkt-index-item">
                  <div className="mkt-index-meta">
                    <span className="badge badge-muted">
                      {r.exchange ? `${r.exchange} · ` : ""}
                      {r.kind ? r.kind.replace(/^\w/, (c) => c.toUpperCase()) : "Index"}
                    </span>
                    <span className="xsmall muted">
                      {r.members ? `${r.members} constituents` : "Constituent count unavailable"}
                    </span>
                  </div>
                  <StockCard row={r} tone="index" rank={(safePage - 1) * perPage + i + 1} />
                </div>
              ))}
            </div>
          ) : (
            <div className="card mkt-index-list">
              {pageRows.map((r, i) => (
                <StockCard
                  key={r.isin}
                  row={r}
                  view="list"
                  tone="index"
                  rank={(safePage - 1) * perPage + i + 1}
                />
              ))}
            </div>
          )}

          <div className="mkt-pager-row">
            {!showAll && <Pager page={safePage} per={perPage} total={sorted.length} onPage={changePage} />}
            <span className="grow" />
            <button type="button" className="btn btn-sm" onClick={toggleShowAll}>
              {showAll ? "Show 12 per page" : `Show all ${all.length} indices`}
            </button>
          </div>

          <div className="mkt-after-grid">
            <div className="notice mkt-note">
              <span>
                Cards marked <b>Model basket</b> are equal-weighted views built from the real
                constituents; they are not official index levels. Unmarked cards use the exchange
                index level. Both use the same stage and base logic as stocks.
              </span>
            </div>
            <div className="card card-pad mkt-cmp-foot">
              <div className="xsmall muted">
                Showing {pageRows.length} of {sorted.length} · page {safePage} of {pages} ·{" "}
                <button type="button" className="link" onClick={resetFilters}>
                  reset filters
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
