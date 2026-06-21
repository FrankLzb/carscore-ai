import { describe, it, expect } from "vitest";
import {
  getComparableListings,
  calculateComparableMarketPrice,
  comparableBasePrice,
  marketStatusLabel,
  marketStatusExplanation,
} from "@/lib/comparables";
import type { ComparableListing } from "@/lib/comparables/types";
import { getBaseMarketPrice, calculateFinalFairPrice } from "@/lib/pricing";
import type { ListingInput } from "@/lib/types";

// Build comps at a single mileage so mileage adjustment is a no-op.
function compsAt(mileage: number, prices: number[]): ComparableListing[] {
  return prices.map((price, i) => ({
    year: 2020,
    make: "Toyota",
    model: "Camry",
    mileage,
    price,
    distanceMiles: 5 + i,
    sellerType: "dealer",
    source: "Cars.com",
  }));
}

const vehicle = (over: Partial<{ mileage: number; listingPrice: number }> = {}) => ({
  year: 2020,
  make: "Toyota",
  model: "Camry",
  mileage: 50000,
  listingPrice: 22000,
  ...over,
});

describe("getComparableListings (mock provider)", () => {
  const query = {
    make: "Toyota",
    model: "Camry",
    year: 2020,
    mileage: 50000,
    zip: "90210",
    sellerType: "dealer" as const,
  };

  it("is deterministic for the same query", () => {
    expect(getComparableListings(query)).toEqual(getComparableListings(query));
  });

  it("returns several comps sorted by price", () => {
    const list = getComparableListings(query);
    expect(list.length).toBeGreaterThanOrEqual(4);
    const prices = list.map((l) => l.price);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });
});

describe("calculateComparableMarketPrice — stats", () => {
  const comps = compsAt(50000, [19000, 20000, 21000, 22000, 23000]);

  it("computes median and average", () => {
    const r = calculateComparableMarketPrice(vehicle({ listingPrice: 22000 }), comps);
    expect(r.medianPrice).toBe(21000);
    expect(r.averagePrice).toBe(21000);
  });

  it("computes a mileage-adjusted price (no adjustment when mileage matches)", () => {
    const r = calculateComparableMarketPrice(vehicle({ listingPrice: 22000 }), comps);
    expect(r.mileageAdjustedPrice).toBe(21000);
  });

  it("adjusts price for mileage difference", () => {
    // Comps have 10k more miles than the subject => worth ~$600 more at the
    // subject's lower mileage (0.06/mi * 10000).
    const higherMileageComps = compsAt(60000, [20000, 20000, 20000]);
    const r = calculateComparableMarketPrice(
      vehicle({ mileage: 50000, listingPrice: 21000 }),
      higherMileageComps
    );
    expect(r.mileageAdjustedPrice).toBe(20600);
  });

  it("computes the price percentile", () => {
    const r = calculateComparableMarketPrice(vehicle({ listingPrice: 22000 }), comps);
    // 4 of 5 comps are <= 22000.
    expect(r.pricePercentile).toBe(80);
  });
});

describe("calculateComparableMarketPrice — market status classification", () => {
  const comps = compsAt(50000, [19000, 20000, 21000, 22000, 23000]); // median 21000

  it("above_market when listing is clearly above the adjusted price", () => {
    const r = calculateComparableMarketPrice(vehicle({ listingPrice: 22000 }), comps);
    expect(r.differencePercent).toBeCloseTo(4.8, 1);
    expect(r.marketStatus).toBe("above_market");
  });

  it("below_market when listing is clearly below", () => {
    const r = calculateComparableMarketPrice(vehicle({ listingPrice: 19500 }), comps);
    expect(r.marketStatus).toBe("below_market");
  });

  it("near_market when listing is close to the adjusted price", () => {
    const r = calculateComparableMarketPrice(vehicle({ listingPrice: 21000 }), comps);
    expect(r.differencePercent).toBe(0);
    expect(r.marketStatus).toBe("near_market");
  });
});

describe("fallback behavior when no comparables exist", () => {
  it("returns a safe zeroed result", () => {
    const r = calculateComparableMarketPrice(vehicle(), []);
    expect(r.count).toBe(0);
    expect(r.medianPrice).toBe(0);
    expect(r.mileageAdjustedPrice).toBe(0);
    expect(r.marketStatus).toBe("near_market");
  });

  it("comparableBasePrice is 0 with no comps", () => {
    expect(comparableBasePrice([], 2020)).toBe(0);
  });
});

describe("comparableBasePrice (clean reference for pricing)", () => {
  it("normalizes a comp to expected mileage", () => {
    const currentYear = new Date().getFullYear();
    const year = currentYear - 5; // expected mileage = 60000
    const comps = compsAt(60000, [20000]); // already at expected mileage
    expect(comparableBasePrice(comps, year)).toBe(20000);
  });
});

describe("pricing engine uses comparables first", () => {
  const baseInput: ListingInput = {
    year: 2020,
    make: "Toyota",
    model: "Camry",
    mileage: 50000,
    listingPrice: 22000,
    titleStatus: "clean",
    damageHistory: "none",
    owners: 1,
    serviceHistory: "partial",
    accidents: 0,
    sellerType: "dealer",
    buyerIsBeginner: false,
  };

  it("uses the comparable price as the base when provided", () => {
    const r = getBaseMarketPrice({ ...baseInput, comparableMarketPrice: 19500 });
    expect(r).toEqual({ price: 19500, source: "comparable" });
  });

  it("falls back to the mock provider when no comparables", () => {
    const r = getBaseMarketPrice(baseInput);
    expect(r.source).toBe("mock");
    expect(r.price).toBeGreaterThan(0);
  });

  it("manual override still wins over comparables", () => {
    const r = getBaseMarketPrice({
      ...baseInput,
      comparableMarketPrice: 19500,
      baseMarketPriceOverride: 17000,
    });
    expect(r).toEqual({ price: 17000, source: "override" });
  });

  it("final fair price reflects the comparable base", () => {
    const r = calculateFinalFairPrice({
      ...baseInput,
      comparableMarketPrice: 19500,
    });
    expect(r.baseMarketPrice).toBe(19500);
    expect(r.source).toBe("comparable");
  });
});

describe("market status copy", () => {
  it("labels each status", () => {
    expect(marketStatusLabel("below_market")).toBe("Below market");
    expect(marketStatusLabel("near_market")).toBe("Near market");
    expect(marketStatusLabel("above_market")).toBe("Above market");
  });
  it("returns distinct explanations", () => {
    const a = marketStatusExplanation("below_market");
    const b = marketStatusExplanation("near_market");
    const c = marketStatusExplanation("above_market");
    expect(new Set([a, b, c]).size).toBe(3);
    expect(a.length).toBeGreaterThan(20);
  });
});
