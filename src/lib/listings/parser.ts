// Listing-parser orchestrator.
//
// URL parsing picks the first registered provider that can handle the URL,
// falling back to the catch-all mock parser. Raw pasted text is parsed directly.
// Real per-site scrapers can be added to PROVIDERS without changing callers.

import {
  MockListingParser,
  parseRawListingText,
} from "./providers/mockListingParser";
import type { ListingParserProvider, ParsedListing } from "./types";

// Order matters: more specific providers first, catch-all last.
const PROVIDERS: ListingParserProvider[] = [new MockListingParser()];

export function isValidListingUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export async function parseListingUrl(url: string): Promise<ParsedListing> {
  const provider = PROVIDERS.find((p) => p.canParse(url)) ?? PROVIDERS[0];
  return provider.parse(url);
}

export { parseRawListingText };
