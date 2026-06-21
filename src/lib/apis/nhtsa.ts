// NHTSA integration helpers.
//
// These wrap public, key-free NHTSA endpoints. They are optional for the MVP
// (the analysis form lets users enter make/model/year directly) but are wired
// so VIN decode and recall lookup can be turned on without touching the UI.

export interface DecodedVin {
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  bodyClass?: string;
  raw?: unknown;
}

const VIN_DECODE_URL =
  "https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues";
const RECALL_URL =
  "https://api.nhtsa.gov/recalls/recallsByVehicle";

/** Decode a VIN via NHTSA vPIC. Returns best-effort fields. */
export async function decodeVin(vin: string): Promise<DecodedVin> {
  const res = await fetch(`${VIN_DECODE_URL}/${encodeURIComponent(vin)}?format=json`, {
    // Cache aggressively; VIN decode is stable.
    next: { revalidate: 60 * 60 * 24 },
  });
  if (!res.ok) throw new Error(`NHTSA VIN decode failed: ${res.status}`);
  const json = (await res.json()) as { Results?: Array<Record<string, string>> };
  const r = json.Results?.[0] ?? {};
  return {
    year: r.ModelYear ? Number(r.ModelYear) : undefined,
    make: r.Make || undefined,
    model: r.Model || undefined,
    trim: r.Trim || undefined,
    bodyClass: r.BodyClass || undefined,
    raw: r,
  };
}

export interface RecallSummary {
  count: number;
  campaigns: Array<{ component?: string; summary?: string; date?: string }>;
}

/** Look up open recall campaigns by make/model/year. */
export async function lookupRecalls(
  make: string,
  model: string,
  year: number
): Promise<RecallSummary> {
  const url = `${RECALL_URL}?make=${encodeURIComponent(make)}&model=${encodeURIComponent(
    model
  )}&modelYear=${year}`;
  const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 } });
  if (!res.ok) throw new Error(`NHTSA recall lookup failed: ${res.status}`);
  const json = (await res.json()) as {
    results?: Array<{ Component?: string; Summary?: string; ReportReceivedDate?: string }>;
  };
  const results = json.results ?? [];
  return {
    count: results.length,
    campaigns: results.slice(0, 10).map((c) => ({
      component: c.Component,
      summary: c.Summary,
      date: c.ReportReceivedDate,
    })),
  };
}
