// Types for the listing parser (URL + raw pasted text).
//
// Product rule reminder: parsing a listing is deterministic string extraction
// (no AI, no model judgement). It only fills the same structured fields the user
// would otherwise type. Pricing/scoring/decision stay deterministic.

export type ParsedSellerType = "dealer" | "private" | "cpo";

/** Structured data extracted from a listing URL or pasted text. All vehicle
 *  fields are optional — the parser reports what it found via
 *  `confidence`/`missingFields`. */
export type ParsedListing = {
  sourceUrl: string;
  sourceSite: string;
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  mileage?: number;
  listingPrice?: number;
  vin?: string;
  zipCode?: string;
  sellerType?: ParsedSellerType;
  titleStatus?: string;
  damageHistory?: string;
  rawText?: string;
  /** 0–1 overall confidence in the extraction. */
  confidence: number;
  /** Important fields the parser could not determine (user must fill these in). */
  missingFields: string[];
};

/** Fields that matter for an accurate analysis (drive confidence + missingFields). */
export const IMPORTANT_FIELDS = [
  "year",
  "make",
  "model",
  "mileage",
  "listingPrice",
  "zipCode",
  "titleStatus",
  "damageHistory",
  "vin",
] as const;

/** A pluggable per-site parser. Swap the mock for real scrapers later. */
export interface ListingParserProvider {
  readonly name: string;
  /** Whether this provider handles the given URL (by host, usually). */
  canParse(url: string): boolean;
  parse(url: string): Promise<ParsedListing>;
}
