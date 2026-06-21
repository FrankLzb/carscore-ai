import type { AdjustmentSeverity, PricingResult } from "@/lib/types";
import { usd, signedUsd } from "@/lib/format";
import { DEMO_PRICING_DISCLAIMER } from "@/lib/disclaimers";

const SEVERITY_TEXT: Record<AdjustmentSeverity, string> = {
  positive: "text-good",
  neutral: "text-slate-600",
  warning: "text-warn",
  danger: "text-bad",
};

/**
 * Reusable price breakdown: base market price, each adjustment line (color-coded
 * by severity), the final fair-price estimate, and how the listing compares.
 */
export default function PriceBreakdown({ pricing }: { pricing: PricingResult }) {
  const {
    baseMarketPrice,
    adjustments,
    fairPrice,
    suggestedRange,
    listingPrice,
    differenceVsListing,
  } = pricing;

  const over = differenceVsListing > 0;
  const under = differenceVsListing < 0;

  return (
    <div className="card p-6">
      <h3 className="text-lg font-bold">Fair price estimate</h3>
      <p className="mt-1 text-sm text-slate-500">
        How we get from market value to a fair price for this specific car.
      </p>

      <dl className="mt-4 divide-y divide-slate-100 text-sm">
        <div className="flex items-center justify-between py-2">
          <dt className="text-slate-600">Base clean-title market price</dt>
          <dd className="font-semibold tabular-nums">{usd(baseMarketPrice)}</dd>
        </div>

        {adjustments.map((a, i) => (
          <div key={i} className="flex items-start justify-between gap-4 py-2">
            <dt className="text-slate-600">
              {a.label}
              {a.reason && (
                <span className="mt-0.5 block text-xs text-slate-400">
                  {a.reason}
                </span>
              )}
            </dt>
            <dd
              className={`shrink-0 font-semibold tabular-nums ${SEVERITY_TEXT[a.severity]}`}
            >
              {signedUsd(a.amount)}
            </dd>
          </div>
        ))}

        <div className="flex items-center justify-between py-3">
          <dt className="font-bold">Estimated fair price</dt>
          <dd className="text-lg font-extrabold tabular-nums text-brand-700">
            {usd(fairPrice)}
          </dd>
        </div>
      </dl>

      <div className="mt-2 rounded-xl bg-slate-50 p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">Suggested buying range</span>
          <span className="font-semibold tabular-nums">
            {usd(suggestedRange.low)} – {usd(suggestedRange.high)}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between text-sm">
          <span className="text-slate-600">Listing price</span>
          <span className="font-semibold tabular-nums">{usd(listingPrice)}</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-sm">
          <span className="text-slate-600">
            {over ? "Overpriced by" : under ? "Below fair price by" : "Difference"}
          </span>
          <span
            className={`font-bold tabular-nums ${
              over ? "text-warn" : under ? "text-good" : "text-slate-700"
            }`}
          >
            {differenceVsListing === 0 ? "$0" : signedUsd(differenceVsListing)}
          </span>
        </div>
      </div>

      {/* Demo data disclaimer */}
      <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
        {DEMO_PRICING_DISCLAIMER}
      </p>
    </div>
  );
}
