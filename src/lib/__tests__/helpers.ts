import type { ListingInput } from "@/lib/types";

/** Build a ListingInput with sane defaults; override per test. */
export function makeInput(overrides: Partial<ListingInput> = {}): ListingInput {
  const currentYear = new Date().getFullYear();
  return {
    year: currentYear - 4,
    make: "Toyota",
    model: "Camry",
    mileage: 48000,
    listingPrice: 20000,
    titleStatus: "clean",
    damageHistory: "none",
    owners: 1,
    serviceHistory: "partial",
    accidents: 0,
    sellerType: "dealer",
    buyerIsBeginner: false,
    // Fix the base so pricing math is independent of catalog/date.
    baseMarketPriceOverride: 20000,
    ...overrides,
  };
}
