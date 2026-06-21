import type { Decision, RiskLevel } from "./types";

export function usd(n: number): string {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

/**
 * Human-friendly seller-type label, consistent across the app.
 * Accepts either form ("certified"/"cpo", "private", "dealer").
 */
export function formatSellerType(s: string): string {
  switch (s.toLowerCase()) {
    case "cpo":
    case "certified":
      return "CPO";
    case "private":
      return "Private Seller";
    case "dealer":
      return "Dealer";
    default:
      return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }
}

/** Signed currency, e.g. "-$600" or "+$400". */
export function signedUsd(n: number): string {
  const sign = n > 0 ? "+" : n < 0 ? "-" : "";
  return `${sign}${usd(Math.abs(n))}`;
}

/** Tailwind classes for the risk/decision color system. */
export const RISK_STYLES: Record<RiskLevel, { bg: string; text: string; label: string }> = {
  low: { bg: "bg-good/10", text: "text-good", label: "Low risk" },
  medium: { bg: "bg-caution/15", text: "text-yellow-700", label: "Medium risk" },
  elevated: { bg: "bg-warn/10", text: "text-warn", label: "Elevated risk" },
  high: { bg: "bg-bad/10", text: "text-bad", label: "High risk" },
};

export const DECISION_STYLES: Record<
  Decision,
  { bg: string; text: string; ring: string }
> = {
  Buy: { bg: "bg-good/10", text: "text-good", ring: "ring-good/30" },
  "Fair Deal / Consider": {
    bg: "bg-caution/15",
    text: "text-yellow-700",
    ring: "ring-caution/40",
  },
  Overpriced: { bg: "bg-warn/10", text: "text-warn", ring: "ring-warn/30" },
  Avoid: { bg: "bg-bad/10", text: "text-bad", ring: "ring-bad/30" },
};

/** Score → color for the score ring. */
export function scoreColor(score: number): string {
  if (score >= 85) return "text-good";
  if (score >= 70) return "text-yellow-600";
  if (score >= 60) return "text-warn";
  return "text-bad";
}
