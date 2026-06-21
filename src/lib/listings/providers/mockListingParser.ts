// Offline mock listing parser (URL + raw pasted text).
//
// Deterministic string extraction — no network, no scraping of protected sites,
// no AI. Query params on a URL are treated as authoritative; otherwise we fall
// back to regex heuristics over the URL slug or the pasted text. Whatever can't
// be found is reported in `missingFields` so the user can complete it.

import { CARS } from "@/data/cars";
import {
  IMPORTANT_FIELDS,
  type ListingParserProvider,
  type ParsedListing,
  type ParsedSellerType,
} from "../types";

const MAKES = Array.from(new Set(CARS.map((c) => c.make)));
const MODELS = Array.from(new Set(CARS.map((c) => c.model)));

// ---------------------------------------------------------------------------
// Source-site detection
// ---------------------------------------------------------------------------
const KNOWN_SITES = [
  "cars.com",
  "autotrader.com",
  "cargurus.com",
  "carvana.com",
  "truecar.com",
  "edmunds.com",
];

export function detectSourceSite(rawUrl: string): string {
  let host: string;
  try {
    host = new URL(rawUrl.trim()).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "unknown";
  }
  const known = KNOWN_SITES.find((s) => host === s || host.endsWith("." + s));
  if (known) return known;
  // Any other valid host is treated as a generic dealer website.
  return host.includes(".") ? "dealer website" : "unknown";
}

// ---------------------------------------------------------------------------
// Field extraction helpers (work over any text "haystack")
// ---------------------------------------------------------------------------
function num(v: string | null | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(String(v).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function normalizeSeller(v?: string | null): ParsedSellerType | undefined {
  if (!v) return undefined;
  const s = v.toLowerCase();
  if (s.includes("cpo") || s.includes("certified")) return "cpo";
  if (s.includes("private") || s.includes("for sale by owner") || s.includes("fsbo"))
    return "private";
  if (s.includes("dealer")) return "dealer";
  return undefined;
}

function normalizeTitle(v?: string | null): string | undefined {
  if (!v) return undefined;
  const s = v.toLowerCase();
  if (s.includes("salvage")) return "salvage";
  if (s.includes("rebuilt")) return "rebuilt";
  if (s.includes("flood")) return "flood";
  if (s.includes("lemon")) return "lemon";
  if (s.includes("clean")) return "clean";
  return undefined;
}

function normalizeDamage(v?: string | null): string | undefined {
  if (!v) return undefined;
  const s = v.toLowerCase();
  if (s.includes("frame") || s.includes("structural")) return "frame";
  if (s.includes("major")) return "major";
  if (s.includes("minor")) return "minor";
  if (s.includes("no damage") || s.includes("none")) return "none";
  return undefined;
}

function extractYear(haystack: string): number | undefined {
  const m = haystack.match(/\b(19[9]\d|20[0-4]\d)\b/);
  if (!m) return undefined;
  const y = Number(m[1]);
  const max = new Date().getFullYear() + 1;
  return y >= 1990 && y <= max ? y : undefined;
}

function extractMake(haystack: string): string | undefined {
  return MAKES.find((m) => haystack.toLowerCase().includes(m.toLowerCase()));
}

function extractModel(haystack: string): string | undefined {
  // Longer model names first so "CX-5" wins over a bare token, etc.
  return [...MODELS]
    .sort((a, b) => b.length - a.length)
    .find((m) => haystack.toLowerCase().includes(m.toLowerCase()));
}

function extractTrim(text: string, model?: string): string | undefined {
  if (!model) return undefined;
  const re = new RegExp(`${model}\\s+([A-Za-z][A-Za-z0-9-]{1,14})`, "i");
  const m = text.match(re);
  const trim = m?.[1];
  // Reject obvious non-trims.
  if (!trim || /^(for|with|miles?|mi|clean|title)$/i.test(trim)) return undefined;
  return trim;
}

function extractMileage(haystack: string): number | undefined {
  const m = haystack.match(/([\d][\d,]{2,7})\s*(?:mi\b|miles|odometer|mileage)/i);
  return m ? num(m[1]) : undefined;
}

function extractPrice(haystack: string): number | undefined {
  const dollar = haystack.match(/\$\s*([\d,]{3,8})/);
  if (dollar) return num(dollar[1]);
  const labeled = haystack.match(/price[:\s]*\$?\s*([\d,]{3,8})/i);
  return labeled ? num(labeled[1]) : undefined;
}

function extractVin(haystack: string): string | undefined {
  const m = haystack.match(/\b([A-HJ-NPR-Z0-9]{17})\b/i);
  return m ? m[1].toUpperCase() : undefined;
}

function extractZip(haystack: string): string | undefined {
  // Prefer a zip preceded by a state abbreviation, else any 5-digit group.
  const stateZip = haystack.match(/\b[A-Z]{2}\s+(\d{5})\b/);
  if (stateZip) return stateZip[1];
  const m = haystack.match(/\b(\d{5})(?:-\d{4})?\b/);
  return m ? m[1] : undefined;
}

/** Compute confidence + missingFields from the important-field set. */
function finalize(listing: ParsedListing): ParsedListing {
  const present = (k: (typeof IMPORTANT_FIELDS)[number]) => {
    const v = listing[k];
    return v !== undefined && v !== null && v !== "";
  };
  listing.missingFields = IMPORTANT_FIELDS.filter((k) => !present(k));
  listing.confidence =
    IMPORTANT_FIELDS.filter(present).length / IMPORTANT_FIELDS.length;
  return listing;
}

// ---------------------------------------------------------------------------
// URL parser (query params authoritative, slug heuristics as fallback)
// ---------------------------------------------------------------------------
export class MockListingParser implements ListingParserProvider {
  readonly name = "mock-listing";

  canParse(): boolean {
    return true; // catch-all fallback parser
  }

  async parse(rawUrl: string): Promise<ParsedListing> {
    let url: URL;
    try {
      url = new URL(rawUrl.trim());
    } catch {
      return finalize({
        sourceUrl: rawUrl,
        sourceSite: "unknown",
        confidence: 0,
        missingFields: [],
      });
    }

    const q = url.searchParams;
    const slug = decodeURIComponent(url.pathname + " " + url.search)
      .replace(/[+_]/g, " ")
      .toLowerCase();

    const listing: ParsedListing = {
      sourceUrl: rawUrl,
      sourceSite: detectSourceSite(rawUrl),
      confidence: 0,
      missingFields: [],
    };

    listing.year = num(q.get("year")) ?? extractYear(slug);
    listing.make = q.get("make") ?? extractMake(slug);
    listing.model = q.get("model") ?? extractModel(slug);
    listing.trim = q.get("trim") ?? extractTrim(slug, listing.model);
    listing.mileage =
      num(q.get("mileage")) ?? num(q.get("miles")) ?? extractMileage(slug);
    listing.listingPrice =
      num(q.get("price")) ?? num(q.get("listingprice")) ?? extractPrice(slug);
    listing.vin = q.get("vin")?.toUpperCase() ?? extractVin(slug);
    listing.zipCode = q.get("zip") ?? q.get("zipcode") ?? extractZip(slug);
    listing.sellerType =
      normalizeSeller(q.get("seller") ?? q.get("sellertype")) ??
      normalizeSeller(slug);
    listing.titleStatus =
      normalizeTitle(q.get("title") ?? q.get("titlestatus")) ??
      normalizeTitle(slug);
    listing.damageHistory =
      normalizeDamage(q.get("damage")) ?? normalizeDamage(slug);

    return finalize(listing);
  }
}

// ---------------------------------------------------------------------------
// Raw pasted-text parser
// ---------------------------------------------------------------------------
export function parseRawListingText(text: string): ParsedListing {
  const listing: ParsedListing = {
    sourceUrl: "",
    sourceSite: "pasted text",
    rawText: text,
    confidence: 0,
    missingFields: [],
  };

  listing.year = extractYear(text);
  listing.make = extractMake(text);
  listing.model = extractModel(text);
  listing.trim = extractTrim(text, listing.model);
  listing.mileage = extractMileage(text);
  listing.listingPrice = extractPrice(text);
  listing.vin = extractVin(text);
  listing.zipCode = extractZip(text);
  listing.sellerType = normalizeSeller(text);
  listing.titleStatus = normalizeTitle(text);
  listing.damageHistory = normalizeDamage(text);

  return finalize(listing);
}
