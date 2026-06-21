import { NextRequest, NextResponse } from "next/server";
import { decodeVin } from "@/lib/providers/nhtsaVinProvider";

export const runtime = "nodejs";

/**
 * Decode a VIN via NHTSA (server-side).
 *
 * VIN decode ONLY fills vehicle details — it never affects price, score, or the
 * buy/avoid decision. Body: { vin: string }.
 */
export async function POST(req: NextRequest) {
  let vin = "";
  try {
    const body = await req.json();
    vin = typeof body?.vin === "string" ? body.vin : "";
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await decodeVin(vin);
  if (!result.ok) {
    const status = result.error === "invalid_vin" ? 400 : 502;
    return NextResponse.json(
      { error: result.error, message: result.message },
      { status }
    );
  }

  return NextResponse.json({ vehicle: result.vehicle });
}
