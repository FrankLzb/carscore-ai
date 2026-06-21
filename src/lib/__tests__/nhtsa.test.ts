import { describe, it, expect, vi, afterEach } from "vitest";
import {
  isValidVin,
  normalizeNhtsaResult,
  fillEmptyVehicleFields,
  decodeVin,
} from "@/lib/providers/nhtsaVinProvider";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(impl: () => Promise<unknown> | unknown) {
  vi.stubGlobal("fetch", vi.fn(impl as never));
}

describe("isValidVin", () => {
  it("accepts a valid 17-char VIN", () => {
    expect(isValidVin("1HGCV1F34LA123456")).toBe(true);
    expect(isValidVin(" 4t1bf1fk5hu123456 ")).toBe(true); // trims + case-insensitive
  });
  it("rejects wrong length", () => {
    expect(isValidVin("1HGCV1F34LA12345")).toBe(false); // 16
    expect(isValidVin("1HGCV1F34LA1234567")).toBe(false); // 18
  });
  it("rejects I, O, Q", () => {
    expect(isValidVin("1HGCV1F34LA12345I")).toBe(false);
    expect(isValidVin("1HGCV1F34LA12345O")).toBe(false);
    expect(isValidVin("1HGCV1F34LA12345Q")).toBe(false);
  });
});

describe("normalizeNhtsaResult", () => {
  it("normalizes raw NHTSA fields", () => {
    const v = normalizeNhtsaResult("1hgcv1f34la123456", {
      ModelYear: "2020",
      Make: "HONDA",
      Model: "Accord",
      Trim: "Sport",
      BodyClass: "Sedan/Saloon",
      Manufacturer: "HONDA OF AMERICA MFG., INC.",
    });
    expect(v).toMatchObject({
      vin: "1HGCV1F34LA123456",
      year: 2020,
      make: "Honda", // title-cased from "HONDA"
      model: "Accord",
      trim: "Sport",
      bodyType: "Sedan/Saloon",
      source: "nhtsa",
    });
    expect(v.manufacturer).toBeTruthy();
  });

  it("drops empty / 'Not Applicable' / '0' values", () => {
    const v = normalizeNhtsaResult("1HGCV1F34LA123456", {
      ModelYear: "0",
      Make: "",
      Model: "Not Applicable",
      Trim: "  ",
    });
    expect(v.year).toBeUndefined();
    expect(v.make).toBeUndefined();
    expect(v.model).toBeUndefined();
    expect(v.trim).toBeUndefined();
  });

  it("title-cases hyphenated makes", () => {
    const v = normalizeNhtsaResult("1HGCV1F34LA123456", { Make: "MERCEDES-BENZ" });
    expect(v.make).toBe("Mercedes-Benz");
  });
});

describe("fillEmptyVehicleFields", () => {
  it("fills only empty fields, never overwriting user input", () => {
    const out = fillEmptyVehicleFields(
      { year: "", make: "Honda", model: "", trim: "" },
      { year: 2020, make: "Toyota", model: "Accord", trim: "Sport" }
    );
    expect(out).toEqual({
      year: "2020", // was empty → filled
      make: "Honda", // user value kept
      model: "Accord", // was empty → filled
      trim: "Sport",
    });
  });

  it("leaves fields empty when nothing decoded", () => {
    const out = fillEmptyVehicleFields(
      { year: "", make: "", model: "", trim: "" },
      {}
    );
    expect(out).toEqual({ year: "", make: "", model: "", trim: "" });
  });
});

describe("decodeVin", () => {
  it("returns invalid_vin without calling the network", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const r = await decodeVin("BADVIN");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("invalid_vin");
    expect(spy).not.toHaveBeenCalled();
  });

  it("returns a normalized vehicle on success", async () => {
    stubFetch(() => ({
      ok: true,
      json: async () => ({ Results: [{ ModelYear: "2019", Make: "TOYOTA", Model: "Camry" }] }),
    }));
    const r = await decodeVin("4T1BF1FK5HU123456");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.vehicle.year).toBe(2019);
      expect(r.vehicle.make).toBe("Toyota");
      expect(r.vehicle.model).toBe("Camry");
      expect(r.vehicle.source).toBe("nhtsa");
    }
  });

  it("returns not_found when NHTSA has no usable result", async () => {
    stubFetch(() => ({
      ok: true,
      json: async () => ({ Results: [{ ModelYear: "0", Make: "", Model: "" }] }),
    }));
    const r = await decodeVin("4T1BF1FK5HU123456");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("not_found");
  });

  it("returns unavailable on a non-ok response", async () => {
    stubFetch(() => ({ ok: false, json: async () => ({}) }));
    const r = await decodeVin("4T1BF1FK5HU123456");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("unavailable");
  });

  it("returns unavailable when fetch throws", async () => {
    stubFetch(() => {
      throw new Error("network down");
    });
    const r = await decodeVin("4T1BF1FK5HU123456");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe("unavailable");
  });
});
