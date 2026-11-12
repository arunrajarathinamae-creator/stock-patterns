import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getJSON } from "../lib/api";
import type { SearchHit } from "../types";
import { useApp } from "./AppProvider";
import { useDebounced } from "../lib/hooks";
import { inr, pct } from "../lib/api";

export function SearchDialog() {
  const { searchOpen, setSearchOpen } = useApp();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 180);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!searchOpen) return;
    setQ("");
    setHits([]);
    setIdx(0);
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    let alive = true;
    setBusy(true);
    getJSON<{ ok: boolean; hits: SearchHit[] }>(`/api/search?q=${encodeURIComponent(dq)}`)
      .then((r) => {
        if (!alive) return;
        setHits(r.hits ?? []);
        setIdx(0);
      })
      .catch(() => alive && setHits([]))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [dq, searchOpen]);

  if (!searchOpen) return null;

  const go = (h: SearchHit) => {
    setSearchOpen(false);
    navigate(`/stock/${h.isin}`);
  };

  return (
    <>
      <div className="scrim" aria-hidden="true" onClick={() => setSearchOpen(false)} />
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Search stocks"
        onKeyDown={(e) => {
          if (e.key === "Escape") setSearchOpen(false);
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setIdx((i) => Math.min(hits.length - 1, i + 1));
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setIdx((i) => Math.max(0, i - 1));
          }
          if (e.key === "Enter" && hits[idx]) go(hits[idx]);
        }}
      >
        <div className="search-top">
          <Search size={18} className="faint" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search any stock — name or symbol"
            aria-label="Search any stock"
          />
          <button className="btn btn-ghost btn-icon" onClick={() => setSearchOpen(false)} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="search-list">
          {!busy && q.trim() === "" && hits.length > 0 && (
            <div className="xsmall muted" style={{ padding: "4px 10px 6px", fontWeight: 600 }}>
              Popular names
            </div>
          )}
          {busy && hits.length === 0 && (
            <div style={{ padding: 12 }}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skel" style={{ height: 42, marginBottom: 8 }} />
              ))}
            </div>
          )}
          {!busy && hits.length === 0 && (
            <div className="empty" style={{ padding: "28px 16px" }}>
              <Search size={20} />
              <span>No stock matches “{q}”.</span>
              <div className="row" style={{ marginTop: 6, gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate("/screens");
                  }}
                >
                  Browse the screens
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate("/indices");
                  }}
                >
                  Browse indices
                </button>
              </div>
            </div>
          )}
          {hits.map((h, i) => (
            <button
              key={h.isin}
              className={`search-hit ${i === idx ? "on" : ""}`}
              onMouseEnter={() => setIdx(i)}
              onClick={() => go(h)}
            >
              <span className="search-sym">{h.sym}</span>
              <span className="grow">
                <span style={{ display: "block", fontSize: 13, fontWeight: 600 }}>{h.name}</span>
                <span className="xsmall muted">
                  RS {h.rs} · {h.stage === "forming" ? "Forming a base" : h.stage === "fresh" ? "Fresh breakout" : h.stage === "climbing" ? "Climbing" : h.stage === "played" ? "Played out" : "Base"}
                </span>
              </span>
              <span style={{ textAlign: "right" }}>
                <span className="num" style={{ display: "block", fontSize: 12.5, fontWeight: 600 }}>
                  {inr(h.price)}
                </span>
                <span className={`num xsmall ${h.chg >= 0 ? "up" : "down"}`}>{pct(h.chg)}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="search-foot">
          <span>↑↓ to move · ↵ to open · esc to close</span>
          <span>{hits.length} matches</span>
        </div>
      </div>
    </>
  );
}
