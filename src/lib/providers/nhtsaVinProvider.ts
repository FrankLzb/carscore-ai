// Real NHTSA VIN decode integration.
//
// Uses the public, key-free NHTSA vPIC API to turn a VIN into vehicle details
// (year/make/model/trim/body/manufacturer). This is the FIRST real data source
// in the app.
//
// Scope (product rule): VIN decode only helps FILL vehicle details. It does NOT
// influence price, score, the Buy/Avoid decision, or title/accident history —
// those remain deterministic and come from user input / comparables / future
// vehicle-history providers.

export type NhtsaVehicle = {
  vin: string;
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  bodyType?: string;
  manufacturer?: string;
  source: "nhtsa";
};

export type VinDecodeError = "invalid_vin" | "not_found" | "unavailable";

export type VinDecodeResult =
  | { ok: true; vehicle: NhtsaVehicle }
  | { ok: false; error: VinDecodeError; message: string };

const VPIC_URL = "https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues";

/** A VIN is 17 chars, letters/digits, excluding I, O, and Q. */
export function isValidVin(vin: string): boolean {
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin.trim().toUpperCase());
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(/(\s|-)/)
    .map((part) => (/^[a-z]/.test(part) ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join("");
}

/** Pure: normalize a raw NHTSA Results[0] object into our shape (no network). */
export function normalizeNhtsaResult(
  vin: string,
  raw: Record<string, string>
): NhtsaVehicle {
  const clean = (v?: string) => {
    const t = v?.trim();
    return t && t !== "Not Applicable" && t !== "0" ? t : undefined;
  };
  const yearStr = clean(raw.ModelYear);
  const yearNum = yearStr ? Number(yearStr) : NaN;
  const make = clean(raw.Make);

  return {
    vin: vin.trim().toUpperCase(),
    year: Number.isFinite(yearNum) && yearNum > 0 ? yearNum : undefined,
    make: make ? titleCase(make) : undefined,
    model: clean(raw.Model),
    trim: clean(raw.Trim),
    bodyType: clean(raw.BodyClass),
    manufacturer: clean(raw.Manufacturer) ?? clean(raw.ManufacturerName),
    source: "nhtsa",
  };
}

/** Decode a VIN via NHTSA. Returns a structured ok/error result (never throws). */
export async function decodeVin(vin: string): Promise<VinDecodeResult> {
  const v = vin.trim().toUpperCase();
  if (!isValidVin(v)) {
    return {
      ok: false,
      error: "invalid_vin",
      message: "VIN must be 17 characters (letters and digits, no I, O, or Q).",
    };
  }

  let raw: Record<string, string> | undefined;
  try {
    const res = await fetch(`${VPIC_URL}/${encodeURIComponent(v)}?format=json`, {
      // VIN decode is stable — cache for a day.
      next: { revalidate: 60 * 60 * 24 },
    });
    if (!res.ok) {
      return {
        ok: false,
        error: "unavailable",
        message: "VIN lookup service is unavailable. Please try again later.",
      };
    }
    const json = (await res.json()) as { Results?: Array<Record<string, string>> };
    raw = json.Results?.[0];
  } catch {
    return {
      ok: false,
      error: "unavailable",
      message: "VIN lookup service is unavailable. Please try again later.",
    };
  }

  if (!raw) {
    return { ok: false, error: "not_found", message: "No vehicle found for that VIN." };
  }

  const vehicle = normalizeNhtsaResult(v, raw);
  if (!vehicle.year && !vehicle.make && !vehicle.model) {
    return {
      ok: false,
      error: "not_found",
      message: "No vehicle details found for that VIN.",
    };
  }

  return { ok: true, vehicle };
}

/**
 * Pure: fill ONLY empty vehicle fields from a decode result, never overwriting
 * what the user already entered. Operates on the form's string fields.
 */
export function fillEmptyVehicleFields(
  current: { year: string; make: string; model: string; trim: string },
  decoded: { year?: number; make?: string; model?: string; trim?: string }
): { year: string; make: string; model: string; trim: string } {
  return {
    year: current.year || (decoded.year ? String(decoded.year) : ""),
    make: current.make || decoded.make || "",
    model: current.model || decoded.model || "",
    trim: current.trim || decoded.trim || "",
  };
}
