import { describe, it, expect } from "vitest";
import {
  scoreListing,
  evaluateBeginnerHardAvoid,
  toDecision,
  toRiskLevel,
} from "@/lib/scoring";
import { calculateFinalFairPrice } from "@/lib/pricing";
import { makeInput } from "./helpers";
import type { PricingResult } from "@/lib/types";

function priceFor(overrides = {}) {
  return calculateFinalFairPrice(makeInput(overrides));
}

describe("evaluateBeginnerHardAvoid", () => {
  it("never hard-avoids for a non-beginner", () => {
    const r = evaluateBeginnerHardAvoid(
      makeInput({ buyerIsBeginner: false, titleStatus: "salvage" })
    );
    expect(r.hardAvoid).toBe(false);
  });

  it.each(["salvage", "flood"] as const)(
    "hard-avoids %s title for a beginner",
    (titleStatus) => {
      const r = evaluateBeginnerHardAvoid(makeInput({ buyerIsBeginner: true, titleStatus }));
      expect(r.hardAvoid).toBe(true);
      expect(r.reasons.length).toBeGreaterThan(0);
    }
  );

  it("hard-avoids an odometer issue", () => {
    expect(
      evaluateBeginnerHardAvoid(makeInput({ buyerIsBeginner: true, odometerIssue: true })).hardAvoid
    ).toBe(true);
  });

  it("hard-avoids frame damage", () => {
    expect(
      evaluateBeginnerHardAvoid(makeInput({ buyerIsBeginner: true, damageHistory: "frame" })).hardAvoid
    ).toBe(true);
  });

  it("hard-avoids rebuilt title WITH a major accident", () => {
    expect(
      evaluateBeginnerHardAvoid(
        makeInput({ buyerIsBeginner: true, titleStatus: "rebuilt", damageHistory: "major" })
      ).hardAvoid
    ).toBe(true);
  });

  it("does NOT hard-avoid a clean rebuilt title with no accident", () => {
    expect(
      evaluateBeginnerHardAvoid(
        makeInput({
          buyerIsBeginner: true,
          titleStatus: "rebuilt",
          damageHistory: "none",
          accidents: 0,
        })
      ).hardAvoid
    ).toBe(false);
  });
});

describe("toDecision", () => {
  const fair = (listing: number): PricingResult => ({
    baseMarketPrice: 20000,
    adjustments: [],
    fairPrice: 20000,
    suggestedRange: { low: 19000, high: 20600 },
    listingPrice: listing,
    differenceVsListing: listing - 20000,
    percentVsListing: (listing - 20000) / 20000,
    source: "override",
  });

  it("Buy: high score at/near fair price", () => {
    expect(toDecision(90, fair(20000), false)).toBe("Buy");
  });

  it("Fair Deal: decent score within 10% over fair", () => {
    expect(toDecision(75, fair(21500), false)).toBe("Fair Deal / Consider");
  });

  it("Overpriced: ok score but 10%+ above fair", () => {
    expect(toDecision(72, fair(23000), false)).toBe("Overpriced");
  });

  it("Avoid: score below 60", () => {
    expect(toDecision(40, fair(20000), false)).toBe("Avoid");
  });

  it("Avoid: hard-avoid overrides everything", () => {
    expect(toDecision(95, fair(15000), true)).toBe("Avoid");
  });
});

describe("toRiskLevel", () => {
  it("maps score bands", () => {
    expect(toRiskLevel(90, false)).toBe("low");
    expect(toRiskLevel(75, false)).toBe("medium");
    expect(toRiskLevel(62, false)).toBe("elevated");
    expect(toRiskLevel(50, false)).toBe("high");
  });
  it("hard-avoid is always high risk", () => {
    expect(toRiskLevel(95, true)).toBe("high");
  });
});

describe("scoreListing (integration)", () => {
  it("clean, one-owner, full-service, fair price => Buy with high score", () => {
    const input = makeInput({
      titleStatus: "clean",
      owners: 1,
      serviceHistory: "full",
      damageHistory: "none",
      accidents: 0,
      baseMarketPriceOverride: 20000,
      listingPrice: 20000,
      sellerType: "dealer",
    });
    const r = scoreListing(input, calculateFinalFairPrice(input));
    expect(r.score).toBeGreaterThanOrEqual(85);
    expect(r.decision).toBe("Buy");
    expect(r.riskLevel).toBe("low");
  });

  it("salvage title for a beginner => Avoid + hardAvoid + red flags", () => {
    const input = makeInput({
      buyerIsBeginner: true,
      titleStatus: "salvage",
      damageHistory: "major",
      listingPrice: 12000,
    });
    const r = scoreListing(input, calculateFinalFairPrice(input));
    expect(r.hardAvoid).toBe(true);
    expect(r.decision).toBe("Avoid");
    expect(r.hardAvoidReasons).toContain("Salvage title");
    expect(r.redFlags.some((f) => /salvage/i.test(f))).toBe(true);
  });

  it("score never leaves the 0–100 range", () => {
    const worst = makeInput({
      titleStatus: "salvage",
      damageHistory: "frame",
      odometerIssue: true,
      accidents: 3,
      serviceHistory: "none",
      owners: 5,
      listingPrice: 40000,
    });
    const r = scoreListing(worst, calculateFinalFairPrice(worst));
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });

  it("overpriced clean car => Overpriced decision", () => {
    const input = makeInput({
      titleStatus: "clean",
      owners: 2,
      serviceHistory: "none",
      damageHistory: "minor",
      accidents: 1,
      baseMarketPriceOverride: 20000,
      listingPrice: 24000,
      buyerIsBeginner: false,
    });
    const r = scoreListing(input, calculateFinalFairPrice(input));
    expect(r.decision).toBe("Overpriced");
  });
});
