import { useMemo, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHead } from "../components/ui";
import { IndustryTile, IndustryTileSkeleton } from "../components/market/IndustryTile";
import { ErrorState, readParam, writeParams } from "../components/market/shared";
import type { IndustriesResponse } from "../components/market/types";
import { EmptyState } from "../components/StockCard";
import { useFetch } from "../lib/hooks";
import type { IndustryInfo } from "../types";
import "../styles/market.css";

type SortKey = "rs" | "medRs" | "n" | "pctUp" | "breakouts";

const SORT_LABEL: Record<SortKey, string> = {
  rs: "RS rating",
  medRs: "Median RS",
  n: "Number of stocks",
  pctUp: "Percent up",
  breakouts: "Breakouts",
};

function validSort(v: string | null): SortKey {
  return v === "medRs" || v === "n" || v === "pctUp" || v === "breakouts" ? v : "rs";
}

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export default function Industry() {
  const [q, setQ] = useState(() => readParam("q") ?? "");
  const [sort, setSort] = useState<SortKey>(() => validSort(readParam("sort")));

  const industries = useFetch<IndustriesResponse>("/api/industries");
  const all = industries.data?.industries ?? [];

  const rankMap = useMemo(() => {
    const sorted = [...all].sort((a, b) => b.rs - a.rs);
    return new Map(sorted.map((r, i) => [r.key, i + 1]));
  }, [all]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((r) => `${r.label} ${r.group}`.toLowerCase().includes(needle));
  }, [all, q]);

  const sections = useMemo(() => {
    const map = new Map<string, IndustryInfo[]>();
    for (const r of filtered) {
      const list = map.get(r.group) ?? [];
      list.push(r);
      map.set(r.group, list);
    }
    const cmp = (a: IndustryInfo, b: IndustryInfo) => {
      if (sort === "medRs") return b.medRs - a.medRs;
      if (sort === "n") return b.n - a.n;
      if (sort === "pctUp") return b.pctUp - a.pctUp;
      if (sort === "breakouts") return b.breakouts - a.breakouts || b.rs - a.rs;
      return b.rs - a.rs;
    };
    return [...map.entries()]
      .map(([group, items]) => {
        const metric = (i: IndustryInfo) =>
          sort === "medRs" ? i.medRs : sort === "n" ? i.n : sort === "pctUp" ? i.pctUp : sort === "breakouts" ? i.breakouts : i.rs;
        return {
          group,
          items: [...items].sort(cmp),
          avgRs: items.reduce((s, i) => s + metric(i), 0) / Math.max(1, items.length),
        };
      })
      .sort((a, b) => b.avgRs - a.avgRs);
  }, [filtered, sort]);

  const medianRs = Math.round(median(all.map((r) => r.medRs)));
  const above70 = all.filter((r) => r.rs >= 70).length;
  const top = all.length ? [...all].sort((a, b) => b.rs - a.rs)[0] : null;
  const groupCount = new Set(all.map((r) => r.group)).size;

  function changeSort(s: SortKey) {
    setSort(s);
    writeParams({ sort: s === "rs" ? null : s });
  }

  function changeQuery(v: string) {
    setQ(v);
    writeParams({ q: v.trim() || null });
  }

  return (
    <div className="page wrap">
      <PageHead
        eyebrow="Market"
        title="Industries"
        lead={
          industries.loading ? (
            "Loading industry groups…"
          ) : (
            <>
              {all.length || "—"} industry groups inside {groupCount || "—"} sectors.{" "}
              <span className="muted">
                Median RS {medianRs} · {above70} groups rated 70 or better
                {top ? ` · top group ${top.label} (RS ${top.rs})` : ""}.
              </span>
            </>
          )
        }
        right={
          <Link to="/market/rotation" className="btn btn-sm hide-sm">
            Rotation map <ArrowUpRight size={13} />
          </Link>
        }
      />

      {all.length > 0 && (
        <div className="mkt-summary">
          <div className="mkt-summary-item card">
            <span className="mkt-summary-kicker">Groups</span>
            <b className="num">{all.length}</b>
            <span className="xsmall muted">{groupCount} sectors</span>
          </div>
          <div className="mkt-summary-item card">
            <span className="mkt-summary-kicker">Median group RS</span>
            <b className="num">{medianRs}</b>
            <span className="xsmall muted">median of medians</span>
          </div>
          <div className="mkt-summary-item card">
            <span className="mkt-summary-kicker">Rated 70+</span>
            <b className="num">{above70}</b>
            <span className="xsmall muted">
              {all.length ? `${Math.round((above70 / all.length) * 100)}% of groups` : "—"}
            </span>
          </div>
          <div className="mkt-summary-item card">
            <span className="mkt-summary-kicker">Top group</span>
            <b>{top?.label ?? "—"}</b>
            <span className="xsmall muted">{top ? `RS ${top.rs} · ${top.n} stocks` : "—"}</span>
          </div>
        </div>
      )}

      <div className="mkt-toolbar">
        <div className="mkt-search-inline mkt-search-wide">
          <Search size={14} />
          <input
            value={q}
            onChange={(e) => changeQuery(e.target.value)}
            placeholder="Search industry groups…"
            aria-label="Search industry groups"
          />
          {q && (
            <button type="button" className="mkt-icon-btn" onClick={() => changeQuery("")} aria-label="Clear search">
              <X size={13} />
            </button>
          )}
        </div>
        <span className="grow" />
        <label className="mkt-field">
          <span>Sort groups by</span>
          <select
            className="select"
            value={sort}
            onChange={(e) => changeSort(e.target.value as SortKey)}
            aria-label="Sort industry groups"
          >
            {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {industries.loading && (
        <div className="mkt-ity-grid" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, i) => (
            <IndustryTileSkeleton key={i} />
          ))}
        </div>
      )}

      {!industries.loading && industries.error && (
        <ErrorState title="Industry directory is unavailable" message={industries.error} onRetry={industries.reload} />
      )}

      {!industries.loading && !industries.error && industries.data && (
        <>
          {sections.length === 0 ? (
            <EmptyState title="No industry groups match that search">
              Try a sector name, or{" "}
              <button type="button" className="link" onClick={() => changeQuery("")}>
                clear the search
              </button>
              .
            </EmptyState>
          ) : (
            <div className="mkt-ity-sections">
              {sections.map((s) => (
                <section key={s.group} className="mkt-ity-group" aria-labelledby={`grp-${s.group}`}>
                  <div className="mkt-ity-group-h">
                    <h2 id={`grp-${s.group}`}>{s.group}</h2>
                    <span className="xsmall muted">
                      {s.items.length} {s.items.length === 1 ? "group" : "groups"} · avg{" "}
                      {sort === "n" ? "stocks" : SORT_LABEL[sort].toLowerCase()}{" "}
                      {s.avgRs.toFixed(0)}
                    </span>
                  </div>
                  <div className="mkt-ity-grid">
                    {s.items.map((r) => (
                      <IndustryTile key={r.key} industry={r} rank={rankMap.get(r.key) ?? 0} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          <div className="mkt-after-grid">
            <div className="notice mkt-note">
              <span>
                Group RS is the relative-strength rating of the median liquid member. Tiles use the
                four-point RS trail supplied by the API; a rising line with a high RS is the cleanest
                sign that a group is being accumulated.
              </span>
            </div>
            <div className="card card-pad">
              <div className="xsmall muted">
                {filtered.length} of {all.length} groups shown · sorted by {SORT_LABEL[sort].toLowerCase()} ·{" "}
                {sections.length} sector sections
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
