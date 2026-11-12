import { describe, expect, it } from "vitest";
import { indexInTab, subgroupAction } from "./market";

describe("subgroupAction", () => {
  const base = { currentLabel: "Financial Services", sector: "Financial Services" };

  it("navigates to a sibling industry from an industry page", () => {
    expect(
      subgroupAction({ ...base, kind: "industry", value: "Private Bank" }),
    ).toEqual({ type: "navigate", to: "/industry/private-bank" });
  });

  it("does not navigate when the current industry is selected", () => {
    expect(
      subgroupAction({ ...base, kind: "industry", value: "Financial Services" }),
    ).toEqual({ type: "filter", value: "Financial Services" });
  });

  it("clears the filter without leaving the page for All sub-groups", () => {
    expect(
      subgroupAction({ ...base, kind: "industry", value: "" }),
    ).toEqual({ type: "filter", value: "" });
  });

  it("filters in place on a sector page", () => {
    expect(
      subgroupAction({
        kind: "sector",
        value: "Media",
        currentLabel: "Media Entertainment & Publication",
        sector: "Media Entertainment & Publication",
      }),
    ).toEqual({ type: "filter", value: "Media" });
  });

  it("keeps All sub-groups on a sector page as a local filter", () => {
    expect(
      subgroupAction({
        kind: "sector",
        value: "",
        currentLabel: "Media Entertainment & Publication",
        sector: "Media Entertainment & Publication",
      }),
    ).toEqual({ type: "filter", value: "" });
  });

  it("slugifies ampersands in sibling names", () => {
    expect(
      subgroupAction({
        kind: "industry",
        value: "Foods & Beverages",
        currentLabel: "FMCG",
        sector: "Fast Moving Consumer Goods",
      }),
    ).toEqual({ type: "navigate", to: "/industry/foods-and-beverages" });
  });
});

describe("indexInTab", () => {
  const nse = { name: "Nifty Bank", sym: "NIFTYBANK", exchange: "NSE", kind: "sector" };
  const bse = { name: "BSE 100", sym: "BSE100", exchange: "BSE", kind: "broad" };

  it("uses the exchange field rather than the name", () => {
    expect(indexInTab(nse, "nse")).toBe(true);
    expect(indexInTab(nse, "bse")).toBe(false);
    expect(indexInTab(bse, "bse")).toBe(true);
    expect(indexInTab(bse, "nse")).toBe(false);
  });

  it("falls back to names when exchange is missing", () => {
    expect(indexInTab({ name: "Nifty 50", sym: "NIFTY50" }, "nse")).toBe(true);
    expect(indexInTab({ name: "BSE Sensex", sym: "SENSEX" }, "bse")).toBe(true);
  });

  it("filters by index kind", () => {
    expect(indexInTab(nse, "sector")).toBe(true);
    expect(indexInTab(nse, "broad")).toBe(false);
    expect(indexInTab(bse, "broad")).toBe(true);
    expect(indexInTab({ ...bse, kind: "thematic" }, "thematic")).toBe(true);
  });

  it("shows everything in the all tab", () => {
    expect(indexInTab(nse, "all")).toBe(true);
    expect(indexInTab(bse, "all")).toBe(true);
  });
});
