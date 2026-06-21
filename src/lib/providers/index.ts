// Active provider registry.
//
// The rest of the app imports providers from here, never the concrete classes.
// To switch to real data: implement the relevant interface (e.g. an
// `NhtsaRecallProvider` or a paid `MarketPricingProvider`) and swap the
// instance below. No other code changes.

import {
  MockMarketPricingProvider,
  MockRecallProvider,
  MockVehicleDataProvider,
  MockVehicleHistoryProvider,
} from "./mock";
import type {
  MarketPricingProvider,
  RecallProvider,
  VehicleDataProvider,
  VehicleHistoryProvider,
} from "./types";

export const marketPricingProvider: MarketPricingProvider =
  new MockMarketPricingProvider();

export const vehicleDataProvider: VehicleDataProvider =
  new MockVehicleDataProvider();

export const vehicleHistoryProvider: VehicleHistoryProvider =
  new MockVehicleHistoryProvider();

export const recallProvider: RecallProvider = new MockRecallProvider();

export * from "./types";
