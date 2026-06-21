// Deterministic, rule-based pricing engine.
//
// IMPORTANT (product rule): AI is never responsible for price. Every number here
// comes from explicit rules so results are reproducible, testable, and auditable.
//
// The engine is intentionally modular: one small, pure function per adjustment
// dimension, plus an orchestrator (`calculateFinalFairPrice`). Each adjustment
// returns a `PriceAdjustment { label, amount, reason, severity }` so the UI can
// render consistent, color-coded explanations.

import type { ListingInput, PriceAdjustment, PricingResult } from "./types";
import { marketPricingProvider } from "./providers";
import {
  calculateBoundedMileageAdjustment,
  expectedMileageForYear,
} from "./mileage";

const round = (n: number) => Math.round(n);

/**
 * Base clean-title market price.
 *
 * Priority order (most trustworthy first):
 *   0. Manual override (explicit user value)
 *   1. Comparable listings, when available
 *   2. Market pricing provider (mock catalog in the MVP)
 */
export function getBaseMarketPrice(input: ListingInput): {
  price: number;
  source: PricingResult["source"];
} {
  if (typeof input.baseMarketPriceOverride === "number") {
    return { price: input.baseMarketPriceOverride, source: "override" };
  }
  if (
    typeof input.comparableMarketPrice === "number" &&
    input.comparableMarketPrice > 0
  ) {
    return { price: input.comparableMarketPrice, source: "comparable" };
  }
  const looked = marketPricingProvider.getBaseMarketPrice(input);
  return { price: looked.price, source: looked.source };
}

/**
 * Mileage adjustment. Uses the SHARED bounded helper (`src/lib/mileage.ts`) so
 * pricing and the comparable-market logic value mileage identically: a credit
 * for low miles (capped at 8% of base) and a deduction for high miles (capped at
 * 20% of base).
 */
export function calculateMileageAdjustment(
  input: ListingInput,
  base: number
): PriceAdjustment | null {
  const age = Math.max(1, new Date().getFullYear() - input.year);
  const expected = expectedMileageForYear(input.year);
  const amount = calculateBoundedMileageAdjustment({
    basePrice: base,
    expectedMileage: expected,
    actualMileage: input.mileage,
  });

  if (Math.abs(amount) < 50) return null; // ignore tiny adjustments

  if (amount < 0) {
    return {
      label: "High mileage adjustment",
      amount,
      reason: `${input.mileage.toLocaleString()} mi vs ~${expected.toLocaleString()} mi expected for a ${age}-yr-old car`,
      severity: "warning",
    };
  }
  return {
    label: "Low mileage credit",
    amount,
    reason: "Below expected mileage for its age",
    severity: "positive",
  };
}

export function calculateTitleAdjustment(
  input: ListingInput,
  base: number
): PriceAdjustment | null {
  switch (input.titleStatus) {
    case "salvage":
      return {
        label: "Salvage title",
        amount: round(-base * 0.5),
        reason: "Salvage title — heavy discount; often best avoided",
        severity: "danger",
      };
    case "flood":
      return {
        label: "Flood damage title",
        amount: round(-base * 0.45),
        reason: "Flood history — long-term electrical/corrosion risk",
        severity: "danger",
      };
    case "rebuilt":
      return {
        label: "Rebuilt title",
        amount: round(-base * 0.3),
        reason: "Rebuilt title typically cuts value 20–40%",
        severity: "danger",
      };
    case "lemon":
      return {
        label: "Lemon buyback",
        amount: round(-base * 0.2),
        reason: "Manufacturer buyback for a defect",
        severity: "warning",
      };
    case "clean":
    default:
      return null;
  }
}

export function calculateDamageAdjustment(
  input: ListingInput
): PriceAdjustment | null {
  switch (input.damageHistory) {
    case "minor":
      return {
        label: "Minor damage adjustment",
        amount: -500,
        reason: "Cosmetic / minor reported damage",
        severity: "warning",
      };
    case "major":
      return {
        label: "Major damage adjustment",
        amount: -2500,
        reason: "Major reported damage",
        severity: "danger",
      };
    case "frame":
      return {
        label: "Frame / structural damage",
        amount: -4000,
        reason: "Structural repairs sharply reduce value and safety",
        severity: "danger",
      };
    case "none":
    default:
      return null;
  }
}

/** Reported accident count (distinct from severity, which damageHistory covers). */
export function calculateAccidentAdjustment(
  input: ListingInput
): PriceAdjustment | null {
  if (input.accidents <= 0) return null;
  return {
    label: "Reported accidents",
    amount: -400 * input.accidents,
    reason: `${input.accidents} accident${input.accidents > 1 ? "s" : ""} on record`,
    severity: input.accidents >= 2 ? "danger" : "warning",
  };
}

export function calculateOwnershipAdjustment(
  input: ListingInput
): PriceAdjustment | null {
  if (input.owners <= 1) {
    return {
      label: "One owner",
      amount: 300,
      reason: "Single-owner history",
      severity: "positive",
    };
  }
  if (input.owners === 2) {
    return {
      label: "Two owners adjustment",
      amount: -200,
      reason: "Two prior owners",
      severity: "neutral",
    };
  }
  // 3+ owners.
  const extra = input.owners - 2;
  return {
    label: "Multiple owners adjustment",
    amount: -200 * extra - 200,
    reason: `${input.owners} prior owners`,
    severity: "warning",
  };
}

export function calculateServiceHistoryAdjustment(
  input: ListingInput
): PriceAdjustment | null {
  switch (input.serviceHistory) {
    case "full":
      return {
        label: "Full service records",
        amount: 400,
        reason: "Documented maintenance",
        severity: "positive",
      };
    case "none":
      return {
        label: "No service history",
        amount: -300,
        reason: "No maintenance records",
        severity: "warning",
      };
    case "partial":
    default:
      return null;
  }
}

/**
 * Location adjustment — placeholder for regional demand. A real version would
 * call a market API keyed on zip; for the MVP we apply a small deterministic
 * nudge based on the zip's first digit so the slot is wired and testable.
 */
export function calculateLocationAdjustment(
  input: ListingInput,
  base: number
): PriceAdjustment | null {
  if (!input.zip || input.zip.length < 1) return null;
  const region = Number(input.zip[0]);
  if (Number.isNaN(region)) return null;
  let factor = 0;
  if (region >= 8) factor = 0.01; // west coast — higher demand
  else if (region === 5 || region === 6) factor = -0.01; // midwest — lower
  if (factor === 0) return null;
  return {
    label: "Regional demand adjustment",
    amount: round(base * factor),
    reason: factor > 0 ? "Higher-demand region" : "Lower-demand region",
    severity: "neutral",
  };
}

/**
 * Seller-type adjustment. Certified pre-owned carries an inspection/warranty
 * premium; a bare private-party sale (no dealer recourse) prices slightly under.
 */
export function calculateSellerTypeAdjustment(
  input: ListingInput,
  base: number
): PriceAdjustment | null {
  switch (input.sellerType) {
    case "certified":
      return {
        label: "Certified pre-owned",
        amount: round(base * 0.04),
        reason: "Manufacturer inspection and warranty add value",
        severity: "positive",
      };
    case "private":
      return {
        label: "Private-party sale",
        amount: round(-base * 0.02),
        reason: "No dealer warranty or recourse",
        severity: "neutral",
      };
    case "dealer":
    default:
      return null;
  }
}

/**
 * Orchestrator: estimate a fair price from a listing.
 * Pure and deterministic — same input always yields the same output.
 */
export function calculateFinalFairPrice(input: ListingInput): PricingResult {
  const { price: base, source } = getBaseMarketPrice(input);

  const candidates = [
    calculateMileageAdjustment(input, base),
    calculateTitleAdjustment(input, base),
    calculateDamageAdjustment(input),
    calculateAccidentAdjustment(input),
    calculateOwnershipAdjustment(input),
    calculateServiceHistoryAdjustment(input),
    calculateSellerTypeAdjustment(input, base),
    calculateLocationAdjustment(input, base),
  ];

  const adjustments = candidates.filter(
    (a): a is PriceAdjustment => a !== null && a.amount !== 0
  );

  const total = adjustments.reduce((sum, a) => sum + a.amount, 0);
  const fairPrice = Math.max(0, round(base + total));

  const differenceVsListing = round(input.listingPrice - fairPrice);
  const percentVsListing = fairPrice > 0 ? differenceVsListing / fairPrice : 0;

  return {
    baseMarketPrice: round(base),
    adjustments,
    fairPrice,
    suggestedRange: {
      low: round(fairPrice * 0.95),
      high: round(fairPrice * 1.03),
    },
    listingPrice: input.listingPrice,
    differenceVsListing,
    percentVsListing,
    source,
  };
}

/** Backwards-compatible alias for the orchestrator. */
export const estimatePrice = calculateFinalFairPrice;
