import { describe, it, expect } from "vitest";
import {
  calculateBoundedMileageAdjustment,
  expectedMileageForYear,
  priceAtMileage,
  MILEAGE_MAX_POSITIVE_PCT,
  MILEAGE_MAX_NEGATIVE_PCT,
} from "@/lib/mileage";
import {
  getComparableListings,
  calculateComparableMarketPrice,
  comparableBasePrice,
} from "@/lib/comparables";
import { referenceMarketPrice } from "@/lib/providers/reference";
import { calculateFinalFairPrice } from "@/lib/pricing";
import { scoreListing } from "@/lib/scoring";
import type { ListingInput } from "@/lib/types";

describe("calculateBoundedMileageAdjustment", () => {
  it("caps the low-mileage credit at the positive percent of base", () => {
    // Huge low-mileage gap would be +$6000 uncapped, but cap is 8% of 20000 = 1600.
    const adj = calculateBoundedMileageAdjustment({
      basePrice: 20000,
      expectedMileage: 100000,
      actualMileage: 0,
    });
    expect(adj).toBe(20000 * MILEAGE_MAX_POSITIVE_PCT); // 1600
  });

  it("caps the high-mileage deduction at the negative percent of base", () => {
    const adj = calculateBoundedMileageAdjustment({
      basePrice: 20000,
      expectedMileage: 50000,
      actualMileage: 500000,
    });
    expect(adj).toBe(-20000 * MILEAGE_MAX_NEGATIVE_PCT); // -4000
  });

  it("returns the raw value when within the caps", () => {
    const adj = calculateBoundedMileageAdjustment({
      basePrice: 20000,
      expectedMileage: 60000,
      actualMileage: 80000,
    });
    expect(adj).toBe(-1200); // 0.06 * (60000 - 80000)
  });

  it("priceAtMileage = base + bounded adjustment", () => {
    expect(priceAtMileage(20000, 60000, 80000)).toBe(18800);
  });
});

// Full pipeline used by the Analyze page, so tests mirror real behavior.
function runPipeline(v: {
  year: number;
  make: string;
  model: string;
  mileage: number;
  listingPrice: number;
}) {
  const comps = getComparableListings({
    make: v.make,
    model: v.model,
    year: v.year,
    mileage: v.mileage,
    zip: "90210",
    sellerType: "dealer",
  });
  const compBase = comparableBasePrice(comps, v.year);
  const input: ListingInput = {
    year: v.year,
    make: v.make,
    model: v.model,
    mileage: v.mileage,
    listingPrice: v.listingPrice,
    titleStatus: "clean",
    damageHistory: "none",
    owners: 1,
    serviceHistory: "partial",
    accidents: 0,
    sellerType: "dealer",
    buyerIsBeginner: false,
    comparableMarketPrice: compBase > 0 ? compBase : undefined,
  };
  const pricing = calculateFinalFairPrice(input);
  const scoring = scoreListing(input, pricing);
  const comparison = calculateComparableMarketPrice(
    { year: v.year, make: v.make, model: v.model, mileage: v.mileage, listingPrice: v.listingPrice },
    comps
  );
  return { pricing, scoring, comparison };
}

describe("old car with unusually low mileage", () => {
  it("does not produce an unrealistic comparable market price", () => {
    const ref = referenceMarketPrice("Honda", "Accord", 2003);
    const { comparison } = runPipeline({
      year: 2003,
      make: "Honda",
      model: "Accord",
      mileage: 60000,
      listingPrice: 11000,
    });
    // Bug case produced ~3x the reference (~$18k). Bounded should stay near ref.
    expect(comparison.mileageAdjustedPrice).toBeLessThan(ref * 1.5);
    expect(comparison.medianPrice).toBeLessThan(ref * 1.5);
  });

  it("market status and pricing decision do not contradict (2003 Accord / 60k)", () => {
    const { pricing, scoring, comparison } = runPipeline({
      year: 2003,
      make: "Honda",
      model: "Accord",
      mileage: 60000,
      listingPrice: 11000,
    });
    // Listing well above a realistic fair price → both should say "expensive".
    expect(pricing.fairPrice).toBeLessThan(11000);
    expect(comparison.marketStatus).toBe("above_market");
    // The original contradiction must not occur.
    const contradiction =
      scoring.decision === "Overpriced" &&
      comparison.marketStatus === "below_market";
    expect(contradiction).toBe(false);
  });
});

describe("normal recent vehicle", () => {
  it("2020 Accord / 58k stays within a sane band of the reference", () => {
    const ref = referenceMarketPrice("Honda", "Accord", 2020);
    const { comparison } = runPipeline({
      year: 2020,
      make: "Honda",
      model: "Accord",
      mileage: 58000,
      listingPrice: 21900,
    });
    expect(comparison.mileageAdjustedPrice).toBeGreaterThan(ref * 0.8);
    expect(comparison.mileageAdjustedPrice).toBeLessThan(ref * 1.2);
  });
});

describe("high-mileage vehicle still gets a deduction", () => {
  it("2019 Camry with very high miles is priced below the reference", () => {
    const ref = referenceMarketPrice("Toyota", "Camry", 2019);
    const adj = calculateBoundedMileageAdjustment({
      basePrice: ref,
      expectedMileage: expectedMileageForYear(2019),
      actualMileage: 180000,
    });
    expect(adj).toBeLessThan(0);
    expect(adj).toBeGreaterThanOrEqual(-ref * MILEAGE_MAX_NEGATIVE_PCT);
  });
});
