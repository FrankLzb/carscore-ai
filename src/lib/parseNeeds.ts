// Deterministic fallback parser for natural-language car needs.
//
// This runs when no OPENAI_API_KEY is configured, or as a safety net if the AI
// returns something unusable. AI is *only* used to fill the same ParsedNeed
// shape — never to make price or buying decisions.

import type { ParsedNeed } from "./types";

const PRIORITY_KEYWORDS: Array<[RegExp, string]> = [
  [/reliab|depend|last/i, "reliability"],
  [/low\s*maintenance|cheap to (own|run|maintain)|easy to maintain/i, "low maintenance"],
  [/fuel|mpg|gas mileage|economy|efficient|hybrid/i, "fuel economy"],
  [/family|kids|space|roomy|seats?/i, "family space"],
  [/safe|safety/i, "safety"],
  [/comfort/i, "comfort"],
];

const BODY_KEYWORDS: Array<[RegExp, string]> = [
  [/sedan/i, "sedan"],
  [/compact suv|small suv|crossover/i, "compact SUV"],
  [/\bsuv\b/i, "SUV"],
  [/hatch/i, "hatchback"],
  [/truck|pickup/i, "truck"],
  [/minivan|van/i, "minivan"],
];

/** Extract a dollar amount like "$20k", "20,000", "20000". */
function parseMoney(token: string): number | null {
  const m = token.match(/\$?\s*([\d,]+(?:\.\d+)?)\s*(k|grand)?/i);
  if (!m) return null;
  let n = Number(m[1].replace(/,/g, ""));
  if (Number.isNaN(n)) return null;
  if (m[2]) n *= 1000;
  // Heuristic: a bare "20" almost certainly means $20k in this context.
  if (n < 1000) n *= 1000;
  return n;
}

function extractBudget(text: string): { min: number; max: number } {
  // Range: "between 15k and 20k", "15,000-20,000"
  const range = text.match(
    /\$?\s*[\d,.]+\s*(?:k|grand)?\s*(?:-|to|and)\s*\$?\s*[\d,.]+\s*(?:k|grand)?/i
  );
  if (range) {
    const parts = range[0].split(/-|to|and/i);
    const a = parseMoney(parts[0]);
    const b = parseMoney(parts[1]);
    if (a && b) return { min: Math.min(a, b), max: Math.max(a, b) };
  }

  // Single anchor: "around $20k", "under 25000", "about 18k".
  const single = text.match(/(around|about|under|below|max|up to|~)?\s*\$\s*[\d,.]+\s*(?:k|grand)?/i)
    || text.match(/(around|about|under|below|max|up to|~)\s*[\d,.]+\s*(?:k|grand)?/i)
    || text.match(/[\d,.]+\s*(?:k|grand)\b/i);
  if (single) {
    const n = parseMoney(single[0]);
    if (n) {
      const isCeiling = /under|below|max|up to/i.test(single[0]);
      if (isCeiling) return { min: Math.round(n * 0.7), max: n };
      // "around X" => +/-10%
      return { min: Math.round(n * 0.9), max: Math.round(n * 1.1) };
    }
  }

  // Default budget if nothing found.
  return { min: 12000, max: 20000 };
}

function detectUsage(text: string): string {
  if (/commut|work|daily driver/i.test(text)) return "commuting";
  if (/family|kids/i.test(text)) return "family";
  if (/road trip|travel|long drive/i.test(text)) return "travel";
  if (/haul|tow|work truck|cargo/i.test(text)) return "utility";
  if (/city|urban|park/i.test(text)) return "city driving";
  return "commuting";
}

export function parseNeedFallback(text: string): ParsedNeed {
  const { min, max } = extractBudget(text);

  const priorities = PRIORITY_KEYWORDS.filter(([re]) => re.test(text)).map(
    ([, label]) => label
  );
  if (priorities.length === 0) priorities.push("reliability", "low maintenance");

  const preferred_body_types = BODY_KEYWORDS.filter(([re]) => re.test(text)).map(
    ([, label]) => label
  );

  const avoid: string[] = [];
  if (/luxury|bmw|mercedes|audi/i.test(text) && /budget|cheap|afford/i.test(text)) {
    avoid.push("old luxury cars");
  }
  if (max <= 22000) {
    avoid.push("high repair cost vehicles");
  }
  if (/no truck|not a truck/i.test(text)) avoid.push("trucks");

  return {
    budget_min: min,
    budget_max: max,
    usage: detectUsage(text),
    priorities: Array.from(new Set(priorities)),
    avoid: Array.from(new Set(avoid)),
    preferred_body_types: Array.from(new Set(preferred_body_types)),
  };
}

/** Validate/normalize an AI-returned object into a safe ParsedNeed. */
export function coerceParsedNeed(raw: unknown, originalText: string): ParsedNeed {
  const fallback = parseNeedFallback(originalText);
  if (!raw || typeof raw !== "object") return fallback;
  const o = raw as Record<string, unknown>;

  const num = (v: unknown, d: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : d;
  const strArr = (v: unknown, d: string[]) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : d;

  let budget_min = num(o.budget_min, fallback.budget_min);
  let budget_max = num(o.budget_max, fallback.budget_max);
  if (budget_min > budget_max) [budget_min, budget_max] = [budget_max, budget_min];

  return {
    budget_min,
    budget_max,
    usage: typeof o.usage === "string" ? o.usage : fallback.usage,
    priorities: strArr(o.priorities, fallback.priorities),
    avoid: strArr(o.avoid, fallback.avoid),
    preferred_body_types: strArr(o.preferred_body_types, fallback.preferred_body_types),
  };
}
