import type {
  ComparableListing,
  MarketComparison,
  MarketStatus,
} from "@/lib/comparables/types";
import { marketStatusLabel, marketStatusExplanation } from "@/lib/comparables";
import { usd, signedUsd, formatSellerType } from "@/lib/format";

const STATUS_STYLES: Record<MarketStatus, { bg: string; text: string }> = {
  below_market: { bg: "bg-good/10", text: "text-good" },
  near_market: { bg: "bg-brand-50", text: "text-brand-700" },
  above_market: { bg: "bg-warn/10", text: "text-warn" },
};

/** "Similar cars near you" — comp list + market summary + plain-English copy. */
export default function ComparablesCard({
  comparison,
  listings,
}: {
  comparison: MarketComparison;
  listings: ComparableListing[];
}) {
  if (comparison.count === 0) return null;
  const s = STATUS_STYLES[comparison.marketStatus];

  return (
    <div className="card p-6">
      <h3 className="text-lg font-bold">Similar cars near you</h3>
      <p className="mt-1 text-sm text-slate-500">
        {comparison.count} comparable clean-title listings, used to support the
        fair-price estimate.
      </p>

      {/* Market summary */}
      <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">
        <Row label="Median market price" value={usd(comparison.medianPrice)} />
        <Row
          label="Mileage-adjusted market price"
          value={usd(comparison.mileageAdjustedPrice)}
        />
        <Row label="Your listing price" value={usd(comparison.listingPrice)} />
        <Row
          label="Difference"
          value={signedUsd(comparison.differenceFromMarket)}
          valueClass={
            comparison.differenceFromMarket > 0
              ? "text-warn"
              : comparison.differenceFromMarket < 0
              ? "text-good"
              : "text-slate-700"
          }
        />
        <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2">
          <span className="text-slate-600">Market status</span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${s.bg} ${s.text}`}
          >
            {marketStatusLabel(comparison.marketStatus)} ·{" "}
            {comparison.pricePercentile}th pct
          </span>
        </div>
      </div>

      <p className={`mt-3 text-sm ${s.text}`}>
        {marketStatusExplanation(comparison.marketStatus)}
      </p>

      {/* Comparable listings table */}
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">Vehicle</th>
              <th className="px-3 py-2 text-right font-semibold">Mileage</th>
              <th className="px-3 py-2 text-right font-semibold">Distance</th>
              <th className="px-3 py-2 text-left font-semibold">Seller</th>
              <th className="px-3 py-2 text-left font-semibold">Source</th>
              <th className="px-3 py-2 text-right font-semibold">Price</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {listings.map((l, i) => (
              <tr key={i} className="text-slate-700">
                <td className="px-3 py-2">
                  {l.year} {l.make} {l.model}
                  {l.trim ? ` ${l.trim}` : ""}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {l.mileage.toLocaleString()}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {l.distanceMiles} mi
                </td>
                <td className="px-3 py-2">{formatSellerType(l.sellerType)}</td>
                <td className="px-3 py-2">{l.source}</td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">
                  {usd(l.price)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs text-slate-400">
        Comparable listings are used to support the fair price estimate.
        Real-time provider integration is planned.
      </p>
    </div>
  );
}

function Row({
  label,
  value,
  valueClass = "text-slate-800",
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="mt-1 flex items-center justify-between first:mt-0">
      <span className="text-slate-600">{label}</span>
      <span className={`font-semibold tabular-nums ${valueClass}`}>{value}</span>
    </div>
  );
}
