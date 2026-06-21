// Rule-based recommendation engine.
//
// IMPORTANT (product rule): AI only parses the user's words into a ParsedNeed.
// The actual model picks are made here, deterministically, from structured
// filters + the mock catalog.

import type { CarModel, ParsedNeed, Recommendation } from "./types";
import { CARS } from "@/data/cars";

const LUXURY_TAGS = ["luxury", "high repair cost", "old luxury cars"];

function withinBudget(car: CarModel, need: ParsedNeed): boolean {
  // A car fits if its typical low end is at/below the budget max, and it isn't
  // wildly below the floor (we allow cheaper cars — good for budget-sensitive).
  return car.typicalPriceLow <= need.budget_max * 1.05;
}

function priorityScore(car: CarModel, need: ParsedNeed): number {
  let score = 0;
  const pr = need.priorities.map((p) => p.toLowerCase());
  const tagset = new Set(car.tags.map((t) => t.toLowerCase()));

  if (pr.some((p) => p.includes("reliab"))) score += car.reliability * 2;
  if (pr.some((p) => p.includes("maintenance") || p.includes("cheap")))
    score += (10 - car.maintenanceCost) * 2;
  if (pr.some((p) => p.includes("fuel") || p.includes("mpg") || p.includes("economy")))
    score += car.fuelEconomyMpg / 2;
  if (pr.some((p) => p.includes("family") || p.includes("space")))
    score += car.seats * 1.5;

  // Body-type match.
  const bt = need.preferred_body_types.map((b) => b.toLowerCase());
  if (bt.includes(car.bodyType.toLowerCase())) score += 6;

  // Usage match against tags.
  if (tagset.has(need.usage.toLowerCase())) score += 4;

  // Generic quality baseline so good cars rank above mediocre ones.
  score += car.reliability + (10 - car.maintenanceCost);

  // Penalize things the user wants to avoid.
  const avoid = need.avoid.map((a) => a.toLowerCase());
  if (avoid.some((a) => LUXURY_TAGS.some((l) => a.includes(l) || l.includes(a)))) {
    if (car.tags.some((t) => LUXURY_TAGS.includes(t))) score -= 100;
  }
  if (avoid.some((a) => a.includes("repair")) && car.maintenanceCost >= 8)
    score -= 50;

  return score;
}

function isBudgetSensitive(need: ParsedNeed): boolean {
  return (
    need.budget_max <= 22000 ||
    need.avoid.some((a) => /budget|repair|luxury|expensive/i.test(a))
  );
}

export function recommendCars(need: ParsedNeed): Recommendation[] {
  const eligible = CARS.filter((c) => withinBudget(c, need)).filter(
    (c) => !c.tags.some((t) => LUXURY_TAGS.includes(t)) || !isBudgetSensitive(need)
  );

  const ranked = [...eligible]
    .map((car) => ({ car, score: priorityScore(car, need) }))
    .sort((a, b) => b.score - a.score);

  const recs: Recommendation[] = [];
  const used = new Set<string>();
  const key = (c: CarModel) => `${c.make} ${c.model}`;

  const take = (
    role: Recommendation["role"],
    predicate: (c: CarModel) => boolean,
    reason: (c: CarModel) => string
  ) => {
    const found = ranked.find(({ car }) => !used.has(key(car)) && predicate(car));
    if (found) {
      used.add(key(found.car));
      recs.push({ role, car: found.car, reason: reason(found.car) });
    }
  };

  // Best overall: highest-ranked car within budget.
  take(
    "Best overall",
    () => true,
    (c) =>
      `Strong all-around pick: reliability ${c.reliability}/10, low upkeep, fits your $${need.budget_max.toLocaleString()} budget.`
  );

  // Budget choice: cheapest strong option.
  const cheapest = [...ranked].sort(
    (a, b) => a.car.typicalPriceLow - b.car.typicalPriceLow
  );
  const budgetPick = cheapest.find(({ car }) => !used.has(key(car)));
  if (budgetPick) {
    used.add(key(budgetPick.car));
    recs.push({
      role: "Budget choice",
      car: budgetPick.car,
      reason: `Lowest entry price (~$${budgetPick.car.typicalPriceLow.toLocaleString()}) while staying reliable and cheap to run.`,
    });
  }

  // Small SUV, if the user is open to one.
  const wantsSuv =
    need.preferred_body_types.length === 0 ||
    need.preferred_body_types.some((b) => /suv/i.test(b));
  if (wantsSuv) {
    take(
      "Small SUV",
      (c) => c.bodyType === "compact SUV",
      (c) => `Higher seating and cargo with good reliability if you want a bit more space.`
    );
  }

  // Family pick if seating matters.
  if (need.priorities.some((p) => /family|space|kids/i.test(p))) {
    take(
      "Family",
      (c) => c.seats >= 7,
      (c) => `${c.seats} seats for hauling family and gear.`
    );
  }

  // Fuel sipper if economy is a priority.
  if (need.priorities.some((p) => /fuel|economy|mpg|gas/i.test(p))) {
    take(
      "Fuel sipper",
      (c) => c.fuelEconomyMpg >= 36,
      (c) => `${c.fuelEconomyMpg} mpg keeps fuel costs down.`
    );
  }

  // Avoid: name a luxury car that's risky for budget-sensitive buyers.
  if (isBudgetSensitive(need)) {
    const lux = CARS.find((c) => c.tags.includes("old luxury cars"));
    if (lux) {
      recs.push({
        role: "Avoid",
        car: lux,
        reason: `Old ${lux.make} ${lux.model}: repair bills (upkeep ${lux.maintenanceCost}/10) can dwarf the low purchase price.`,
      });
    }
  }

  return recs;
}
