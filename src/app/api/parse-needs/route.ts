import { NextRequest, NextResponse } from "next/server";
import { coerceParsedNeed, parseNeedFallback } from "@/lib/parseNeeds";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `You convert a car shopper's free-text description into structured search filters.
Return ONLY a JSON object with exactly these keys:
{
  "budget_min": number,        // USD
  "budget_max": number,        // USD
  "usage": string,             // e.g. "commuting", "family", "utility"
  "priorities": string[],      // e.g. ["reliability","low maintenance","fuel economy"]
  "avoid": string[],           // e.g. ["old luxury cars","high repair cost vehicles"]
  "preferred_body_types": string[] // e.g. ["sedan","compact SUV"]
}
Rules: infer a reasonable budget range if only one number is given (±10%).
Do NOT recommend specific models. Do NOT include any price or buying advice.
Output JSON only, no prose.`;

/**
 * Parse a natural-language need into a ParsedNeed.
 * Uses OpenAI when OPENAI_API_KEY is set; otherwise a deterministic fallback.
 * AI here is ONLY used to structure the request — never to price or decide.
 */
export async function POST(req: NextRequest) {
  let text = "";
  try {
    const body = await req.json();
    text = typeof body?.text === "string" ? body.text : "";
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!text.trim()) {
    return NextResponse.json({ error: "Empty input" }, { status: 400 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      need: parseNeedFallback(text),
      source: "fallback",
    });
  }

  try {
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: text },
        ],
      }),
    });

    if (!res.ok) throw new Error(`OpenAI ${res.status}`);
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(content);
    const need = coerceParsedNeed(parsed, text);
    return NextResponse.json({ need, source: "openai" });
  } catch (err) {
    // Never fail the user flow because of AI — fall back to rules.
    return NextResponse.json({
      need: parseNeedFallback(text),
      source: "fallback",
      warning: "AI parsing unavailable; used rule-based parser.",
    });
  }
}
