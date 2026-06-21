// Offline mock providers.
//
// Deterministic and dependency-free so the app (and tests) run with no API keys
// and no network. Each is a drop-in for a real provider implementing the same
// interface — see the "real" notes for where to wire one in.

import type { ListingInput } from "../types";
import { referenceMarketPrice } from "./reference";
import type {
  BaseMarketPrice,
  DecodedVehicle,
  MarketPricingProvider,
  RecallProvider,
  RecallSummary,
  VehicleDataProvider,
  VehicleHistory,
  VehicleHistoryProvider,
} from "./types";

export class MockMarketPricingProvider implements MarketPricingProvider {
  readonly name = "mock-market";

  getBaseMarketPrice(input: ListingInput): BaseMarketPrice {
    const price = referenceMarketPrice(input.make, input.model, input.year);
    return { price, source: "mock" };
  }
}

export class MockVehicleDataProvider implements VehicleDataProvider {
  readonly name = "mock-vehicle-data";

  // Real impl: wrap `decodeVin` from `src/lib/apis/nhtsa.ts` (free, key-less).
  async decodeVin(vin: string): Promise<DecodedVehicle> {
    return { trim: vin ? undefined : undefined };
  }
}

export class MockVehicleHistoryProvider implements VehicleHistoryProvider {
  readonly name = "mock-vehicle-history";

  // Real impl: call a Carfax/AutoCheck-style API keyed on VIN. The mock returns
  // empty fields so the UI keeps using user-entered history.
  async getHistory(_vin: string): Promise<VehicleHistory> {
    return { source: "mock" };
  }
}

export class MockRecallProvider implements RecallProvider {
  readonly name = "mock-recall";

  // Real impl: wrap `lookupRecalls` from `src/lib/apis/nhtsa.ts` (free, key-less).
  async getRecalls(): Promise<RecallSummary> {
    return { count: 0, campaigns: [], source: "mock" };
  }
}
