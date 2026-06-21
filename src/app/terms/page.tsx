import type { Metadata } from "next";
import { TERMS } from "@/data/terms";
import { RISK_STYLES } from "@/lib/format";

export const metadata: Metadata = {
  title: "Used-Car Buying Terms Explained | CarScore AI",
  description:
    "Plain-English definitions of clean title, salvage, rebuilt, frame damage, APR, doc fees, PPI and more — with risk level, price impact, and what to check.",
};

const CATEGORY_LABELS: Record<string, string> = {
  title: "Title & branding",
  damage: "Damage & history",
  paperwork: "Paperwork",
  pricing: "Price & fees",
  buying: "Buying process",
};

const CATEGORY_ORDER = ["title", "damage", "paperwork", "pricing", "buying"];

export default function TermsPage() {
  const grouped = CATEGORY_ORDER.map((cat) => ({
    cat,
    terms: TERMS.filter((t) => t.category === cat),
  })).filter((g) => g.terms.length > 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">
        Car-buying terms, explained
      </h1>
      <p className="mt-2 max-w-2xl text-slate-600">
        The words on a listing or in a dealership can be confusing. Here&apos;s
        what the common ones mean, how risky they are, how they affect price, and
        what you should check.
      </p>

      {grouped.map((g) => (
        <section key={g.cat} className="mt-10">
          <h2 className="text-xl font-bold text-slate-800">
            {CATEGORY_LABELS[g.cat]}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {g.terms.map((t) => {
              const r = RISK_STYLES[t.risk];
              return (
                <div key={t.term} className="card flex flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold">{t.term}</h3>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.bg} ${r.text}`}
                    >
                      {r.label}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{t.meaning}</p>
                  <dl className="mt-3 space-y-1.5 text-sm">
                    <div>
                      <dt className="inline font-semibold text-slate-700">
                        Price impact:{" "}
                      </dt>
                      <dd className="inline text-slate-600">{t.priceImpact}</dd>
                    </div>
                    <div>
                      <dt className="inline font-semibold text-slate-700">
                        Check:{" "}
                      </dt>
                      <dd className="inline text-slate-600">{t.check}</dd>
                    </div>
                  </dl>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
