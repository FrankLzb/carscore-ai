import { describe, it, expect } from "vitest";
import {
  getBaseMarketPrice,
  calculateMileageAdjustment,
  calculateTitleAdjustment,
  calculateDamageAdjustment,
  calculateOwnershipAdjustment,
  calculateServiceHistoryAdjustment,
  calculateSellerTypeAdjustment,
  calculateLocationAdjustment,
  calculateFinalFairPrice,
} from "@/lib/pricing";
import { makeInput } from "./helpers";

describe("getBaseMarketPrice", () => {
  it("uses the override when provided", () => {
    const r = getBaseMarketPrice(makeInput({ baseMarketPriceOverride: 17500 }));
    expect(r).toEqual({ price: 17500, source: "override" });
  });

  it("falls back to the mock market provider when no override", () => {
    const input = makeInput();
    delete (input as { baseMarketPriceOverride?: number }).baseMarketPriceOverride;
    const r = getBaseMarketPrice(input);
    expect(r.source).toBe("mock");
    expect(r.price).toBeGreaterThan(0);
  });
});

describe("title adjustment", () => {
  it("discounts salvage by 50% with danger severity", () => {
    const a = calculateTitleAdjustment(makeInput({ titleStatus: "salvage" }), 20000);
    expect(a).not.toBeNull();
    expect(a!.amount).toBe(-10000);
    expect(a!.severity).toBe("danger");
  });

  it("discounts rebuilt by 30%", () => {
    const a = calculateTitleAdjustment(makeInput({ titleStatus: "rebuilt" }), 20000);
    expect(a!.amount).toBe(-6000);
  });

  it("returns null for clean title", () => {
    expect(calculateTitleAdjustment(makeInput({ titleStatus: "clean" }), 20000)).toBeNull();
  });
});

describe("damage adjustment", () => {
  it.each([
    ["minor", -500, "warning"],
    ["major", -2500, "danger"],
    ["frame", -4000, "danger"],
  ] as const)("%s => %d (%s)", (damage, amount, severity) => {
    const a = calculateDamageAdjustment(makeInput({ damageHistory: damage }));
    expect(a!.amount).toBe(amount);
    expect(a!.severity).toBe(severity);
  });

  it("returns null for no damage", () => {
    expect(calculateDamageAdjustment(makeInput({ damageHistory: "none" }))).toBeNull();
  });
});

describe("ownership adjustment", () => {
  it("credits a single owner (+positive)", () => {
    const a = calculateOwnershipAdjustment(makeInput({ owners: 1 }));
    expect(a!.amount).toBe(300);
    expect(a!.severity).toBe("positive");
  });

  it("deducts for two owners", () => {
    expect(calculateOwnershipAdjustment(makeInput({ owners: 2 }))!.amount).toBe(-200);
  });

  it("deducts more for 3+ owners", () => {
    expect(calculateOwnershipAdjustment(makeInput({ owners: 4 }))!.amount).toBe(-600);
  });
});

describe("service history adjustment", () => {
  it("credits full records", () => {
    expect(calculateServiceHistoryAdjustment(makeInput({ serviceHistory: "full" }))!.amount).toBe(400);
  });
  it("deducts for none", () => {
    expect(calculateServiceHistoryAdjustment(makeInput({ serviceHistory: "none" }))!.amount).toBe(-300);
  });
  it("null for partial", () => {
    expect(calculateServiceHistoryAdjustment(makeInput({ serviceHistory: "partial" }))).toBeNull();
  });
});

describe("seller type adjustment", () => {
  it("adds a CPO premium", () => {
    const a = calculateSellerTypeAdjustment(makeInput({ sellerType: "certified" }), 20000);
    expect(a!.amount).toBe(800); // 4%
    expect(a!.severity).toBe("positive");
  });
  it("discounts a private-party sale", () => {
    expect(calculateSellerTypeAdjustment(makeInput({ sellerType: "private" }), 20000)!.amount).toBe(-400);
  });
  it("is null for a plain dealer", () => {
    expect(calculateSellerTypeAdjustment(makeInput({ sellerType: "dealer" }), 20000)).toBeNull();
  });
});

describe("mileage adjustment", () => {
  it("deducts for high mileage", () => {
    const currentYear = new Date().getFullYear();
    const a = calculateMileageAdjustment(
      makeInput({ year: currentYear - 5, mileage: 120000 }),
      20000
    );
    expect(a).not.toBeNull();
    expect(a!.amount).toBeLessThan(0);
    expect(a!.severity).toBe("warning");
  });
});

describe("location adjustment", () => {
  it("nudges up for high-demand region (zip 9)", () => {
    const a = calculateLocationAdjustment(makeInput({ zip: "90210" }), 20000);
    expect(a!.amount).toBe(200);
  });
  it("is null without a zip", () => {
    expect(calculateLocationAdjustment(makeInput({ zip: undefined }), 20000)).toBeNull();
  });
});

describe("calculateFinalFairPrice (integration)", () => {
  it("fair price equals base plus the sum of adjustments", () => {
    const input = makeInput({
      baseMarketPriceOverride: 20000,
      damageHistory: "minor",
      owners: 2,
      serviceHistory: "none",
      listingPrice: 22000,
    });
    const r = calculateFinalFairPrice(input);
    const sum = r.adjustments.reduce((s, a) => s + a.amount, 0);
    expect(r.fairPrice).toBe(20000 + sum);
    expect(r.baseMarketPrice).toBe(20000);
  });

  it("every adjustment carries a reason and severity", () => {
    const r = calculateFinalFairPrice(
      makeInput({ titleStatus: "salvage", damageHistory: "major", owners: 3 })
    );
    expect(r.adjustments.length).toBeGreaterThan(0);
    for (const a of r.adjustments) {
      expect(typeof a.reason).toBe("string");
      expect(["positive", "neutral", "warning", "danger"]).toContain(a.severity);
    }
  });

  it("computes difference and percent vs listing", () => {
    // Default input is one-owner (+$300) with no other adjustments, so the fair
    // price is 20000 + 300 = 20300. List it 10% above that.
    const r = calculateFinalFairPrice(
      makeInput({ baseMarketPriceOverride: 20000, listingPrice: 22330, sellerType: "dealer" })
    );
    expect(r.fairPrice).toBe(20300);
    expect(r.differenceVsListing).toBe(2030);
    expect(r.percentVsListing).toBeCloseTo(0.1, 5);
  });
});
