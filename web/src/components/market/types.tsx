import type { IndustryInfo, IndexInfo, SearchHit, StockRow } from "../../types";

export interface SectorGroup {
  key?: string;
  group: string;
  n: number;
  rs: number;
  mom: number;
  leaders: number;
  breakouts: number;
  pctUp: number;
  trail: number[];
}

export interface SectorsResponse {
  ok: boolean;
  window: string;
  groups: SectorGroup[];
}

export interface RotationGroup {
  group: string;
  key?: string;
  rs: number;
  mom: number;
  n: number;
  leaders?: number;
  breakouts?: number;
  pctUp?: number;
  trail?: number[];
}

export interface RotationResponse {
  ok: boolean;
  quadrants: RotationGroup[];
  windows?: string[];
}

export interface CompareResponse {
  ok: boolean;
  days: string[];
  series: Record<string, number[]>;
  rows: StockRow[];
}

export interface IndustriesResponse {
  ok: boolean;
  industries: IndustryInfo[];
}

/** Breadth fields the API may add to industry rows. */
export interface IndustryBreadth extends IndustryInfo {
  uptrend?: number;
  above50?: number;
  above200?: number;
}

export interface IndustryDetailInfo {
  key: string;
  label: string;
  group: string;
  n: number;
  rs: number;
  rank: number;
  of: number;
  state: string;
}

export interface IndustryDetailResponse {
  ok: boolean;
  kind?: "industry" | "sector";
  industry: IndustryDetailInfo;
  subgroups: { label: string; n: number }[];
  rows: StockRow[];
}

export interface IndicesResponse {
  ok: boolean;
  indices: IndexInfo[];
}

export interface SearchResponse {
  ok: boolean;
  hits: SearchHit[];
}

export interface CompareDefaults {
  ok: boolean;
  rows: StockRow[];
}
