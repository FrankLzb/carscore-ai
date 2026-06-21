import type { ListingInput } from "./types";

// Sample listings for quickly exercising the analysis flow.
export const SAMPLE_LISTINGS: Array<{ name: string; input: ListingInput }> = [
  {
    name: "Overpriced Camry (2 owners, minor damage)",
    input: {
      year: 2019,
      make: "Toyota",
      model: "Camry",
      mileage: 78000,
      listingPrice: 21900,
      zip: "90210",
      titleStatus: "clean",
      damageHistory: "minor",
      owners: 2,
      serviceHistory: "none",
      accidents: 1,
      sellerType: "dealer",
      buyerIsBeginner: true,
    },
  },
  {
    name: "Clean one-owner Civic (good deal)",
    input: {
      year: 2020,
      make: "Honda",
      model: "Civic",
      mileage: 48000,
      listingPrice: 18500,
      zip: "60616",
      titleStatus: "clean",
      damageHistory: "none",
      owners: 1,
      serviceHistory: "full",
      accidents: 0,
      sellerType: "certified",
      buyerIsBeginner: true,
    },
  },
  {
    name: "Salvage-title CX-5 (avoid for beginners)",
    input: {
      year: 2018,
      make: "Mazda",
      model: "CX-5",
      mileage: 95000,
      listingPrice: 12000,
      zip: "33101",
      titleStatus: "salvage",
      damageHistory: "major",
      owners: 3,
      serviceHistory: "partial",
      accidents: 2,
      sellerType: "private",
      buyerIsBeginner: true,
    },
  },
];

export const SAMPLE_NEED_TEXT =
  "I just graduated, budget around $20k, want a reliable car for commuting with low maintenance and good gas mileage.";

// Example raw listing text for the paste-text parser.
export const SAMPLE_LISTING_TEXT = `2020 Honda Accord Sport
58,000 miles
$21,900
Clean title
Minor damage
VIN: 1HGCV1F34LA123456
Dealer in Boston, MA 02115`;
