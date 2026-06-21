// Comparable-listings types.
//
// Comparables are deterministic mock market data used to SUPPORT the rule-based
// fair-price estimate (never to override scoring or the buy/avoid decision).

export type ComparableSellerType = "dealer" | "private" | "cpo";

export type ComparableListing = {
  year: number;
  make: string;
  model: string;
  trim?: string;
  mileage: number;
  price: number;
  distanceMiles: number;
  sellerType: ComparableSellerType;
  source: string;
  url?: string;
};

export type MarketStatus = "below_market" | "near_market" | "above_market";

/** Result of comparing a listing against its market comparables. */
export type MarketComparison = {
  count: number;
  medianPrice: number;
  averagePrice: number;
  mileageAdjustedPrice: number;
  listingPrice: number;
  /** listingPrice − mileageAdjustedPrice (positive = above market). */
  differenceFromMarket: number;
  /** differenceFromMarket as a percent of mileageAdjustedPrice. */
  differencePercent: number;
  /** Percent of comps priced at or below the listing (0–100). */
  pricePercentile: number;
  marketStatus: MarketStatus;
};

/** Query used to fetch comparable listings for a vehicle. */
export type ComparablesQuery = {
  make: string;
  model: string;
  year: number;
  mileage: number;
  zip?: string;
  sellerType?: ComparableSellerType;
};

/** The subject vehicle being compared. */
export type ComparableVehicle = {
  year: number;
  make: string;
  model: string;
  mileage: number;
  listingPrice: number;
};

export interface ComparablesProvider {
  readonly name: string;
  getComparables(query: ComparablesQuery): ComparableListing[];
}
