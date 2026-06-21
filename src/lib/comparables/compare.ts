// Deterministic market-comparison logic.
//
// Computes how a listing compares to its comparables: median/average price, a
// mileage-adjusted market price, the listing's price percentile, and a
// below/near/above market classification. No AI — pure arithmetic.

import { mockComparablesProvider } from "./mockComparables";
import { referenceMarketPrice } from "../providers/reference";
import { expectedMileageForYear, priceAtMileage } from "../mileage";
import type {
  ComparableListing,
  ComparablesQuery,
  ComparableVehicle,
  MarketComparison,
  MarketStatus,
} from "./types";

/** ± percent band around the mileage-adjusted market price treated as "near". */
export const NEAR_MARKET_PCT = 4;

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

function mean(nums: number[]): number {
  if (nums.length === 0) return 0;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

const round100 = (n: number) => Math.round(n / 100) * 100;

/** Fetch comparable listings for a vehicle from the configured provider. */
export function getComparableListings(
  query: ComparablesQuery
): ComparableListing[] {
  return mockComparablesProvider.getComparables(query);
}

/**
 * A clean-title base market price derived from comparables, normalized to the
 * EXPECTED mileage for the model year (so the pricing engine can apply its own
 * mileage adjustment without double-counting). Uses the SHARED bounded mileage
 * curve so it stays consistent with pricing. Returns 0 if no comparables.
 */
export function comparableBasePrice(
  comparables: ComparableListing[],
  year: number
): number {
  if (comparables.length === 0) return 0;
  const { make, model } = comparables[0];
  const ref = referenceMarketPrice(make, model, year);
  const expected = expectedMileageForYear(year);
  // Move each comp from its mileage back to the expected-mileage reference point.
  const normalized = comparables.map(
    (c) => c.price + (ref - priceAtMileage(ref, expected, c.mileage))
  );
  return round100(median(normalized));
}

/**
 * Compare a listing against its comparables.
 * Deterministic and pure.
 */
export function calculateComparableMarketPrice(
  vehicle: ComparableVehicle,
  comparables: ComparableListing[]
): MarketComparison {
  const listingPrice = vehicle.listingPrice;

  if (comparables.length === 0) {
    return {
      count: 0,
      medianPrice: 0,
      averagePrice: 0,
      mileageAdjustedPrice: 0,
      listingPrice,
      differenceFromMarket: 0,
      differencePercent: 0,
      pricePercentile: 0,
      marketStatus: "near_market",
    };
  }

  const prices = comparables.map((c) => c.price);
  const medianPrice = median(prices);
  const averagePrice = mean(prices);

  // Normalize each comp to the subject's mileage using the SHARED bounded curve,
  // then take the median. This is what keeps the market comparison from
  // contradicting the pricing decision on extreme (old + low-mileage) inputs.
  const ref = referenceMarketPrice(vehicle.make, vehicle.model, vehicle.year);
  const expected = expectedMileageForYear(vehicle.year);
  const toSubject =
    priceAtMileage(ref, expected, vehicle.mileage);
  const adjusted = comparables.map(
    (c) => c.price + (toSubject - priceAtMileage(ref, expected, c.mileage))
  );
  const mileageAdjustedPrice = round100(median(adjusted));

  const differenceFromMarket = listingPrice - mileageAdjustedPrice;
  const differencePercent =
    mileageAdjustedPrice > 0
      ? Math.round((differenceFromMarket / mileageAdjustedPrice) * 1000) / 10
      : 0;

  const atOrBelow = prices.filter((p) => p <= listingPrice).length;
  const pricePercentile = Math.round((atOrBelow / prices.length) * 100);

  let marketStatus: MarketStatus = "near_market";
  if (differencePercent >= NEAR_MARKET_PCT) marketStatus = "above_market";
  else if (differencePercent <= -NEAR_MARKET_PCT) marketStatus = "below_market";

  return {
    count: comparables.length,
    medianPrice,
    averagePrice,
    mileageAdjustedPrice,
    listingPrice,
    differenceFromMarket,
    differencePercent,
    pricePercentile,
    marketStatus,
  };
}

export function marketStatusLabel(status: MarketStatus): string {
  switch (status) {
    case "below_market":
      return "Below market";
    case "above_market":
      return "Above market";
    case "near_market":
    default:
      return "Near market";
  }
}

/** Deterministic, consumer-friendly explanation copy for the price position. */
export function marketStatusExplanation(status: MarketStatus): string {
  switch (status) {
    case "below_market":
      return "This listing appears to be below similar vehicles in your area. Check title, accident history, and condition carefully before assuming it is a good deal.";
    case "above_market":
      return "This listing is priced higher than similar vehicles in your area. The price may still be reasonable if the car has better condition, lower mileage, clean history, or strong service records.";
    case "near_market":
    default:
      return "This listing is close to similar vehicles in your area. The final decision depends on title status, mileage, service history, and inspection results.";
  }
}
