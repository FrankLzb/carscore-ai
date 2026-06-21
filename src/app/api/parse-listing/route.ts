import { NextRequest, NextResponse } from "next/server";
import {
  isValidListingUrl,
  parseListingUrl,
  parseRawListingText,
} from "@/lib/listings";

export const runtime = "nodejs";

/**
 * Parse a listing into structured fields — from a URL or pasted raw text.
 *
 * URL parsing is server-side on purpose: real per-site scraping must run on the
 * server (CORS, headers, rate limits). The MVP uses a deterministic mock parser
 * with regex extraction — no AI, no scraping of protected sites.
 *
 * Body: { url: string } OR { text: string }.
 */
export async function POST(req: NextRequest) {
  let url = "";
  let text = "";
  try {
    const body = await req.json();
    url = typeof body?.url === "string" ? body.url : "";
    text = typeof body?.text === "string" ? body.text : "";
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (text.trim()) {
    return NextResponse.json({ listing: parseRawListingText(text) });
  }

  if (url.trim()) {
    if (!isValidListingUrl(url)) {
      return NextResponse.json(
        { error: "Please enter a valid http(s) listing URL." },
        { status: 400 }
      );
    }
    const listing = await parseListingUrl(url);
    return NextResponse.json({ listing });
  }

  return NextResponse.json(
    { error: "Provide a listing URL or pasted listing text." },
    { status: 400 }
  );
}
