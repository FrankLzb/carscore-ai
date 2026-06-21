// Deterministic vehicle scoring + buying decision.
//
// IMPORTANT (product rule): the buy/avoid decision is produced ONLY here, by
// explicit rules. AI is never in this path. Score starts at 100 and is adjusted
// by title, damage, history, mileage, and price-vs-fair-value.

import type {
  ListingInput,
  PricingResult,
  ScoreDeduction,
  ScoringResult,
  RiskLevel,
  Decision,
} from "./types";

const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));

function mileageDeduction(input: ListingInput): ScoreDeduction | null {
  const age = Math.max(1, new Date().getFullYear() - input.year);
  const expected = age * 12000;
  const ratio = input.mileage / expected;
  if (ratio <= 1.1) return null;
  if (ratio <= 1.4) return { label: "Above-average mileage", points: -5 };
  if (ratio <= 1.8) return { label: "High mileage", points: -12 };
  return { label: "Very high mileage", points: -20 };
}

/**
 * Beginner-safe hard-avoid rule, extracted so it is independently testable.
 *
 * For a first-time buyer, any of these forces an "Avoid" regardless of price:
 *   - salvage title
 *   - flood damage
 *   - odometer issue
 *   - frame / structural damage
 *   - rebuilt title combined with a major accident
 */
export function evaluateBeginnerHardAvoid(input: ListingInput): {
  hardAvoid: boolean;
  reasons: string[];
} {
  if (!input.buyerIsBeginner) return { hardAvoid: false, reasons: [] };

  const reasons: string[] = [];
  if (input.titleStatus === "salvage") reasons.push("Salvage title");
  if (input.titleStatus === "flood") reasons.push("Flood damage");
  if (input.odometerIssue) reasons.push("Odometer issue");
  if (input.damageHistory === "frame") reasons.push("Frame / structural damage");
  if (
    input.titleStatus === "rebuilt" &&
    (input.damageHistory === "major" || input.accidents >= 1)
  ) {
    reasons.push("Rebuilt title with a major accident");
  }

  return { hardAvoid: reasons.length > 0, reasons };
}

/** Build the high-signal red-flag list shown prominently to the buyer. */
function buildRedFlags(input: ListingInput, pricing: PricingResult): string[] {
  const flags: string[] = [];

  if (input.titleStatus === "salvage")
    flags.push("Salvage title — declared a total loss by an insurer.");
  if (input.titleStatus === "flood")
    flags.push("Flood-damaged — hidden electrical and corrosion risk.");
  if (input.titleStatus === "rebuilt")
    flags.push("Rebuilt title — previously totaled and repaired.");
  if (input.titleStatus === "lemon")
    flags.push("Lemon buyback — repurchased for a recurring defect.");

  if (input.odometerIssue)
    flags.push("Odometer discrepancy — the mileage cannot be trusted.");
  if (input.damageHistory === "frame")
    flags.push("Frame / structural damage — affects crash safety.");
  if (input.damageHistory === "major")
    flags.push("Major reported damage from a serious incident.");
  if (input.accidents >= 2)
    flags.push(`${input.accidents} accidents on record.`);

  if (input.serviceHistory === "none")
    flags.push("No service history — maintenance is undocumented.");

  const age = Math.max(1, new Date().getFullYear() - input.year);
  if (input.mileage / (age * 12000) > 1.8)
    flags.push("Very high mileage for the car's age.");

  if (pricing.percentVsListing >= 0.1)
    flags.push("Listing is priced 10%+ above our fair-value estimate.");

  return flags;
}

/**
 * Score a listing. Requires the pricing result so price-vs-fair-value rules
 * stay consistent with the price breakdown shown to the user.
 */
export function scoreListing(
  input: ListingInput,
  pricing: PricingResult
): ScoringResult {
  const deductions: ScoreDeduction[] = [];
  const reasons: string[] = [];

  // --- Title ---
  switch (input.titleStatus) {
    case "salvage":
      deductions.push({ label: "Salvage title", points: -40 });
      reasons.push("Salvage title carries major risk and resale loss.");
      break;
    case "flood":
      deductions.push({ label: "Flood damage", points: -40 });
      reasons.push("Flood damage causes hidden electrical and corrosion problems.");
      break;
    case "rebuilt":
      deductions.push({ label: "Rebuilt title", points: -25 });
      reasons.push("Rebuilt title means prior total loss; inspect quality of repairs.");
      break;
    case "lemon":
      deductions.push({ label: "Lemon buyback", points: -15 });
      reasons.push("Manufacturer buyback for a recurring defect.");
      break;
    case "clean":
      deductions.push({ label: "Clean title", points: 5 });
      break;
  }

  // --- Odometer integrity ---
  if (input.odometerIssue) {
    deductions.push({ label: "Odometer issue", points: -40 });
    reasons.push("Odometer discrepancy — mileage cannot be trusted.");
  }

  // --- Damage ---
  switch (input.damageHistory) {
    case "frame":
      deductions.push({ label: "Frame / structural damage", points: -35 });
      reasons.push("Frame damage affects safety and is hard to fully repair.");
      break;
    case "major":
      deductions.push({ label: "Major damage", points: -20 });
      break;
    case "minor":
      deductions.push({ label: "Minor damage", points: -8 });
      break;
  }

  // --- Accidents (count, distinct from severity) ---
  if (input.accidents >= 2) {
    deductions.push({ label: "Multiple accidents", points: -12 });
  } else if (input.accidents === 1) {
    deductions.push({ label: "One reported accident", points: -6 });
  }

  // --- Service history ---
  if (input.serviceHistory === "full") {
    deductions.push({ label: "Good service records", points: 5 });
  } else if (input.serviceHistory === "none") {
    deductions.push({ label: "No service history", points: -5 });
  }

  // --- Ownership ---
  if (input.owners <= 1) {
    deductions.push({ label: "One owner", points: 5 });
  }

  // --- Mileage ---
  const mi = mileageDeduction(input);
  if (mi) deductions.push(mi);

  // --- Price vs fair value ---
  const pct = pricing.percentVsListing; // >0 means listing above fair price
  if (pct >= 0.1) {
    deductions.push({ label: "Priced 10%+ above fair value", points: -20 });
    reasons.push("Listing price is well above our fair-value estimate.");
  } else if (pct >= 0.05) {
    deductions.push({ label: "Priced 5%+ above fair value", points: -10 });
  } else if (pct <= -0.05) {
    deductions.push({ label: "Priced below fair value", points: 5 });
    reasons.push("Listing price is below our fair-value estimate.");
  }

  const raw = deductions.reduce((sum, d) => sum + d.points, 100);
  const score = clamp(raw);

  // --- Beginner-safe hard avoid ---
  const beginner = evaluateBeginnerHardAvoid(input);
  if (beginner.hardAvoid) {
    reasons.unshift(
      `Flagged as a hard avoid for first-time buyers: ${beginner.reasons
        .join(", ")
        .toLowerCase()}.`
    );
  }

  const redFlags = buildRedFlags(input, pricing);
  const riskLevel = toRiskLevel(score, beginner.hardAvoid);
  const decision = toDecision(score, pricing, beginner.hardAvoid);

  return {
    score,
    deductions,
    riskLevel,
    decision,
    reasons,
    redFlags,
    hardAvoid: beginner.hardAvoid,
    hardAvoidReasons: beginner.reasons,
  };
}

export function toRiskLevel(score: number, hardAvoid: boolean): RiskLevel {
  if (hardAvoid) return "high";
  if (score >= 85) return "low";
  if (score >= 70) return "medium";
  if (score >= 60) return "elevated";
  return "high";
}

export function toDecision(
  score: number,
  pricing: PricingResult,
  hardAvoid: boolean
): Decision {
  if (hardAvoid) return "Avoid";

  const { listingPrice, fairPrice } = pricing;

  if (score >= 85 && listingPrice <= fairPrice * 1.03) return "Buy";
  if (score >= 70 && listingPrice <= fairPrice * 1.1)
    return "Fair Deal / Consider";
  if (score < 60) return "Avoid";
  if (listingPrice > fairPrice * 1.1) return "Overpriced";
  // Middle ground: decent car but not clearly a deal.
  if (score >= 70) return "Fair Deal / Consider";
  return "Overpriced";
}
