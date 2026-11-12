import { RotateCcw } from "lucide-react";

export interface FilterPatch {
  sector?: string | null;
  industry?: string | null;
  ann?: string | null;
  band?: string | null;
}

export interface FilterBarProps {
  open: boolean;
  sectors: string[];
  industries: string[];
  sector: string;
  industry: string;
  ann: boolean;
  band: string;
  onChange: (patch: FilterPatch) => void;
  onReset: () => void;
  activeFilters: number;
}

const BANDS = [
  { value: "fo", label: "High liquidity" },
  { value: "20% band", label: "Mid liquidity" },
  { value: "5% band", label: "Low liquidity" },
];

export function FilterBar({
  open,
  sectors,
  industries,
  sector,
  industry,
  ann,
  band,
  onChange,
  onReset,
  activeFilters,
}: FilterBarProps) {
  if (!open) return null;

  return (
    <div className="scr-filters" id="screen-filters" role="region" aria-label="Screen filters">
      <div className="field">
        <label htmlFor="scr-f-sector">Sector</label>
        <select
          id="scr-f-sector"
          className="select"
          value={sector}
          onChange={(e) => onChange({ sector: e.target.value || null })}
        >
          <option value="">All sectors</option>
          {sectors.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="scr-f-industry">Industry</label>
        <select
          id="scr-f-industry"
          className="select"
          value={industry}
          onChange={(e) => onChange({ industry: e.target.value || null })}
        >
          <option value="">All industries</option>
          {industries.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="scr-f-ann">Announcements</label>
        <select
          id="scr-f-ann"
          className="select"
          value={ann ? "1" : ""}
          onChange={(e) => onChange({ ann: e.target.value ? "1" : null })}
        >
          <option value="">Any stock</option>
          <option value="1">With announcements</option>
        </select>
      </div>

      <div className="field">
        <label htmlFor="scr-f-band">Band</label>
        <select
          id="scr-f-band"
          className="select"
          value={band}
          onChange={(e) => onChange({ band: e.target.value || null })}
        >
          <option value="">Any band</option>
          {BANDS.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </select>
      </div>

      <div className="scr-filter-actions">
        <button
          type="button"
          className="btn btn-sm"
          onClick={onReset}
          disabled={activeFilters === 0}
        >
          <RotateCcw size={13} /> Reset
        </button>
      </div>
    </div>
  );
}
