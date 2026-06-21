// Shared reference-price helper.
//
// Returns a clean-title market price for a model-year at its EXPECTED mileage
// (the band-interpolated catalog value). Used by the mock market provider and by
// the comparable-listings generator, so both agree on a single baseline.

import { CARS } from "@/data/cars";

const BAND_YEARS = 8;

export function referenceMarketPrice(
  make: string,
  model: string,
  year: number
): number {
  const ref = CARS.find(
    (c) =>
      c.make.toLowerCase() === make.toLowerCase() &&
      c.model.toLowerCase() === model.toLowerCase()
  );

  // The catalog band already represents *used* prices: `typicalPriceHigh` is a
  // near-new recent-year example, `typicalPriceLow` a ~8-year-old one. Interpolate
  // within the band by age rather than re-applying a depreciation curve.
  const high = ref ? ref.typicalPriceHigh : 24000;
  const low = ref ? ref.typicalPriceLow : 10000;
  const span = high - low;

  const age = Math.max(0, new Date().getFullYear() - year);
  let value: number;
  if (age <= BAND_YEARS) {
    value = low + (1 - age / BAND_YEARS) * span;
  } else {
    value = low * Math.pow(0.93, age - BAND_YEARS);
  }

  return Math.round(value / 100) * 100;
}
