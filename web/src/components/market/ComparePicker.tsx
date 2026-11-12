import { useEffect, useRef, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";

export interface PickerOption {
  isin: string;
  sym: string;
  name: string;
  rs?: number;
  kind?: "stock" | "index";
}

export function ComparePicker({
  selected,
  options,
  query,
  onQuery,
  onAdd,
  onRemove,
  loading = false,
  colors,
  max = 5,
  hint,
  labels,
}: {
  selected: string[];
  options: PickerOption[];
  query: string;
  onQuery: (q: string) => void;
  onAdd: (isin: string) => void;
  onRemove: (isin: string) => void;
  loading?: boolean;
  colors: string[];
  max?: number;
  hint?: string;
  labels?: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nameFor = (isin: string) => labels?.[isin] ?? options.find((o) => o.isin === isin)?.name ?? isin;

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  return (
    <div className="mkt-picker card" ref={ref}>
      <div className="mkt-picker-head">
        <div>
          <div className="mkt-picker-title">Compare stocks &amp; indices</div>
          <div className="xsmall muted">{hint ?? "Up to five names, rebased to 100 at the start of the window."}</div>
        </div>
        <span className="badge badge-muted">
          {selected.length} of {max}
        </span>
      </div>

      {selected.length > 0 && (
        <div className="mkt-picker-chips">
          {selected.map((isin, i) => (
            <span key={isin} className="mkt-pick-chip">
              <i style={{ background: colors[i % colors.length] }} />
              <span>{nameFor(isin)}</span>
              <button
                type="button"
                onClick={() => onRemove(isin)}
                aria-label={`Remove ${nameFor(isin)}`}
                title="Remove"
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="mkt-picker-search">
        <Search size={15} />
        <input
          value={query}
          onChange={(e) => {
            onQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            if (e.key === "Enter" && open && options[0] && selected.length < max && !selected.includes(options[0].isin)) {
              onAdd(options[0].isin);
              onQuery("");
            }
          }}
          placeholder={selected.length >= max ? "Compare list is full — remove a name to add another" : "Search by name, symbol or index…"}
          aria-label="Search stocks and indices to compare"
          aria-expanded={open}
          aria-controls="compare-picker-results"
          role="combobox"
          aria-autocomplete="list"
        />
        {query && (
          <button
            type="button"
            className="mkt-icon-btn"
            onClick={() => {
              onQuery("");
            }}
            aria-label="Clear search"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {open && (
        <div className="mkt-picker-drop" id="compare-picker-results" role="listbox" aria-label="Search results">
          {loading && <div className="mkt-picker-empty xsmall muted">Searching…</div>}
          {!loading && options.length === 0 && (
            <div className="mkt-picker-empty xsmall muted">
              {query.trim() ? `No matches for “${query.trim()}”.` : "Start typing to search the universe."}
            </div>
          )}
          {!loading &&
            options.map((o) => {
              const already = selected.includes(o.isin);
              const full = selected.length >= max;
              return (
                <button
                  key={o.isin}
                  type="button"
                  role="option"
                  aria-selected={already}
                  className={`mkt-picker-opt ${already ? "on" : ""}`}
                  disabled={already || full}
                  onClick={() => {
                    onAdd(o.isin);
                    onQuery("");
                  }}
                >
                  <span className="search-sym">{o.sym}</span>
                  <span className="grow" style={{ minWidth: 0 }}>
                    <span className="mkt-picker-name">{o.name}</span>
                    <span className="xsmall muted" style={{ display: "block" }}>
                      {o.kind === "index" ? "Index" : "Stock"}
                      {typeof o.rs === "number" ? ` · RS ${o.rs}` : ""}
                    </span>
                  </span>
                  {already ? (
                    <Check size={14} className="green" />
                  ) : full ? (
                    <span className="xsmall faint">Full</span>
                  ) : (
                    <Plus size={14} className="muted" />
                  )}
                </button>
              );
            })}
        </div>
      )}
    </div>
  );
}
