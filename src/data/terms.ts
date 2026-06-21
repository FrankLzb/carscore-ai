import type { RiskLevel } from "@/lib/types";

export interface Term {
  term: string;
  meaning: string;
  risk: RiskLevel;
  priceImpact: string;
  check: string;
  category: "title" | "damage" | "paperwork" | "pricing" | "buying";
}

// Static, SEO-friendly glossary of common U.S. car-buying terms.
export const TERMS: Term[] = [
  {
    term: "Clean Title",
    category: "title",
    meaning:
      "The vehicle title has no major branded records such as salvage, rebuilt, or flood.",
    risk: "low",
    priceImpact: "Normal market value.",
    check:
      "A clean title does NOT mean accident-free. Still check accident history, service records, and recalls.",
  },
  {
    term: "Minor Damage",
    category: "damage",
    meaning:
      "Cosmetic or light damage such as a scraped bumper or small dent that didn't affect structure.",
    risk: "low",
    priceImpact: "Roughly -$300 to -$1,500 depending on extent.",
    check: "Confirm it was cosmetic only and not hiding structural repairs.",
  },
  {
    term: "Major Damage",
    category: "damage",
    meaning:
      "Significant damage to body panels, mechanicals, or safety systems from a serious collision.",
    risk: "elevated",
    priceImpact: "Often -$2,000 or more.",
    check:
      "Get a pre-purchase inspection (PPI). Ask what was repaired and by whom.",
  },
  {
    term: "Frame Damage",
    category: "damage",
    meaning:
      "Damage to the vehicle's frame — the underlying load-bearing structure.",
    risk: "high",
    priceImpact: "Large discount; many buyers avoid entirely.",
    check:
      "Frame damage affects crash safety and alignment. Have a shop verify repair quality before considering.",
  },
  {
    term: "Structural Damage",
    category: "damage",
    meaning:
      "Damage to structural components (frame, unibody, pillars) that bear load and protect occupants.",
    risk: "high",
    priceImpact: "Heavy discount; resale is difficult.",
    check: "Insist on documentation and an independent structural inspection.",
  },
  {
    term: "Salvage Title",
    category: "title",
    meaning:
      "An insurer declared the car a total loss (usually repair cost exceeded ~70–75% of value).",
    risk: "high",
    priceImpact: "Typically 40–60% below clean-title value; hard to insure/finance.",
    check:
      "Understand why it was totaled. For most first-time buyers, avoid unless heavily discounted and inspected.",
  },
  {
    term: "Rebuilt Title",
    category: "title",
    meaning:
      "A previously salvaged car that was repaired and passed a state inspection to return to the road.",
    risk: "elevated",
    priceImpact: "Usually 20–40% below clean-title value.",
    check:
      "Quality of repairs varies widely. Get a PPI, review repair records, and confirm insurability.",
  },
  {
    term: "Flood Damage",
    category: "title",
    meaning:
      "The vehicle was submerged or water-damaged, often branded on the title.",
    risk: "high",
    priceImpact: "Heavy discount; many buyers avoid.",
    check:
      "Flood cars develop electrical gremlins, mold, and corrosion over time. Check for musty smell, water lines, and rust in hidden areas.",
  },
  {
    term: "Lemon Buyback",
    category: "title",
    meaning:
      "The manufacturer repurchased the car under lemon law because of a recurring, unfixable defect.",
    risk: "elevated",
    priceImpact: "Discounted vs comparable clean cars.",
    check:
      "Find out exactly which defect triggered the buyback and whether it was permanently resolved.",
  },
  {
    term: "Odometer Rollback",
    category: "damage",
    meaning:
      "The odometer was illegally altered to show fewer miles than the car actually has.",
    risk: "high",
    priceImpact: "Value is unreliable; treat as a red flag.",
    check:
      "Compare title mileage history and service records. A 'not actual mileage' brand is a serious warning.",
  },
  {
    term: "Lien",
    category: "paperwork",
    meaning:
      "A lender has a legal claim on the car until an outstanding loan is paid off.",
    risk: "elevated",
    priceImpact: "No direct value change, but affects how you can buy it.",
    check:
      "Don't pay a private seller in full until the lien is cleared and you can get a clean title transfer.",
  },
  {
    term: "As-Is",
    category: "buying",
    meaning:
      "The car is sold with no warranty; you accept all faults once you buy it.",
    risk: "elevated",
    priceImpact: "No premium, but all repair risk shifts to you.",
    check: "Always get a pre-purchase inspection before buying as-is.",
  },
  {
    term: "Out-the-Door Price",
    category: "pricing",
    meaning:
      "The total you actually pay including taxes, registration, and all fees — not just the sticker.",
    risk: "low",
    priceImpact: "Can be thousands above the advertised price.",
    check: "Always ask for the full out-the-door price in writing before agreeing.",
  },
  {
    term: "Doc Fee",
    category: "pricing",
    meaning:
      "A dealer documentation fee for handling paperwork. Varies a lot by state and dealer.",
    risk: "low",
    priceImpact: "Commonly $100–$700+; sometimes negotiable.",
    check: "Compare doc fees between dealers; some states cap them.",
  },
  {
    term: "APR",
    category: "pricing",
    meaning:
      "Annual Percentage Rate — the yearly cost of financing, including interest and certain fees.",
    risk: "medium",
    priceImpact: "A high APR can add thousands over the loan.",
    check:
      "Get pre-approved by a bank/credit union to compare against dealer financing.",
  },
  {
    term: "PPI",
    category: "buying",
    meaning:
      "Pre-Purchase Inspection — an independent mechanic inspects the car before you buy.",
    risk: "low",
    priceImpact: "Costs ~$100–$200; can save thousands.",
    check: "Strongly recommended for any used car, especially private-party.",
  },
  {
    term: "Trade-In",
    category: "buying",
    meaning:
      "Applying your current car's value toward the purchase of another at a dealer.",
    risk: "low",
    priceImpact: "Convenient, but trade-in offers are often below private-sale value.",
    check: "Negotiate the car price and trade-in value separately.",
  },
  {
    term: "Warranty",
    category: "buying",
    meaning:
      "A promise to cover certain repairs for a period — factory, certified (CPO), or third-party.",
    risk: "low",
    priceImpact: "Adds value; extended warranties add cost.",
    check:
      "Read what's covered and excluded. Third-party warranties vary widely in quality.",
  },
  {
    term: "Recall",
    category: "buying",
    meaning:
      "A manufacturer notice that a safety defect must be repaired, usually free of charge.",
    risk: "medium",
    priceImpact: "No direct value change, but open recalls are a safety issue.",
    check:
      "Check open recalls by VIN at nhtsa.gov and have them completed before driving regularly.",
  },
  {
    term: "Market Value",
    category: "pricing",
    meaning:
      "What similar vehicles actually sell for in your area, given year, mileage, and condition.",
    risk: "low",
    priceImpact: "The baseline we adjust from to estimate a fair price.",
    check: "Compare several listings of the same year/trim/mileage nearby.",
  },
  {
    term: "Dealer Add-ons",
    category: "pricing",
    meaning:
      "Extras a dealer tacks on — paint protection, nitrogen tires, VIN etching, etc.",
    risk: "medium",
    priceImpact: "Often hundreds to thousands in low-value markups.",
    check: "Most add-ons are negotiable or removable. Ask to take them off.",
  },
];
