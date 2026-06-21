// Shared, bounded mileage-adjustment logic.
//
// Both the pricing engine (`src/lib/pricing.ts`) and the comparable-market logic
// (`src/lib/comparables/compare.ts`, `mockComparables.ts`) use this single
// helper, so they can never disagree about how much mileage is worth. Without a
// shared bound, an old car with unusually low miles could look cheap to pricing
// (capped credit) but expensive to the market comparison (uncapped credit).
//
// Deterministic and dependency-free.

export const MILEAGE_RATE_PER_MILE = 0.06;
/** Cap on the positive (low-mileage) credit, as a fraction of base price. */
export const MILEAGE_MAX_POSITIVE_PCT = 0.08;
/** Cap on the negative (high-mileage) deduction, as a fraction of base price. */
export const MILEAGE_MAX_NEGATIVE_PCT = 0.2;

export interface BoundedMileageParams {
  basePrice: number;
  expectedMileage: number;
  actualMileage: number;
  ratePerMile?: number;
  maxPositivePercent?: number;
  maxNegativePercent?: number;
}

/** Expected mileage for a model year (~12k miles/year). */
export function expectedMileageForYear(
  year: number,
  now: number = new Date().getFullYear()
): number {
  return Math.max(1, now - year) * 12000;
}

/**
 * Signed dollar adjustment to a base price for actual-vs-expected mileage.
 * Positive when the car has FEWER miles than expected (worth more); negative
 * when it has more. Both directions are bounded so extreme mileage can't produce
 * unrealistic values.
 */
export function calculateBoundedMileageAdjustment({
  basePrice,
  expectedMileage,
  actualMileage,
  ratePerMile = MILEAGE_RATE_PER_MILE,
  maxPositivePercent = MILEAGE_MAX_POSITIVE_PCT,
  maxNegativePercent = MILEAGE_MAX_NEGATIVE_PCT,
}: BoundedMileageParams): number {
  const raw = ratePerMile * (expectedMileage - actualMileage);
  const maxUp = basePrice * maxPositivePercent;
  const maxDown = -basePrice * maxNegativePercent;
  return Math.round(Math.min(maxUp, Math.max(maxDown, raw)));
}

/**
 * Canonical clean-title price at a given mileage: the base (clean-title price at
 * EXPECTED mileage) plus the bounded mileage adjustment. Used by the comparables
 * logic so generated comps, the mileage-adjusted market price, and the base fed
 * to pricing all sit on the same curve.
 */
export function priceAtMileage(
  basePrice: number,
  expectedMileage: number,
  actualMileage: number,
  opts?: Partial<Omit<BoundedMileageParams, "basePrice" | "expectedMileage" | "actualMileage">>
): number {
  return (
    basePrice +
    calculateBoundedMileageAdjustment({
      basePrice,
      expectedMileage,
      actualMileage,
      ...opts,
    })
  );
}
