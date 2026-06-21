// Offline mock comparable-listings provider.
//
// Generates a small set of similar clean-title cars, deterministically seeded by
// the query so the same vehicle always yields the same comps. Prices are derived
// from the shared catalog reference price (clean-title @ expected mileage) and
// scattered by mileage, so comparables and base pricing stay consistent.
//
// A real provider would query a market listings API while implementing the same
// `ComparablesProvider` interface.

import { referenceMarketPrice } from "../providers/reference";
import { expectedMileageForYear, priceAtMileage } from "../mileage";
import type {
  ComparableListing,
  ComparablesProvider,
  ComparablesQuery,
  ComparableSellerType,
} from "./types";

/** Deterministic 32-bit hash of a string → seed. */
function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32 PRNG — deterministic given a seed. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SITES = ["Cars.com", "Autotrader", "CarGurus", "TrueCar", "Edmunds"];
const SELLERS: ComparableSellerType[] = ["dealer", "private", "cpo", "dealer"];

export class MockComparablesProvider implements ComparablesProvider {
  readonly name = "mock-comparables";

  getComparables(query: ComparablesQuery): ComparableListing[] {
    const expected = expectedMileageForYear(query.year);
    const ref = referenceMarketPrice(query.make, query.model, query.year);

    const seed = hashSeed(
      `${query.year}|${query.make}|${query.model}|${query.zip ?? ""}|${
        query.sellerType ?? ""
      }`
    );
    const rand = rng(seed);
    const count = 4 + Math.floor(rand() * 3); // 4–6 comps

    const listings: ComparableListing[] = [];
    for (let i = 0; i < count; i++) {
      const mileage = Math.max(
        1000,
        Math.round((query.mileage * (0.78 + rand() * 0.44)) / 500) * 500
      );
      // Clean-title price for this comp's mileage (bounded mileage curve),
      // plus a little market scatter.
      const atMileage = priceAtMileage(ref, expected, mileage);
      const price = Math.max(
        500,
        Math.round((atMileage * (0.95 + rand() * 0.1)) / 100) * 100
      );

      listings.push({
        year: query.year,
        make: query.make,
        model: query.model,
        mileage,
        price,
        distanceMiles: Math.round(rand() * 60) + 3,
        sellerType: SELLERS[i % SELLERS.length],
        source: SITES[i % SITES.length],
        url: "#",
      });
    }

    return listings.sort((a, b) => a.price - b.price);
  }
}

export const mockComparablesProvider = new MockComparablesProvider();
