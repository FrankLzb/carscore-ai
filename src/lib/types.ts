// Shared domain types for CarScore AI.

export type TitleStatus = "clean" | "rebuilt" | "salvage" | "flood" | "lemon";

export type DamageHistory = "none" | "minor" | "major" | "frame";

export type SellerType = "private" | "dealer" | "certified";

export type ServiceHistory = "full" | "partial" | "none";

export type RiskLevel = "low" | "medium" | "elevated" | "high";

export type Decision = "Buy" | "Fair Deal / Consider" | "Overpriced" | "Avoid";

/** Raw input the user provides on the Car Analysis page. */
export interface ListingInput {
  vin?: string;
  year: number;
  make: string;
  model: string;
  trim?: string;
  mileage: number;
  listingPrice: number;
  zip?: string;
  titleStatus: TitleStatus;
  damageHistory: DamageHistory;
  owners: number;
  serviceHistory: ServiceHistory;
  /** Number of reported accidents (0 = none reported). */
  accidents: number;
  sellerType: SellerType;
  /** Treat salvage/flood/odometer issues as hard "Avoid" for beginners. */
  buyerIsBeginner?: boolean;
  /** Optional manual market base price; if omitted we look it up from mock data. */
  baseMarketPriceOverride?: number;
  /** Optional base price derived from comparable listings (preferred over mock). */
  comparableMarketPrice?: number;
  /** Optional odometer-tampering flag from a history report. */
  odometerIssue?: boolean;
}

/** How an adjustment should read to a buyer (drives color + tone in the UI). */
export type AdjustmentSeverity = "positive" | "neutral" | "warning" | "danger";

/** A single line item in the price breakdown. */
export interface PriceAdjustment {
  label: string;
  /** Signed dollars: negative reduces fair price, positive increases it. */
  amount: number;
  /** Short human explanation of why this adjustment applies. */
  reason: string;
  severity: AdjustmentSeverity;
}

export interface PricingResult {
  baseMarketPrice: number;
  adjustments: PriceAdjustment[];
  fairPrice: number;
  /** Suggested buying range around the fair price. */
  suggestedRange: { low: number; high: number };
  listingPrice: number;
  /** Positive = listing above fair price; negative = below. */
  differenceVsListing: number;
  /** differenceVsListing as a fraction of fairPrice. */
  percentVsListing: number;
  source: "mock" | "override" | "market-api" | "comparable";
}

export interface ScoreDeduction {
  label: string;
  /** Signed points: negative subtracts, positive adds. */
  points: number;
}

export interface ScoringResult {
  score: number; // 0–100
  deductions: ScoreDeduction[];
  riskLevel: RiskLevel;
  decision: Decision;
  reasons: string[];
  /** Specific, high-signal warnings to surface prominently to the buyer. */
  redFlags: string[];
  hardAvoid: boolean;
  /** Which rule(s) forced a hard avoid, for transparency. */
  hardAvoidReasons: string[];
}

/** Structured filters produced from a natural-language need (AI or fallback). */
export interface ParsedNeed {
  budget_min: number;
  budget_max: number;
  usage: string;
  priorities: string[];
  avoid: string[];
  preferred_body_types: string[];
}

export type RecommendationRole =
  | "Best overall"
  | "Budget choice"
  | "Small SUV"
  | "Family"
  | "Fuel sipper"
  | "Avoid";

export interface CarModel {
  make: string;
  model: string;
  bodyType: "sedan" | "compact SUV" | "SUV" | "hatchback" | "truck" | "minivan";
  typicalPriceLow: number;
  typicalPriceHigh: number;
  reliability: number; // 1–10
  maintenanceCost: number; // 1–10 (lower = cheaper)
  fuelEconomyMpg: number;
  seats: number;
  tags: string[];
}

export interface Recommendation {
  role: RecommendationRole;
  car?: CarModel;
  reason: string;
}
