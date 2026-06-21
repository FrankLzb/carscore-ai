import { describe, it, expect } from "vitest";
import {
  parseListingUrl,
  parseRawListingText,
  isValidListingUrl,
  detectSourceSite,
} from "@/lib/listings";

describe("isValidListingUrl", () => {
  it("accepts http(s) URLs", () => {
    expect(isValidListingUrl("https://www.cars.com/x")).toBe(true);
    expect(isValidListingUrl("http://cars.com")).toBe(true);
  });
  it("rejects junk", () => {
    expect(isValidListingUrl("not a url")).toBe(false);
    expect(isValidListingUrl("ftp://x")).toBe(false);
    expect(isValidListingUrl("")).toBe(false);
  });
});

describe("source site detection", () => {
  it.each([
    ["https://www.cars.com/vehicledetail/abc", "cars.com"],
    ["https://www.autotrader.com/cars-for-sale/x", "autotrader.com"],
    ["https://www.cargurus.com/Cars/x", "cargurus.com"],
    ["https://www.bobsmotorsofboston.com/inventory/x", "dealer website"],
  ])("%s => %s", (url, site) => {
    expect(detectSourceSite(url)).toBe(site);
  });

  it("returns unknown for an invalid URL", () => {
    expect(detectSourceSite("not a url")).toBe("unknown");
  });
});

describe("parseListingUrl — query-param URL (full extraction)", () => {
  it("extracts all key fields with full confidence", async () => {
    const r = await parseListingUrl(
      "https://www.cars.com/vehicledetail?year=2019&make=Toyota&model=Camry&trim=SE&mileage=78000&price=21900&zip=90210&seller=dealer&title=clean&damage=minor&vin=4T1BF1FK5HU123456"
    );
    expect(r.sourceSite).toBe("cars.com");
    expect(r.year).toBe(2019);
    expect(r.make).toBe("Toyota");
    expect(r.model).toBe("Camry");
    expect(r.mileage).toBe(78000);
    expect(r.listingPrice).toBe(21900);
    expect(r.zipCode).toBe("90210");
    expect(r.sellerType).toBe("dealer");
    expect(r.titleStatus).toBe("clean");
    expect(r.damageHistory).toBe("minor");
    expect(r.vin).toBe("4T1BF1FK5HU123456");
    expect(r.missingFields).toHaveLength(0);
    expect(r.confidence).toBe(1);
  });
});

describe("parseListingUrl — missing field detection", () => {
  it("flags fields not present in a slug-only URL", async () => {
    const r = await parseListingUrl(
      "https://www.cargurus.com/Cars/inventorylisting/2018-mazda-cx-5-grand-touring/"
    );
    expect(r.sourceSite).toBe("cargurus.com");
    expect(r.year).toBe(2018);
    expect(r.make).toBe("Mazda");
    expect(r.model).toBe("CX-5");
    expect(r.missingFields).toEqual(
      expect.arrayContaining([
        "mileage",
        "listingPrice",
        "zipCode",
        "titleStatus",
        "damageHistory",
        "vin",
      ])
    );
    expect(r.confidence).toBeGreaterThan(0);
    expect(r.confidence).toBeLessThan(1);
  });

  it("returns zero confidence and all fields missing for an invalid URL", async () => {
    const r = await parseListingUrl("not a url");
    expect(r.confidence).toBe(0);
    expect(r.missingFields).toContain("make");
  });
});

describe("parseRawListingText", () => {
  const sample = `2020 Honda Accord Sport
58,000 miles
$21,900
Clean title
Minor damage
VIN: 1HGCV1F34LA123456
Dealer in Boston, MA 02115`;

  it("extracts structured fields from pasted text", () => {
    const r = parseRawListingText(sample);
    expect(r.sourceSite).toBe("pasted text");
    expect(r.year).toBe(2020);
    expect(r.make).toBe("Honda");
    expect(r.model).toBe("Accord");
    expect(r.trim).toBe("Sport");
    expect(r.mileage).toBe(58000);
    expect(r.listingPrice).toBe(21900);
    expect(r.titleStatus).toBe("clean");
    expect(r.damageHistory).toBe("minor");
    expect(r.vin).toBe("1HGCV1F34LA123456");
    expect(r.zipCode).toBe("02115");
    expect(r.sellerType).toBe("dealer");
    expect(r.missingFields).toHaveLength(0);
    expect(r.confidence).toBe(1);
    expect(r.rawText).toBe(sample);
  });

  it("flags missing fields in sparse text", () => {
    const r = parseRawListingText("2017 Toyota Corolla, runs great");
    expect(r.year).toBe(2017);
    expect(r.make).toBe("Toyota");
    expect(r.model).toBe("Corolla");
    expect(r.missingFields).toContain("listingPrice");
    expect(r.missingFields).toContain("mileage");
  });
});
