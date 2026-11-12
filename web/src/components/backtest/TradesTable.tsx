import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ArrowUpDown, ArrowUpRight, ChevronDown, ChevronUp, X } from "lucide-react";
import type { BacktestResult, SearchHit, Trade } from "../../types";
import { getJSON, inr, longDate, pct } from "../../lib/api";

type SortKey = "sym" | "base" | "entry" | "exit" | "held" | "ret" | "reason";
type Dir = "asc" | "desc";

const PAGE = 15;

function reasonClass(reason: string): string {
  const r = reason.toLowerCase();
  if (r.includes("open")) return "badge-accent";
  if (r.includes("target")) return "badge-up";
  if (r.includes("stop")) return "badge-down";
  if (r.includes("dma") || r.includes("average") || r.includes("trail")) return "badge-warn";
  return "badge-muted";
}

function heldLabel(days: number): string {
  if (days <= 0) return "same day";
  return `${days}d`;
}

function valueOf(t: Trade, key: SortKey): string | number {
  switch (key) {
    case "sym":
      return t.sym;
    case "base":
      return t.base ?? "";
    case "entry":
      return t.entryDate;
    case "exit":
      return t.exitDate ?? "";
    case "held":
      return t.held;
    case "ret":
      return t.ret;
    case "reason":
      return t.reason;
  }
}

/* ------------------------------------------------------------------ */
/* Trade drawer                                                       */
/* ------------------------------------------------------------------ */

function TradeDrawer({
  trade,
  stop,
  isin,
  onClose,
}: {
  trade: Trade;
  stop: number;
  isin: string | null | undefined;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const stopReason = trade.reason.toLowerCase().includes("stop");

  return createPortal(
    <>
      <div className="bt-drawer-scrim" onClick={onClose} aria-hidden="true" />
      <aside
        className="bt-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bt-drawer-title"
      >
        <div className="bt-drawer-h">
          <div>
            <div className="row" style={{ gap: 7 }}>
              <span className="bt-sym static">{trade.sym}</span>
              <span className={`badge ${reasonClass(trade.reason)}`}>{trade.reason}</span>
            </div>
            <h2 className="bt-drawer-title" id="bt-drawer-title">
              {trade.name}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            onClick={onClose}
            aria-label="Close trade preview"
            ref={closeRef}
          >
            <X size={17} />
          </button>
        </div>

        <div className="bt-drawer-body">
          <div className="bt-drawer-return">
            <span className="bt-drawer-return-k">Trade return</span>
            <span className={`bt-drawer-return-v num ${trade.ret >= 0 ? "up" : "down"}`}>
              {pct(trade.ret, 2)}
            </span>
            <span className="xsmall muted">
              {heldLabel(trade.held)} in the trade{stopReason ? ` · stop was ${stop}%` : ""}
            </span>
          </div>

          <dl className="bt-drawer-grid">
            <div>
              <dt>The base</dt>
              <dd>{trade.base || "—"}</dd>
            </div>
            <div>
              <dt>Entry</dt>
              <dd className="num">
                {longDate(trade.entryDate)} · {inr(trade.entryPx)}
              </dd>
            </div>
            <div>
              <dt>Exit</dt>
              <dd className="num">
                {trade.exitDate ? `${longDate(trade.exitDate)} · ${inr(trade.exitPx)}` : "Still open"}
              </dd>
            </div>
            <div>
              <dt>Held</dt>
              <dd>{heldLabel(trade.held)}</dd>
            </div>
            <div>
              <dt>Ended by</dt>
              <dd>{trade.reason}</dd>
            </div>
            <div>
              <dt>Result</dt>
              <dd className={`num ${trade.ret >= 0 ? "up" : "down"}`}>{pct(trade.ret, 2)}</dd>
            </div>
          </dl>

          <div className="bt-drawer-foot">
            {isin ? (
              <Link to={`/stock/${isin}`} className="btn btn-primary btn-block">
                See it on the chart <ArrowUpRight size={14} />
              </Link>
            ) : isin === null ? (
              <p className="bt-drawer-missing">
                The chart lookup for {trade.sym} is not available in this demo build.
              </p>
            ) : (
              <p className="bt-drawer-missing">Looking up this stock&rsquo;s chart…</p>
            )}
            <p className="xsmall muted">
              A replay of fixed rules on historical NSE prices. Past results are hypothetical.
            </p>
          </div>
        </div>
      </aside>
    </>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/* Table                                                              */
/* ------------------------------------------------------------------ */

interface Props {
  result: BacktestResult;
  stop: number;
}

export function TradesTable({ result, stop }: Props) {
  const [sort, setSort] = useState<{ key: SortKey; dir: Dir }>({ key: "entry", dir: "desc" });
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<Trade | null>(null);
  const [isinMap, setIsinMap] = useState<Record<string, string | null>>({});
  const pending = useRef<Set<string>>(new Set());
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setShowAll(false);
  }, [result]);

  const resolve = (sym: string) => {
    if (sym in isinMap || pending.current.has(sym)) return;
    pending.current.add(sym);
    getJSON<{ ok: boolean; hits: SearchHit[] }>(`/api/search?q=${encodeURIComponent(sym)}`)
      .then((r) => {
        const hit = (r.hits ?? []).find((h) => h.sym.toUpperCase() === sym.toUpperCase());
        setIsinMap((m) => ({ ...m, [sym]: hit?.isin ?? null }));
      })
      .catch(() => setIsinMap((m) => ({ ...m, [sym]: null })))
      .finally(() => pending.current.delete(sym));
  };

  const rows = useMemo(() => {
    const sorted = [...result.tradeRows];
    sorted.sort((a, b) => {
      const av = valueOf(a, sort.key);
      const bv = valueOf(b, sort.key);
      let cmp: number;
      if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
      else cmp = String(av).localeCompare(String(bv), "en", { numeric: true });
      return sort.dir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [result.tradeRows, sort]);

  const shown = showAll ? rows : rows.slice(0, PAGE);

  const toggleSort = (key: SortKey) => {
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "sym" ? "asc" : "desc" },
    );
  };

  const openTrade = (t: Trade) => {
    lastFocus.current = document.activeElement as HTMLElement | null;
    setOpen(t);
    resolve(t.sym);
  };

  const closeTrade = useCallback(() => {
    setOpen(null);
    lastFocus.current?.focus?.();
  }, []);

  const head = (key: SortKey, label: string, extra = "") => {
    const active = sort.key === key;
    return (
      <th
        className={extra}
        aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
        scope="col"
      >
        <button
          type="button"
          className={`bt-sort${active ? " on" : ""}`}
          onClick={() => toggleSort(key)}
          aria-label={`Sort by ${label}`}
        >
          {label}
          {active ? (
            sort.dir === "asc" ? (
              <ChevronUp size={11} />
            ) : (
              <ChevronDown size={11} />
            )
          ) : (
            <ArrowUpDown size={10} />
          )}
        </button>
      </th>
    );
  };

  return (
    <section className="card bt-trades" aria-labelledby="bt-trades-title">
      <div className="bt-trades-h">
        <div>
          <h2 className="card-title" id="bt-trades-title">
            The trades taken
          </h2>
          <p className="xsmall muted">
            {result.trades.toLocaleString("en-IN")} trades · tap a heading to sort · tap a trade to
            see it on the chart
          </p>
        </div>
        <span className="badge badge-muted">{result.tradeRows.length} shown in data</span>
      </div>

      {rows.length === 0 ? (
        <div className="empty" style={{ padding: "36px 20px" }}>
          <div className="empty-title">No trades in this window</div>
          <div className="sub">Try a longer period or a different screen.</div>
        </div>
      ) : (
        <>
          <div className="bt-tbl-scroll" role="region" aria-label="Backtest trades" tabIndex={0}>
            <table className="tbl bt-tbl">
              <thead>
                <tr>
                  {head("sym", "Stock")}
                  {head("base", "The base", "hide-sm")}
                  {head("entry", "Entry")}
                  {head("exit", "Exit")}
                  {head("held", "Held", "r")}
                  {head("ret", "Return", "r")}
                  {head("reason", "Ended by", "hide-sm")}
                </tr>
              </thead>
              <tbody>
                {shown.map((t, i) => {
                  const isin = t.isin ?? isinMap[t.sym];
                  return (
                    <tr
                      key={`${t.sym}-${t.entryDate}-${i}`}
                      className="bt-trade-row"
                      tabIndex={0}
                      aria-label={`Preview trade in ${t.sym}, ${pct(t.ret, 1)}`}
                      onClick={() => openTrade(t)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openTrade(t);
                        }
                      }}
                    >
                      <td>
                        <div className="bt-stock-cell">
                          <span className="bt-sym-line">
                            {isin ? (
                              <Link
                                to={`/stock/${isin}`}
                                className="bt-sym"
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`Open ${t.name} chart`}
                              >
                                {t.sym}
                              </Link>
                            ) : (
                              <button
                                type="button"
                                className="bt-sym"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openTrade(t);
                                }}
                                aria-label={`Preview ${t.sym} and find its chart`}
                              >
                                {t.sym}
                              </button>
                            )}
                            <span className="bt-stock-name">{t.name}</span>
                          </span>
                          <span className="bt-stock-sub">{t.base || "—"}</span>
                        </div>
                      </td>
                      <td className="hide-sm">
                        <span className="xsmall muted">{t.base || "—"}</span>
                      </td>
                      <td className="num nowrap">
                        <b>{longDate(t.entryDate)}</b>
                        <span className="bt-cell-sub">{inr(t.entryPx)}</span>
                      </td>
                      <td className="num nowrap">
                        {t.exitDate ? (
                          <>
                            <b>{longDate(t.exitDate)}</b>
                            <span className="bt-cell-sub">{inr(t.exitPx)}</span>
                          </>
                        ) : (
                          <span className="badge badge-accent">Open</span>
                        )}
                      </td>
                      <td className="r num nowrap">{heldLabel(t.held)}</td>
                      <td className={`r num ${t.ret >= 0 ? "up" : "down"}`}>
                        <b>{pct(t.ret, 2)}</b>
                      </td>
                      <td className="hide-sm">
                        <span className={`badge ${reasonClass(t.reason)}`}>{t.reason}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="bt-trades-foot">
            <span className="xsmall muted">
              Showing {shown.length} of {rows.length.toLocaleString("en-IN")} trades
            </span>
            {rows.length > PAGE && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowAll((v) => !v)}
                aria-expanded={showAll}
              >
                {showAll ? "Show first 15" : `Show all ${rows.length.toLocaleString("en-IN")}`}
              </button>
            )}
          </div>
        </>
      )}

      {open && (
        <TradeDrawer
          trade={open}
          stop={stop}
          isin={open.isin ?? isinMap[open.sym]}
          onClose={closeTrade}
        />
      )}
    </section>
  );
}
