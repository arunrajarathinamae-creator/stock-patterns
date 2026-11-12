import { slug } from "./api";

export type IndexTab = "all" | "nse" | "bse" | "broad" | "sector" | "thematic";

export interface IndexTabRow {
  name: string;
  sym: string;
  exchange?: string;
  kind?: string;
}

/**
 * What should happen when the industry sub-group selector changes?
 *
 * An industry page only has its own rows loaded, so selecting a sibling
 * industry must navigate to that industry instead of filtering an empty set.
 * A sector page has all of its industries loaded and can filter in place.
 */
export type SubgroupAction =
  | { type: "filter"; value: string }
  | { type: "navigate"; to: string };

export function subgroupAction(opts: {
  kind?: "industry" | "sector";
  value: string;
  currentLabel: string;
  sector: string;
}): SubgroupAction {
  const { kind, value, currentLabel, sector } = opts;
  if (!value) {
    // Clearing the selector means "all rows on this page", never a jump to a
    // different page. The page already shows exactly one industry/sector.
    return { type: "filter", value: "" };
  }
  if (kind === "sector" || value === currentLabel) {
    return { type: "filter", value };
  }
  return { type: "navigate", to: `/industry/${slug(value)}` };
}

export function indexInTab(r: IndexTabRow, tab: IndexTab): boolean {
  switch (tab) {
    case "all":
      return true;
    case "nse":
      return r.exchange
        ? r.exchange === "NSE"
        : /\bnse\b|\bnifty\b/i.test(r.name) || /NSE|NIFTY/i.test(r.sym);
    case "bse":
      return r.exchange
        ? r.exchange === "BSE"
        : /\bbse\b|\bsensex\b/i.test(r.name) || /BSE|SENSEX/i.test(r.sym);
    case "broad":
      return r.kind === "broad";
    case "sector":
      return r.kind === "sector";
    case "thematic":
      return r.kind === "thematic" || /thematic|strateg/i.test(r.kind ?? "");
  }
}
