import { useCallback, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Star } from "lucide-react";
import type { IndustryInfo, Meta, ScreenInfo, StocksResponse } from "../types";
import { useFetch } from "../lib/hooks";
import { qs } from "../lib/api";
import { EmptyState, StockCard } from "../components/StockCard";
import { SkeletonCards } from "../components/ui";
import { ScreenHeader, type ScreenOption } from "../components/screener/ScreenHeader";
import { FilterBar, type FilterPatch } from "../components/screener/FilterBar";
import { LearnPanel } from "../components/screener/StageTiles";
import "../styles/screener.css";

interface ScreensResponse {
  ok: boolean;
  screens: ScreenInfo[];
  house?: { screen: string; label: string; trades: number };
}

interface IndustriesResponse {
  ok: boolean;
  industries: IndustryInfo[];
}

interface AnnouncementsResponse {
  ok: boolean;
  items: { d: string; isin: string; sym: string; name: string; label: string; detail?: string; kind?: string }[];
}

const DEFAULT_SCREENS: ScreenOption[] = [
  { key: "vcp", label: "VCP" },
  { key: "forming", label: "Forming" },
  { key: "fresh", label: "Fresh breakouts" },
  { key: "climbing", label: "Climbing" },
  { key: "played", label: "Played out" },
  { key: "leaders", label: "RS leaders" },
  { key: "high52", label: "52-week high" },
  { key: "pullback", label: "Pullback" },
  { key: "squat", label: "Squats" },
  { key: "powering", label: "Powering up" },
];

const PER = 24;
const PER_ALL = 100;

const SORT_DEFAULT_DIR: Record<string, "asc" | "desc"> = {
  rs: "desc",
  chg: "desc",
  price: "desc",
  mcap: "desc",
  name: "asc",
};

export default function Screens() {
  const [params, setParams] = useSearchParams();

  const screen = params.get("screen") || "vcp";
  const sort = params.get("sort") || "rs";
  const dirParam = params.get("dir");
  const dir: "asc" | "desc" =
    dirParam === "asc" || dirParam === "desc" ? dirParam : (SORT_DEFAULT_DIR[sort] ?? "desc");
  const page = Math.max(1, Number(params.get("page") || 1) || 1);
  const per = params.get("per") === "100" ? PER_ALL : PER;
  const view: "grid" | "list" = params.get("view") === "list" ? "list" : "grid";
  const industry = params.get("industry") || "";
  const sector = params.get("sector") || "";
  const q = params.get("q") || "";
  const ann = params.get("ann") === "1";
  const band = params.get("band") || "";

  const meta = useFetch<Meta>("/api/meta");
  const screensReq = useFetch<ScreensResponse>("/api/screens");
  const industriesReq = useFetch<IndustriesResponse>("/api/industries");

  const apiScreens: ScreenInfo[] = screensReq.data?.screens ?? meta.data?.screens ?? [];
  const screenOptions: ScreenOption[] = useMemo(() => {
    return DEFAULT_SCREENS.map((d) => {
      const found = apiScreens.find((s) => s.key === d.key);
      return {
        key: d.key,
        label: d.label,
        count: found?.count ?? meta.data?.counts?.[d.key] ?? 0,
      };
    });
  }, [apiScreens, meta.data]);

  const stocksUrl = `/api/stocks${qs({
    screen,
    page,
    per,
    sort,
    dir,
    sector: sector || undefined,
    industry: industry || undefined,
    q: q || undefined,
    ann: ann ? 1 : undefined,
    band: band || undefined,
  })}`;
  const stocks = useFetch<StocksResponse>(stocksUrl);

  const panelVisible =
    screen === "vcp" && page === 1 && !sector && !industry && !q && !ann && !band;
  const feed = useFetch<StocksResponse>(
    panelVisible ? `/api/stocks${qs({ screen: "fresh", per: 4, sort: "chg", dir: "desc" })}` : null,
  );
  const news = useFetch<AnnouncementsResponse>(
    panelVisible ? `/api/announcements${qs({ limit: 4 })}` : null,
  );

  const update = useCallback(
    (patch: Record<string, string | number | null | undefined>, resetPage = true) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value === null || value === undefined || value === "") next.delete(key);
            else next.set(key, String(value));
          }
          if (resetPage) next.delete("page");
          return next;
        },
        { replace: false },
      );
    },
    [setParams],
  );

  const onScreen = (key: string) => update({ screen: key === "vcp" ? null : key });
  const onSort = (next: string) => update({ sort: next === "rs" ? null : next, dir: SORT_DEFAULT_DIR[next] ?? "desc" });
  const onDir = () => update({ dir: dir === "asc" ? "desc" : "asc" }, false);
  const onView = (next: "grid" | "list") =>
    update({ view: next === "list" ? "list" : null, per: next === "grid" ? null : per === PER_ALL ? "100" : null }, false);
  const onFilterPatch = (patch: FilterPatch) =>
    update({
      sector: patch.sector !== undefined ? patch.sector : sector,
      industry: patch.industry !== undefined ? patch.industry : industry,
      ann: patch.ann !== undefined ? patch.ann : ann ? "1" : null,
      band: patch.band !== undefined ? patch.band : band,
    });
  const onResetFilters = () => update({ sector: null, industry: null, ann: null, band: null });
  const onPage = (p: number) => update({ page: p > 1 ? p : null }, false);
  const onQ = (value: string) => update({ q: value || null });

  const activeFilters = [sector, industry, ann ? "1" : "", band].filter(Boolean).length;

  const sectorOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of stocks.data?.rows ?? []) if (r.sector) set.add(r.sector);
    for (const i of industriesReq.data?.industries ?? []) if (i.group) set.add(i.group);
    for (const s of meta.data?.sectors ?? []) if (s.group) set.add(s.group);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [meta.data, industriesReq.data, stocks.data]);

  const industryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of stocks.data?.rows ?? []) if (r.industry) set.add(r.industry);
    for (const i of industriesReq.data?.industries ?? []) if (i.label) set.add(i.label);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [industriesReq.data, stocks.data]);

  const rows = stocks.data?.rows ?? [];
  const total = stocks.data?.total ?? 0;
  const initialLoading = stocks.loading && !stocks.data;
  const label = screenOptions.find((s) => s.key === screen)?.label ?? screen;

  const listHref = useMemo(() => {
    const sp = new URLSearchParams(params);
    sp.set("view", "list");
    sp.set("per", String(PER_ALL));
    sp.delete("page");
    return `/screens?${sp.toString()}`;
  }, [params]);

  return (
    <div className="page wrap scr-page">
      <ScreenHeader
        screens={screenOptions}
        screen={screen}
        onScreen={onScreen}
        filtersOpen={params.get("filters") === "1"}
        onFilters={() => update({ filters: params.get("filters") === "1" ? null : "1" }, false)}
        activeFilters={activeFilters}
        q={q}
        onQ={onQ}
        sort={sort}
        dir={dir}
        onSort={onSort}
        onDir={onDir}
        view={view}
        onView={onView}
        total={total}
        page={page}
        per={per}
        onPage={onPage}
        busy={stocks.loading}
      />

      <FilterBar
        open={params.get("filters") === "1"}
        sectors={sectorOptions}
        industries={industryOptions}
        sector={sector}
        industry={industry}
        ann={ann}
        band={band}
        onChange={onFilterPatch}
        onReset={onResetFilters}
        activeFilters={activeFilters}
      />

      {panelVisible ? (
        <LearnPanel
          counts={meta.data?.counts ?? {}}
          screen={screen}
          onStage={(key) => {
            onScreen(key);
            window.setTimeout(() => {
              const el = document.querySelector(".scr-results");
              if (el) {
                const top = el.getBoundingClientRect().top + window.scrollY - 78;
                window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
              }
            }, 320);
          }}
          feed={feed}
          news={news}
        />
      ) : null}

      <section className="section scr-results" aria-busy={stocks.loading}>
        <div className="scr-res-bar">
          <div className="scr-res-title">
            <b>{label}</b>
            <span className="muted xsmall">
              {stocks.loading ? "Updating…" : `${total.toLocaleString("en-IN")} match${total === 1 ? "" : "es"}`}
              {[sector, industry, band].filter(Boolean).length
                ? ` · ${[sector, industry, band].filter(Boolean).join(" · ")}`
                : ""}
              {ann ? " · with announcements" : ""}
            </span>
          </div>
          {view === "grid" ? (
            <Link to={listHref} className="xsmall link">
              Open the full list <ArrowRight size={12} />
            </Link>
          ) : null}
        </div>

        {initialLoading ? (
          <SkeletonCards n={6} />
        ) : stocks.error ? (
          <div className="card empty">
            <div className="empty-title">Couldn’t load these setups</div>
            <div className="sub">{stocks.error}</div>
            <button type="button" className="btn btn-sm btn-primary" onClick={stocks.reload} style={{ marginTop: 8 }}>
              Try again
            </button>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="No stocks match this screen">
            Try a wider screen, clear the search, or reset the filters.
            {activeFilters > 0 || q ? (
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => update({ q: null, sector: null, industry: null, ann: null, band: null })}
                >
                  Clear filters
                </button>
              </div>
            ) : null}
          </EmptyState>
        ) : view === "grid" ? (
          <div className={`cards-grid ${stocks.loading ? "scr-busy" : ""}`}>
            {rows.map((row, i) => (
              <StockCard key={row.isin} row={row} rank={(page - 1) * per + i + 1} />
            ))}
          </div>
        ) : (
          <div className={`scr-list ${stocks.loading ? "scr-busy" : ""}`}>
            <div className="stock-list-head" aria-hidden="true">
              <span />
              <span>Stock</span>
              <span>Stage</span>
              <span className="stock-list-head-r">Price</span>
              <span className="stock-list-head-r">RS</span>
              <span className="stock-list-head-r">Depth</span>
              <span className="stock-list-head-r">Uptrend</span>
            </div>
            {rows.map((row, i) => (
              <StockCard key={row.isin} row={row} view="list" rank={(page - 1) * per + i + 1} />
            ))}
          </div>
        )}

        {rows.length > 0 && per < PER_ALL && (view === "grid" || per < total) ? (
          <Link to={listHref} className="btn btn-block scr-showall">
            Show all {total.toLocaleString("en-IN")} {label} results <ArrowRight size={14} />
          </Link>
        ) : null}

        <aside className="scr-watch">
          <div className="scr-watch-icon" aria-hidden="true">
            <Star size={18} fill="currentColor" />
          </div>
          <div className="grow">
            <b>Own some of these?</b>
            <p className="xsmall muted">
              See how your own watchlist measures up against today’s setups — bases, RS and breakouts
              side by side.
            </p>
          </div>
          <Link to="/watchlist" className="btn btn-green">
            Build your watchlist <ArrowRight size={14} />
          </Link>
        </aside>
      </section>
    </div>
  );
}
