"use client";

import { useState } from "react";
import Link from "next/link";
import { recommendCars } from "@/lib/recommend";
import { SAMPLE_NEED_TEXT } from "@/lib/mockData";
import { usd } from "@/lib/format";
import type { ParsedNeed, Recommendation } from "@/lib/types";

const ROLE_STYLE: Record<string, string> = {
  "Best overall": "bg-good/10 text-good",
  "Budget choice": "bg-brand-50 text-brand-700",
  "Small SUV": "bg-brand-50 text-brand-700",
  Family: "bg-brand-50 text-brand-700",
  "Fuel sipper": "bg-brand-50 text-brand-700",
  Avoid: "bg-bad/10 text-bad",
};

export default function RecommendPage() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [need, setNeed] = useState<ParsedNeed | null>(null);
  const [source, setSource] = useState<string>("");
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/parse-needs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Something went wrong");
      const parsed = data.need as ParsedNeed;
      setNeed(parsed);
      setSource(data.source);
      setRecs(recommendCars(parsed));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">
        Tell us what you need
      </h1>
      <p className="mt-2 text-slate-600">
        Write it like you&apos;d say it to a friend. AI turns your sentence into
        structured filters; the actual model picks come from transparent rules.
      </p>

      <form onSubmit={handleSubmit} className="card mt-6 p-6">
        <label htmlFor="need" className="label">
          Your situation
        </label>
        <textarea
          id="need"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="e.g. I just graduated, budget around $20k, want a reliable car for commuting with low maintenance and good gas mileage."
          className="input resize-none"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? "Analyzing…" : "Get recommendations"}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setText(SAMPLE_NEED_TEXT)}
          >
            Use an example
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-bad">{error}</p>}
      </form>

      {need && (
        <section className="mt-8">
          {/* Parsed filters */}
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">What we understood</h2>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
                parsed by {source === "openai" ? "AI" : "rules (no AI key set)"}
              </span>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Budget">
                {usd(need.budget_min)} – {usd(need.budget_max)}
              </Field>
              <Field label="Main use">{need.usage}</Field>
              <Field label="Priorities">
                <Chips items={need.priorities} />
              </Field>
              <Field label="Preferred body types">
                <Chips items={need.preferred_body_types} empty="No preference" />
              </Field>
              {need.avoid.length > 0 && (
                <Field label="Avoid">
                  <Chips items={need.avoid} tone="bad" />
                </Field>
              )}
            </div>
          </div>

          {/* Recommendations */}
          <h2 className="mt-8 text-xl font-bold">Recommended for you</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {recs.map((rec, i) => (
              <div
                key={i}
                className={`card p-5 ${
                  rec.role === "Avoid" ? "border-bad/30" : ""
                }`}
              >
                <span
                  className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                    ROLE_STYLE[rec.role] || "bg-slate-100 text-slate-600"
                  }`}
                >
                  {rec.role}
                </span>
                {rec.car && (
                  <>
                    <h3 className="mt-3 text-lg font-bold">
                      {rec.car.make} {rec.car.model}
                    </h3>
                    <p className="text-sm text-slate-500">
                      {rec.car.bodyType} ·{" "}
                      {usd(rec.car.typicalPriceLow)}–{usd(rec.car.typicalPriceHigh)} ·{" "}
                      {rec.car.fuelEconomyMpg} mpg
                    </p>
                  </>
                )}
                <p className="mt-2 text-sm text-slate-600">{rec.reason}</p>
                {rec.car && rec.role !== "Avoid" && (
                  <Link
                    href="/analyze"
                    className="mt-3 inline-block text-sm font-semibold text-brand-600 hover:underline"
                  >
                    Found one? Analyze a listing →
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="label">{label}</p>
      <div className="text-sm font-medium text-slate-800">{children}</div>
    </div>
  );
}

function Chips({
  items,
  tone = "neutral",
  empty,
}: {
  items: string[];
  tone?: "neutral" | "bad";
  empty?: string;
}) {
  if (items.length === 0)
    return <span className="text-slate-400">{empty ?? "—"}</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((it, i) => (
        <span
          key={i}
          className={`rounded-md px-2 py-0.5 text-xs ${
            tone === "bad"
              ? "bg-bad/10 text-bad"
              : "bg-brand-50 text-brand-700"
          }`}
        >
          {it}
        </span>
      ))}
    </div>
  );
}
