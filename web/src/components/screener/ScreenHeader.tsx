import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Search, SlidersHorizontal, X } from "lucide-react";
import { useDebounced } from "../../lib/hooks";
import { Pager, ViewToggle } from "../ui";

export interface ScreenOption {
  key: string;
  label: string;
  count?: number;
}

const SORTS = [
  { key: "rs", label: "RS rating" },
  { key: "chg", label: "Change" },
  { key: "price", label: "Price" },
  { key: "name", label: "Name" },
];

export interface ScreenHeaderProps {
  screens: ScreenOption[];
  screen: string;
  onScreen: (key: string) => void;
  filtersOpen: boolean;
  onFilters: () => void;
  activeFilters: number;
  q: string;
  onQ: (q: string) => void;
  sort: string;
  dir: "asc" | "desc";
  onSort: (s: string) => void;
  onDir: () => void;
  view: "grid" | "list";
  onView: (v: "grid" | "list") => void;
  total: number;
  page: number;
  per: number;
  onPage: (p: number) => void;
  busy?: boolean;
}

function ScreenSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  const debounced = useDebounced(text, 280);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => {
    if (debounced !== value) changeRef.current(debounced);
    // Only the debounced value should trigger a URL update; `value` is read
    // to guard against echoing a value that already came from the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return (
    <div className="scr-search">
      <Search size={14} className="scr-search-icon" aria-hidden="true" />
      <input
        type="search"
        className="input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search this screen"
        aria-label="Search within the current screen"
      />
      {text ? (
        <button
          type="button"
          className="scr-search-clear"
          onClick={() => {
            setText("");
            changeRef.current("");
          }}
          aria-label="Clear search"
        >
          <X size={13} />
        </button>
      ) : null}
    </div>
  );
}

export function ScreenHeader({
  screens,
  screen,
  onScreen,
  filtersOpen,
  onFilters,
  activeFilters,
  q,
  onQ,
  sort,
  dir,
  onSort,
  onDir,
  view,
  onView,
  total,
  page,
  per,
  onPage,
  busy,
}: ScreenHeaderProps) {
  return (
    <header className="scr-head">
      <div className="scr-top">
        <div className="scr-title-wrap">
          <span className="eyebrow">Screener</span>
          <h1 className="scr-title">Screens</h1>
        </div>
        <div className="scr-chips" role="group" aria-label="Choose a screen">
          {screens.map((s) => {
            const active = s.key === screen;
            return (
              <button
                key={s.key}
                type="button"
                className={`chip ${active ? "active" : ""}`}
                aria-pressed={active}
                onClick={() => onScreen(s.key)}
              >
                {s.label}
                {s.count ? <span className="chip-count num">{s.count}</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="scr-controls">
        <button
          type="button"
          className={`btn btn-sm scr-filters-btn ${filtersOpen ? "is-open" : ""}`}
          aria-expanded={filtersOpen}
          aria-controls="screen-filters"
          onClick={onFilters}
        >
          <SlidersHorizontal size={14} /> Filters
          {activeFilters > 0 ? <span className="scr-filter-count num">{activeFilters}</span> : null}
        </button>

        <ScreenSearch value={q} onChange={onQ} />

        <span className="grow" />

        <label className="sr-only" htmlFor="scr-sort">
          Sort by
        </label>
        <select
          id="scr-sort"
          className="select scr-sort"
          value={sort}
          onChange={(e) => onSort(e.target.value)}
        >
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              Sort: {s.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn btn-sm btn-icon"
          onClick={onDir}
          aria-label={`Sort ${dir === "asc" ? "ascending" : "descending"}; reverse order`}
          title={dir === "asc" ? "Ascending — reverse" : "Descending — reverse"}
        >
          {dir === "asc" ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
        </button>

        <ViewToggle view={view} onChange={onView} />

        <span className="scr-total xsmall muted" aria-live="polite">
          <b className="num">{busy ? "…" : total.toLocaleString("en-IN")}</b> results
        </span>
        <Pager page={page} per={per} total={total} onPage={onPage} />
      </div>
    </header>
  );
}
