import type { StockDetail, StockRow } from "../../types";
import { longDate } from "../../lib/api";

export interface AnnouncementsProps {
  events: StockDetail["events"];
  row: StockRow;
}

interface Item {
  d: string;
  kind: string;
  label: string;
  detail?: string;
}

function kindTone(kind: string): string {
  if (/result|earn/i.test(kind)) return "badge-banana";
  if (/order|contract|win|launch/i.test(kind)) return "badge-accent";
  if (/split|dividend|board|agm/i.test(kind)) return "badge-muted";
  return "badge-line";
}

function kindLabel(kind: string): string {
  if (!kind) return "Update";
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

export function Announcements({ events, row }: AnnouncementsProps) {
  const merged: Item[] = [];
  const seen = new Set<string>();

  for (const e of events) {
    const key = `${e.d}|${e.label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({ d: e.d, kind: e.kind || "event", label: e.label, detail: e.detail });
  }
  for (const a of row.announcements ?? []) {
    const key = `${a.d}|${a.label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({ d: a.d, kind: "news", label: a.label });
  }

  merged.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));

  return (
    <section className="card stk-ann" id="stock-announcements" aria-labelledby="ann-title">
      <div className="card-h">
        <h2 id="ann-title" className="card-title">
          Announcements &amp; results
        </h2>
        <span className="xsmall faint">{merged.length} recent item{merged.length === 1 ? "" : "s"}</span>
      </div>
      {merged.length === 0 ? (
        <div className="card-pad">
          <p className="sub">No announcements on record yet.</p>
        </div>
      ) : (
        <ol className="ann-list">
          {merged.map((item) => (
            <li key={`${item.d}-${item.label}`} className="ann-item">
              <time className="ann-date num xsmall muted" dateTime={item.d}>
                {longDate(item.d)}
              </time>
              <span className="ann-dot" aria-hidden="true" />
              <div className="ann-body">
                <span className={`badge ${kindTone(item.kind)}`}>{kindLabel(item.kind)}</span>
                <b className="ann-label">{item.label}</b>
                {item.detail ? <p className="xsmall muted ann-detail">{item.detail}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
