export type ScreenerStage = "forming" | "fresh" | "climbing" | "played" | "base";

export interface Base {
  n: number;
  start: string;
  end: string | null;
  pivot: number;
  lo: number;
  depth: number;
  weeks: number;
  status: "forming" | "broken" | "failed" | "extended";
  out: string | null;
}

export interface StockRow {
  isin: string;
  sym: string;
  name: string;
  sector: string;
  industry: string;
  price: number;
  chg: number;
  asOf: string;
  o: number;
  h: number;
  l: number;
  volume: number;
  mcap: number;
  rs: number;
  dma50: number;
  dma150: number;
  dma200: number;
  vs50: number;
  vs150: number;
  vs200: number;
  fromHigh: number;
  aboveLow: number;
  inUptrend: boolean;
  leader: boolean;
  stage: ScreenerStage;
  stageLabel: string;
  base: Base | null;
  bases: Base[];
  pivot: number | null;
  squats: number;
  shakeouts: number;
  poweringUp: boolean;
  coolingOff: boolean;
  band: string;
  spark: number[];
  announcements: { d: string; label: string }[];
  earnings: { d: string; label: string } | null;
}

export interface Bar {
  d: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  rs?: number;
  ma50?: number | null;
  ma150?: number | null;
  ma200?: number | null;
}

export interface ScreenInfo {
  key: string;
  label: string;
  count: number;
  desc: string;
  rule: string;
}

export interface SectorStat {
  key?: string;
  group: string;
  n: number;
  rs5: number;
  mom5: number;
  leaders: number;
  breakouts: number;
  med_rs: number;
  avg_rs: number;
  pct_up: number;
  trail: number[];
}

export interface Meta {
  ok: boolean;
  asOf: string;
  regime: string;
  health: {
    universe: number;
    in_uptrend: number;
    pct_uptrend: number;
    leaders: number;
    in_base: number;
    breaking_out: number;
    running: number;
    exited: number;
  };
  counts: Record<string, number>;
  screens: ScreenInfo[];
  sectors: SectorStat[];
}

export interface StocksResponse {
  ok: boolean;
  total: number;
  page: number;
  per: number;
  counts: Record<string, number>;
  rows: StockRow[];
}

export interface StockDetail {
  ok: boolean;
  row: StockRow;
  measures: {
    atr: number;
    dryUp: number;
    tightening: number;
    upDownVol: number;
    overhead: number;
  };
  peers: StockRow[];
  events: { d: string; kind: string; label: string; detail: string }[];
  memberships?: string[];
}

export interface IndexInfo extends StockRow {
  members: number;
  kind: string;
  exchange?: string;
  modelBasket?: boolean;
}

export interface IndustryInfo {
  key: string;
  label: string;
  group: string;
  n: number;
  rs: number;
  medRs: number;
  pctUp: number;
  leaders: number;
  breakouts: number;
  trail: number[];
}

export interface BreadthPoint {
  d: string;
  uptrend: number;
  above50: number;
  above200: number;
  fromHigh: number;
  fromLow: number;
  up: number;
  down: number;
  breakouts: number;
  squats: number;
}

export interface BreadthResponse {
  ok: boolean;
  asOf: string;
  universe: number;
  series: BreadthPoint[];
  latest: BreadthPoint & {
    chg: Record<string, number>;
    high52: number;
    low52: number;
    fromOpen: number;
  };
}

export interface Trade {
  isin?: string;
  sym: string;
  name: string;
  entryDate: string;
  entryPx: number;
  exitDate: string | null;
  exitPx: number | null;
  ret: number;
  held: number;
  reason: string;
  base: string;
}

export interface BacktestResult {
  screen: string;
  label: string;
  from: string;
  to: string;
  capital: number;
  final: number;
  multiple: number;
  cagr: number;
  bestYear: { year: number; pct: number };
  worstYear: { year: number; pct: number };
  maxDD: number;
  trades: number;
  winRate: number;
  avgWin: number;
  avgLoss: number;
  avgTrade: number;
  profitFactor: number;
  exposure: number;
  curve: { d: string; v: number; bench: number }[];
  years: { year: number; pct: number; bench: number }[];
  tradeRows: Trade[];
}

export interface SearchHit {
  isin: string;
  sym: string;
  name: string;
  rs: number;
  stage: ScreenerStage;
  price: number;
  chg: number;
}
