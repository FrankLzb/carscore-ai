// Deterministic "before you buy" checklist, tailored to the listing.
// Static, rule-based guidance — no AI involved.

import type { ListingInput } from "./types";

export function getBuyingChecklist(input: ListingInput): string[] {
  const items: string[] = [
    "Get an independent pre-purchase inspection (PPI) before paying.",
    "Run the VIN for title brands and odometer history.",
    "Check open recalls by VIN at nhtsa.gov and confirm they're completed.",
    "Test drive on the highway and listen/feel for issues.",
    "Get the full out-the-door price in writing (taxes, fees, add-ons).",
  ];

  if (input.titleStatus !== "clean") {
    items.push(
      "Confirm the car is insurable and financeable with this title brand."
    );
  }
  if (input.titleStatus === "rebuilt" || input.damageHistory !== "none") {
    items.push("Ask exactly what was damaged and who performed the repairs.");
  }
  if (input.serviceHistory !== "full") {
    items.push("Request maintenance records or recent service receipts.");
  }
  if (input.sellerType === "private") {
    items.push(
      "Verify there is no outstanding lien before paying the seller in full."
    );
  }
  if (input.sellerType === "dealer") {
    items.push("Ask the dealer to remove optional add-ons you don't want.");
  }
  if (input.accidents > 0) {
    items.push("Inspect panel gaps and paint for signs of accident repair.");
  }

  return items;
}
