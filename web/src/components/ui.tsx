import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, LayoutGrid, List } from "lucide-react";
import type { ReactNode } from "react";

export function PageHead({
  eyebrow,
  title,
  lead,
  right,
}: {
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div>
        {eyebrow && <div className="eyebrow" style={{ marginBottom: 4 }}>{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {lead && <p className="lead" style={{ marginTop: 5 }}>{lead}</p>}
      </div>
      {right && <div className="row" style={{ flexShrink: 0 }}>{right}</div>}
    </div>
  );
}

export function ViewToggle({ view, onChange }: { view: "grid" | "list"; onChange: (v: "grid" | "list") => void }) {
  return (
    <div className="seg" role="group" aria-label="Layout">
      <button className={view === "grid" ? "active" : ""} onClick={() => onChange("grid")} aria-label="Card view">
        <LayoutGrid size={13} /> Cards
      </button>
      <button className={view === "list" ? "active" : ""} onClick={() => onChange("list")} aria-label="List view">
        <List size={13} />
      </button>
    </div>
  );
}

export function Pager({
  page,
  per,
  total,
  onPage,
}: {
  page: number;
  per: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / per));
  const nums: (number | "…")[] = [];
  if (pages <= 7) for (let i = 1; i <= pages; i++) nums.push(i);
  else {
    nums.push(1);
    if (page > 3) nums.push("…");
    for (let i = Math.max(2, page - 1); i <= Math.min(pages - 1, page + 1); i++) nums.push(i);
    if (page < pages - 2) nums.push("…");
    nums.push(pages);
  }
  return (
    <div className="pager">
      <span className="xsmall muted" style={{ marginRight: 6 }}>
        {Math.min(total, (page - 1) * per + 1)}–{Math.min(total, page * per)} of {total}
      </span>
      <button onClick={() => onPage(Math.max(1, page - 1))} disabled={page <= 1} aria-label="Previous page">
        <ChevronLeft size={13} />
      </button>
      {nums.map((n, i) =>
        n === "…" ? (
          <span key={`e${i}`} className="faint xsmall" style={{ padding: "0 2px" }}>
            …
          </span>
        ) : (
          <button
            key={n}
            className={n === page ? "on" : ""}
            aria-current={n === page ? "page" : undefined}
            onClick={() => onPage(n)}
          >
            {n}
          </button>
        ),
      )}
      <button onClick={() => onPage(Math.min(pages, page + 1))} disabled={page >= pages} aria-label="Next page">
        <ChevronRight size={13} />
      </button>
    </div>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
  right,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "up" | "down";
  right?: ReactNode;
}) {
  return (
    <div className="stat">
      <div className="stat-label">
        {label} {right}
      </div>
      <div className={`stat-value ${tone ?? ""}`}>{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="xsmall muted" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
      <ChevronLeft size={12} /> {children}
    </Link>
  );
}

export function SkeletonCards({ n = 6 }: { n?: number }) {
  return (
    <div className="cards-grid">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="card" style={{ padding: 16 }}>
          <div className="skel" style={{ height: 16, width: "55%", marginBottom: 8 }} />
          <div className="skel" style={{ height: 10, width: "35%", marginBottom: 14 }} />
          <div className="skel" style={{ height: 150 }} />
          <div className="skel" style={{ height: 10, width: "60%", marginTop: 12 }} />
        </div>
      ))}
    </div>
  );
}
