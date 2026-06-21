// Data-provider interfaces.
//
// These define the seams where real, paid/external data sources plug in later.
// The MVP ships offline mock implementations (see `./mock.ts`); swapping in a
// real provider means implementing the same interface and registering it in
// `./index.ts` — no caller changes required.

import type { ListingInput, TitleStatus, DamageHistory } from "../types";

export interface DecodedVehicle {
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  bodyClass?: string;
}

export interface BaseMarketPrice {
  price: number;
  /** Where the number came from, for transparency in the UI. */
  source: "mock" | "market-api";
}

export interface VehicleHistory {
  titleStatus?: TitleStatus;
  damageHistory?: DamageHistory;
  owners?: number;
  accidents?: number;
  odometerIssue?: boolean;
  source: "mock" | "history-api";
}

export interface RecallCampaign {
  component?: string;
  summary?: string;
  date?: string;
}

export interface RecallSummary {
  count: number;
  campaigns: RecallCampaign[];
  source: "mock" | "nhtsa";
}

/** Decodes a VIN into vehicle attributes (e.g. NHTSA vPIC). */
export interface VehicleDataProvider {
  readonly name: string;
  decodeVin(vin: string): Promise<DecodedVehicle>;
}

/**
 * Returns a base clean-title market price.
 * Synchronous by contract so the deterministic pricing engine stays pure and
 * unit-testable. A real network-backed provider can pre-fetch and cache, or the
 * pricing orchestrator can be made async in a later iteration.
 */
export interface MarketPricingProvider {
  readonly name: string;
  getBaseMarketPrice(query: ListingInput): BaseMarketPrice;
}

/** Returns title/accident/ownership history for a VIN (e.g. Carfax-style). */
export interface VehicleHistoryProvider {
  readonly name: string;
  getHistory(vin: string): Promise<VehicleHistory>;
}

/** Returns open recall campaigns for a vehicle (e.g. NHTSA recalls). */
export interface RecallProvider {
  readonly name: string;
  getRecalls(make: string, model: string, year: number): Promise<RecallSummary>;
}
