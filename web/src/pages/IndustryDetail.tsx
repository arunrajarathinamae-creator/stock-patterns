import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import { BackLink, PageHead, Pager, SkeletonCards, ViewToggle } from "../components/ui";
import { ErrorState, readParam, writeParams } from "../components/market/shared";
import type { IndustryDetailResponse } from "../components/market/types";
import { EmptyState, StockCard } from "../components/StockCard";
import { useFetch } from "../lib/hooks";
import { longDate } from "../lib/api";
import { subgroupAction } from "../lib/market";
import type { StockRow } from "../types";
import "../styles/market.css";

type StageKey = "all" | "fresh" | "powering" | "turning" | "cooling" | "falling";
type SortKey = "rs" | "chg" | "price" | "name" | "pivot";

const STAGE_FILTERS: { key: StageKey; label: string; test: (r: StockRow) => boolean }[] = [
  { key: "all", label: "All", test: () => true },
  { key: "fresh", label: "Fresh breakouts", test: (r) => r.stage === "fresh" },
  { key: "powering", label: "Powering up", test: (r) => r.poweringUp },
  { key: "turning", label: "Turning up", test: (r) => r.stage === "climbing" },
  { key: "cooling", label: "Cooling off", test: (r) => r.coolingOff },
  { key: "falling", label: "Falling back", test: (r) => r.stage === "played" },
];

const SORT_LABEL: Record<SortKey, string> = {
  rs: "RS · high to low",
  chg: "Day % · best first",
  price: "Price · high to low",
  name: "Name · A to Z",
  pivot: "Pivot · high to low",
};

function validStage(v: string | null): StageKey {
  return v && STAGE_FILTERS.some((s) => s.key === v) ? (v as StageKey) : "all";
}

function validSort(v: string | null): SortKey {
  return v === "chg" || v === "price" || v === "name" || v === "pivot" ? v : "rs";
}

function stateTone(state: string): string {
  if (/power|impro|turn/i.test(state)) return "badge-up";
  if (/cool|fall|weak/i.test(state)) return "badge-down";
  return "badge-muted";
}

export default function IndustryDetail() {
  const navigate = useNavigate();
  const { key = "" } = useParams();
  const detail = useFetch<IndustryDetailResponse>(
    key ? `/api/industry/${encodeURIComponent(key)}` : null,
  );

  const [q, setQ] = useState(() => readParam("q") ?? "");
  const [subgroup, setSubgroup] = useState(() => readParam("subgroup") ?? "");
  const [stage, setStage] = useState<StageKey>(() => validStage(readParam("stage")));
  const [sort, setSort] = useState<SortKey>(() => validSort(readParam("sort")));
  const [view, setView] = useState<"grid" | "list">(() => (readParam("view") === "list" ? "list" : "grid"));
  const [page, setPage] = useState(() => Math.max(1, Number(readParam("page")) || 1));
  const prevKey = useRef(key);

  useEffect(() => {
    if (prevKey.current === key) return;
    prevKey.current = key;
    setQ("");
    setSubgroup("");
    setStage("all");
    setSort("rs");
    setView("grid");
    setPage(1);
    writeParams({ q: null, subgroup: null, stage: null, sort: null, view: null, page: null });
  }, [key]);

  const data = detail.data;
  const groupRows = data?.rows ?? [];

  const subgroupRows = useMemo(
    () => (subgroup ? groupRows.filter((r) => r.industry === subgroup || r.sector === subgroup) : groupRows),
    [groupRows, subgroup],
  );

  const searched = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return subgroupRows;
    return subgroupRows.filter((r) => `${r.name} ${r.sym}`.toLowerCase().includes(needle));
  }, [subgroupRows, q]);

  const stageCounts = useMemo(() => {
    const counts: Record<StageKey, number> = {
      all: searched.length,
      fresh: 0,
      powering: 0,
      turning: 0,
      cooling: 0,
      falling: 0,
    };
    for (const f of STAGE_FILTERS) {
      if (f.key === "all") continue;
      counts[f.key] = searched.filter(f.test).length;
    }
    return counts;
  }, [searched]);

  const filtered = useMemo(() => {
    const test = STAGE_FILTERS.find((s) => s.key === stage)?.test ?? (() => true);
    return searched.filter(test);
  }, [searched, stage]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      switch (sort) {
        case "chg":
          return b.chg - a.chg;
        case "price":
          return b.price - a.price;
        case "name":
          return a.name.localeCompare(b.name);
        case "pivot":
          return (b.pivot ?? b.base?.pivot ?? 0) - (a.pivot ?? a.base?.pivot ?? 0);
        default:
          return b.rs - a.rs;
      }
    });
    return copy;
  }, [filtered, sort]);

  const rankMap = useMemo(() => {
    const sortedByRs = [...groupRows].sort((a, b) => b.rs - a.rs);
    return new Map(sortedByRs.map((r, i) => [r.isin, i + 1]));
  }, [groupRows]);

  const per = 24;
  const pages = Math.max(1, Math.ceil(sorted.length / per));
  const safePage = Math.min(page, pages);
  const pageRows = sorted.slice((safePage - 1) * per, safePage * per);

  function resetFilters() {
    setQ("");
    setSubgroup("");
    setStage("all");
    setSort("rs");
    setPage(1);
    writeParams({ q: null, subgroup: null, stage: null, sort: null, page: null });
  }

  /* ---------------- states ---------------- */
  if (detail.loading) {
    return (
      <div className="page wrap">
        <div className="skel" style={{ height: 12, width: 110, marginBottom: 14 }} />
        <div className="skel" style={{ height: 28, width: "42%", marginBottom: 10 }} />
        <div className="skel" style={{ height: 11, width: "58%", marginBottom: 22 }} />
        <SkeletonCards n={6} />
      </div>
    );
  }

  if (!data?.industry || detail.error) {
    return (
      <div className="page wrap">
        <BackLink to="/industry">All industries</BackLink>
        <PageHead
          eyebrow="Industries"
          title="Industry not found"
          lead="That group key is not in the directory."
        />
        <EmptyState title="We couldn’t open this industry group">
          The group may have been renamed, or the API returned an error.{" "}
          <Link to="/industry" className="link">
            Browse all industries
          </Link>
          .
        </EmptyState>
        <div style={{ marginTop: 14 }}>
          <ErrorState
            title="Could not load industry detail"
            message={detail.error ?? "The industry payload was empty."}
            onRetry={detail.reload}
          />
        </div>
      </div>
    );
  }

  const industry = data.industry;
  const state = industry.state || (groupRows.some((r) => r.poweringUp) ? "Powering up" : "Steady");

  return (
    <div className="page wrap">
      <BackLink to="/industry">All industries</BackLink>

      <PageHead
        eyebrow={industry.group}
        title={industry.label}
        lead={
          <>
            <b>{industry.n}</b> liquid names · ranked <b>#{industry.rank}</b> of {industry.of} industries
            by RS rating.{" "}
            <span className="muted">
              Group RS {industry.rs}
              {groupRows[0] ? ` · as of ${longDate(groupRows[0].asOf)}` : ""}
            </span>
          </>
        }
        right={
          <div className="row" style={{ gap: 8 }}>
            <span className={`badge ${stateTone(state)}`}>{state}</span>
            <Link to="/market/rotation" className="btn btn-sm hide-sm">
              Rotation map
            </Link>
          </div>
        }
      />

      <div className="mkt-chip-row" role="group" aria-label="Stage filters">
        {STAGE_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`chip ${stage === f.key ? "active" : ""}`}
            aria-pressed={stage === f.key}
            onClick={() => {
              setStage(f.key);
              setPage(1);
              writeParams({ stage: f.key === "all" ? null : f.key });
            }}
          >
            {f.label}
            <span className="chip-count">{stageCounts[f.key]}</span>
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
              writeParams({ q: e.target.value.trim() || null });
            }}
            placeholder="Search this industry…"
            aria-label="Search within this industry"
          />
          {q && (
            <button
              type="button"
              className="mkt-icon-btn"
              onClick={() => {
                setQ("");
                writeParams({ q: null });
              }}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <label className="mkt-field">
          <span>{data.kind === "sector" ? "Industry" : "Related industry"}</span>
          <select
            className="select"
            value={subgroup}
            onChange={(e) => {
              const action = subgroupAction({
                kind: data.kind,
                value: e.target.value,
                currentLabel: data.industry.label,
                sector: data.industry.group,
              });
              if (action.type === "navigate") {
                navigate(action.to);
                return;
              }
              setSubgroup(action.value);
              setPage(1);
              writeParams({ subgroup: action.value || null });
            }}
            aria-label="Filter by sub-group"
          >
            <option value="">{data.kind === "sector" ? "All industries" : "This industry only"}</option>
            {(data.subgroups ?? []).map((s) => (
              <option key={s.label} value={s.label}>
                {s.label} ({s.n})
              </option>
            ))}
          </select>
        </label>

        <label className="mkt-field">
          <span>Universe</span>
          <select className="select" value="liquid" aria-label="Universe" onChange={() => undefined}>
            <option value="liquid">Liquid universe</option>
          </select>
        </label>

        <label className="mkt-field">
          <span>Sort</span>
          <select
            className="select"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as SortKey);
              setPage(1);
              writeParams({ sort: e.target.value === "rs" ? null : e.target.value });
            }}
            aria-label="Sort stocks"
          >
            {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABEL[k]}
              </option>
            ))}
          </select>
        </label>

        <ViewToggle
          view={view}
          onChange={(v) => {
            setView(v);
            writeParams({ view: v === "grid" ? null : v });
          }}
        />
      </div>

      <div className="mkt-result-line xsmall muted">
        <span>
          {sorted.length} of {groupRows.length} names
          {subgroup ? ` · ${subgroup}` : ""}
          {stage !== "all" ? ` · ${STAGE_FILTERS.find((s) => s.key === stage)?.label}` : ""}
          {q ? ` · “${q}”` : ""}
        </span>
        {(q || subgroup || stage !== "all") && (
          <button type="button" className="mkt-inline-clear" onClick={resetFilters}>
            Reset filters
          </button>
        )}
      </div>

      {sorted.length === 0 ? (
        <EmptyState title="No stocks match these filters">
          There are {groupRows.length} names in this group.{" "}
          <button type="button" className="link" onClick={resetFilters}>
            Clear the filters
          </button>{" "}
          to see them all.
        </EmptyState>
      ) : view === "grid" ? (
        <div className="cards-grid">
          {pageRows.map((r, i) => (
            <StockCard key={r.isin} row={r} rank={rankMap.get(r.isin)} />
          ))}
        </div>
      ) : (
        <div className="card mkt-index-list">
          {pageRows.map((r) => (
            <StockCard key={r.isin} row={r} view="list" rank={rankMap.get(r.isin)} />
          ))}
        </div>
      )}

      {sorted.length > 0 && (
        <div className="mkt-pager-row">
          <Pager page={safePage} per={per} total={sorted.length} onPage={(p) => {
            setPage(p);
            writeParams({ page: p === 1 ? null : String(p) });
          }} />
          <span className="grow" />
          <span className="xsmall muted">
            Page {safePage} of {pages}
          </span>
        </div>
      )}

      <div className="mkt-after-grid">
        <div className="notice mkt-note">
          <span>
            Counts are scoped to this industry and update as you search. “Powering up” and “cooling
            off” are momentum flags; “turning up” groups climbing names and “falling back” groups
            played-out bases.
          </span>
        </div>
        <div className="card card-pad">
          <div className="xsmall muted">
            Group RS {industry.rs} · rank #{industry.rank} of {industry.of} ·{" "}
            <Link to="/market/sectors" className="link">
              sector view
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
