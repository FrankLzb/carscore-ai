"use client";

import { useState } from "react";
import { calculateFinalFairPrice } from "@/lib/pricing";
import { scoreListing } from "@/lib/scoring";
import { getBuyingChecklist } from "@/lib/checklist";
import {
  getComparableListings,
  calculateComparableMarketPrice,
  comparableBasePrice,
} from "@/lib/comparables";
import type {
  ComparableListing,
  ComparableSellerType,
  MarketComparison,
} from "@/lib/comparables/types";
import { SAMPLE_LISTINGS, SAMPLE_LISTING_TEXT } from "@/lib/mockData";
import { DEMO_PRICING_DISCLAIMER, NOT_ADVICE_DISCLAIMER } from "@/lib/disclaimers";
import type {
  ListingInput,
  PricingResult,
  ScoringResult,
  TitleStatus,
  DamageHistory,
  ServiceHistory,
  SellerType,
} from "@/lib/types";
import type { ParsedListing, ParsedSellerType } from "@/lib/listings/types";
import { fillEmptyVehicleFields } from "@/lib/providers/nhtsaVinProvider";
import type { NhtsaVehicle } from "@/lib/providers/nhtsaVinProvider";
import ScoreCard from "@/components/ScoreCard";
import PriceBreakdown from "@/components/PriceBreakdown";
import DecisionBanner from "@/components/DecisionBanner";
import ComparablesCard from "@/components/ComparablesCard";

const SAMPLE_LISTING_URLS: Array<{ label: string; url: string }> = [
  {
    label: "Cars.com — 2019 Camry",
    url: "https://www.cars.com/listing?year=2019&make=Toyota&model=Camry&trim=SE&mileage=78000&price=21900&zip=90210&seller=dealer&title=clean&damage=minor",
  },
  {
    label: "Autotrader — 2020 Civic",
    url: "https://www.autotrader.com/cars/2020-honda-civic?mileage=48000&price=18500&zip=60616&seller=cpo&title=clean",
  },
  {
    label: "Real-style URL (partial)",
    url: "https://www.cargurus.com/Cars/inventorylisting/2018-mazda-cx-5-grand-touring/",
  },
];

const SELLER_MAP: Record<ParsedSellerType, SellerType> = {
  dealer: "dealer",
  private: "private",
  cpo: "certified",
};

// Map our form's seller type to the comparables query's seller type.
const SELLER_TO_COMPARABLE: Record<SellerType, ComparableSellerType> = {
  dealer: "dealer",
  private: "private",
  certified: "cpo",
};

const TITLE_VALUES: TitleStatus[] = ["clean", "rebuilt", "salvage", "flood", "lemon"];
const DAMAGE_VALUES: DamageHistory[] = ["none", "minor", "major", "frame"];

const FIELD_LABELS: Record<string, string> = {
  year: "year",
  make: "make",
  model: "model",
  mileage: "mileage",
  listingPrice: "listing price",
  zipCode: "zip code",
  titleStatus: "title status",
  damageHistory: "damage history",
  vin: "VIN",
};

function missingFieldsMessage(fields: string[]): string {
  if (fields.length === 0) return "";
  const names = fields.map((f) => FIELD_LABELS[f] ?? f);
  const list =
    names.length === 1
      ? names[0]
      : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
  return `We could not find ${list} from the listing. Please enter ${
    names.length === 1 ? "it" : "them"
  } manually for a more accurate score.`;
}

type FormState = {
  vin: string;
  year: string;
  make: string;
  model: string;
  trim: string;
  mileage: string;
  listingPrice: string;
  zip: string;
  titleStatus: TitleStatus;
  damageHistory: DamageHistory;
  owners: string;
  serviceHistory: ServiceHistory;
  accidents: string;
  sellerType: SellerType;
  buyerIsBeginner: boolean;
  baseMarketPriceOverride: string;
  odometerIssue: boolean;
};

const EMPTY: FormState = {
  vin: "",
  year: "",
  make: "",
  model: "",
  trim: "",
  mileage: "",
  listingPrice: "",
  zip: "",
  titleStatus: "clean",
  damageHistory: "none",
  owners: "1",
  serviceHistory: "partial",
  accidents: "0",
  sellerType: "dealer",
  buyerIsBeginner: true,
  baseMarketPriceOverride: "",
  odometerIssue: false,
};

function toInput(f: FormState): ListingInput {
  return {
    vin: f.vin || undefined,
    year: Number(f.year),
    make: f.make.trim(),
    model: f.model.trim(),
    trim: f.trim || undefined,
    mileage: Number(f.mileage),
    listingPrice: Number(f.listingPrice),
    zip: f.zip || undefined,
    titleStatus: f.titleStatus,
    damageHistory: f.damageHistory,
    owners: Number(f.owners),
    serviceHistory: f.serviceHistory,
    accidents: Number(f.accidents),
    sellerType: f.sellerType,
    buyerIsBeginner: f.buyerIsBeginner,
    odometerIssue: f.odometerIssue,
    baseMarketPriceOverride: f.baseMarketPriceOverride
      ? Number(f.baseMarketPriceOverride)
      : undefined,
  };
}

export default function AnalyzePage() {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [result, setResult] = useState<{
    input: ListingInput;
    pricing: PricingResult;
    scoring: ScoringResult;
    comparison: MarketComparison;
    comparables: ComparableListing[];
  } | null>(null);
  const [error, setError] = useState("");

  // Input mode: manual entry vs. paste a listing URL / text.
  const [mode, setMode] = useState<"manual" | "url">("manual");
  const [urlInput, setUrlInput] = useState("");
  const [textInput, setTextInput] = useState("");
  const [urlLoading, setUrlLoading] = useState(false);
  const [parseInfo, setParseInfo] = useState<ParsedListing | null>(null);

  // VIN decode (NHTSA).
  const [vinLoading, setVinLoading] = useState(false);
  const [vinMessage, setVinMessage] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  /** Map a parsed listing onto the form, leaving unknown fields as-is. */
  function applyParsedListing(listing: ParsedListing) {
    setForm((f) => {
      const next = { ...f };
      if (listing.year) next.year = String(listing.year);
      if (listing.make) next.make = listing.make;
      if (listing.model) next.model = listing.model;
      if (listing.trim) next.trim = listing.trim;
      if (listing.mileage) next.mileage = String(listing.mileage);
      if (listing.listingPrice) next.listingPrice = String(listing.listingPrice);
      if (listing.vin) next.vin = listing.vin;
      if (listing.zipCode) next.zip = listing.zipCode;
      if (listing.sellerType) next.sellerType = SELLER_MAP[listing.sellerType];
      if (listing.titleStatus && TITLE_VALUES.includes(listing.titleStatus as TitleStatus)) {
        next.titleStatus = listing.titleStatus as TitleStatus;
      }
      if (listing.damageHistory && DAMAGE_VALUES.includes(listing.damageHistory as DamageHistory)) {
        next.damageHistory = listing.damageHistory as DamageHistory;
      }
      return next;
    });
    setResult(null);
  }

  /** Parse from pasted text if present, otherwise from the URL. */
  async function handleParseListing() {
    const text = textInput.trim();
    const url = urlInput.trim();
    if (!text && !url) return;
    setUrlLoading(true);
    setError("");
    setParseInfo(null);
    try {
      const res = await fetch("/api/parse-listing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(text ? { text } : { url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Could not parse that listing.");
      const listing = data.listing as ParsedListing;
      applyParsedListing(listing);
      setParseInfo(listing);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse that listing.");
    } finally {
      setUrlLoading(false);
    }
  }

  /** Decode the entered VIN via NHTSA and fill ONLY empty vehicle fields. */
  async function handleDecodeVin() {
    const vin = form.vin.trim();
    if (!vin) return;
    setVinLoading(true);
    setVinMessage(null);
    try {
      const res = await fetch("/api/decode-vin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVinMessage({
          tone: "error",
          text: data?.message || "Could not decode that VIN.",
        });
        return;
      }
      const v = data.vehicle as NhtsaVehicle;
      setForm((f) => ({
        ...f,
        ...fillEmptyVehicleFields(
          { year: f.year, make: f.make, model: f.model, trim: f.trim },
          v
        ),
      }));
      const decoded = [v.year, v.make, v.model].filter(Boolean).join(" ");
      setVinMessage({
        tone: "ok",
        text: `Decoded: ${decoded || "vehicle"}. Empty fields were filled — your entries were kept.`,
      });
    } catch {
      setVinMessage({
        tone: "error",
        text: "VIN lookup service is unavailable. Please try again later.",
      });
    } finally {
      setVinLoading(false);
    }
  }

  function loadSample(i: number) {
    const s = SAMPLE_LISTINGS[i].input;
    setForm({
      vin: s.vin ?? "",
      year: String(s.year),
      make: s.make,
      model: s.model,
      trim: s.trim ?? "",
      mileage: String(s.mileage),
      listingPrice: String(s.listingPrice),
      zip: s.zip ?? "",
      titleStatus: s.titleStatus,
      damageHistory: s.damageHistory,
      owners: String(s.owners),
      serviceHistory: s.serviceHistory,
      accidents: String(s.accidents),
      sellerType: s.sellerType,
      buyerIsBeginner: s.buyerIsBeginner ?? true,
      baseMarketPriceOverride: s.baseMarketPriceOverride
        ? String(s.baseMarketPriceOverride)
        : "",
      odometerIssue: s.odometerIssue ?? false,
    });
    setResult(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!form.year || !form.make || !form.model || !form.mileage || !form.listingPrice) {
      setError("Please fill in year, make, model, mileage, and listing price.");
      return;
    }
    const base = toInput(form);

    // 1. Pull comparable listings for this vehicle (deterministic mock).
    const comparables = getComparableListings({
      make: base.make,
      model: base.model,
      year: base.year,
      mileage: base.mileage,
      zip: base.zip,
      sellerType: SELLER_TO_COMPARABLE[base.sellerType],
    });

    // 2. Prefer a comparable-derived base price for the pricing engine.
    const compBase = comparableBasePrice(comparables, base.year);
    const input: ListingInput =
      compBase > 0 ? { ...base, comparableMarketPrice: compBase } : base;

    // 3. Deterministic pricing → scoring → decision (unchanged downstream).
    const pricing = calculateFinalFairPrice(input);
    const scoring = scoreListing(input, pricing);

    // 4. Market comparison for the UI (uses the actual listing price).
    const comparison = calculateComparableMarketPrice(
      {
        year: input.year,
        make: input.make,
        model: input.model,
        mileage: input.mileage,
        listingPrice: input.listingPrice,
      },
      comparables
    );

    setResult({ input, pricing, scoring, comparison, comparables });
    // Scroll to results on small screens.
    setTimeout(() => {
      document.getElementById("results")?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">Analyze a listing</h1>
      <p className="mt-2 text-slate-600">
        Enter what the listing says. We estimate a fair price and score the car
        with transparent rules — AI is never involved in this step.
      </p>

      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <span className="font-semibold">Demo data:</span>{" "}
        {DEMO_PRICING_DISCLAIMER}
      </div>

      {/* Input mode toggle */}
      <div className="mt-6 inline-flex rounded-xl border border-slate-300 bg-white p-1">
        <button
          type="button"
          onClick={() => setMode("manual")}
          className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
            mode === "manual"
              ? "bg-brand-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Manual entry
        </button>
        <button
          type="button"
          onClick={() => setMode("url")}
          className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
            mode === "url"
              ? "bg-brand-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Paste listing URL
        </button>
      </div>

      {mode === "url" ? (
        <div className="mt-3 card p-4">
          <label className="label">Listing URL</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              className="input"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://www.cars.com/vehicledetail/..."
              type="url"
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Try a sample URL:</span>
            {SAMPLE_LISTING_URLS.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setUrlInput(s.url);
                  setTextInput("");
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="my-3 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            or paste the listing text
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <textarea
            className="input resize-none font-mono text-xs"
            rows={6}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={"2020 Honda Accord Sport\n58,000 miles\n$21,900\nClean title\nVIN: 1HGCV1F34LA123456\nDealer in Boston, MA 02115"}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTextInput(SAMPLE_LISTING_TEXT);
                setUrlInput("");
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Use sample text
            </button>
          </div>

          <button
            type="button"
            className="btn-primary mt-3 w-full"
            onClick={handleParseListing}
            disabled={urlLoading}
          >
            {urlLoading ? "Parsing…" : "Parse listing"}
          </button>

          {parseInfo && (
            <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs">
              <p className="text-slate-600">
                Parsed from{" "}
                <span className="font-semibold">{parseInfo.sourceSite}</span> ·
                confidence{" "}
                <span className="font-semibold">
                  {Math.round(parseInfo.confidence * 100)}%
                </span>
                . Review the prefilled fields below.
              </p>
              {parseInfo.missingFields.length > 0 && (
                <p className="mt-1 text-warn">
                  {missingFieldsMessage(parseInfo.missingFields)}
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="text-sm text-slate-500">Try a sample:</span>
          {SAMPLE_LISTINGS.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => loadSample(i)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        {/* Form */}
        <form onSubmit={handleSubmit} className="card p-6">
          <div className="col-span-2 mb-4">
            <label className="label">VIN (optional)</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                className="input"
                value={form.vin}
                onChange={(e) => {
                  set("vin", e.target.value);
                  setVinMessage(null);
                }}
                placeholder="1HGBH41JXMN109186"
              />
              <button
                type="button"
                className="btn-secondary shrink-0"
                onClick={handleDecodeVin}
                disabled={vinLoading || !form.vin.trim()}
              >
                {vinLoading ? "Decoding…" : "Decode VIN"}
              </button>
            </div>
            {vinMessage && (
              <p
                className={`mt-1 text-xs ${
                  vinMessage.tone === "ok" ? "text-good" : "text-bad"
                }`}
              >
                {vinMessage.text}
              </p>
            )}
            <p className="mt-1 text-xs text-slate-400">
              Decoding fills year/make/model from NHTSA. It never affects price,
              score, or the buy/avoid decision.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <TextField label="Year" value={form.year} onChange={(v) => set("year", v)} placeholder="2019" type="number" />
            <TextField label="Make" value={form.make} onChange={(v) => set("make", v)} placeholder="Toyota" />
            <TextField label="Model" value={form.model} onChange={(v) => set("model", v)} placeholder="Camry" />
            <TextField label="Trim (optional)" value={form.trim} onChange={(v) => set("trim", v)} placeholder="SE" />
            <TextField label="Mileage" value={form.mileage} onChange={(v) => set("mileage", v)} placeholder="78000" type="number" />
            <TextField label="Listing price ($)" value={form.listingPrice} onChange={(v) => set("listingPrice", v)} placeholder="21900" type="number" />
            <TextField label="Zip code" value={form.zip} onChange={(v) => set("zip", v)} placeholder="90210" />
            <TextField label="Owners" value={form.owners} onChange={(v) => set("owners", v)} type="number" />

            <SelectField label="Title status" value={form.titleStatus} onChange={(v) => set("titleStatus", v as TitleStatus)} options={[["clean","Clean"],["rebuilt","Rebuilt"],["salvage","Salvage"],["flood","Flood"],["lemon","Lemon buyback"]]} />
            <SelectField label="Damage history" value={form.damageHistory} onChange={(v) => set("damageHistory", v as DamageHistory)} options={[["none","None"],["minor","Minor"],["major","Major"],["frame","Frame / structural"]]} />
            <SelectField label="Service history" value={form.serviceHistory} onChange={(v) => set("serviceHistory", v as ServiceHistory)} options={[["full","Full records"],["partial","Partial"],["none","None"]]} />
            <SelectField label="Accidents reported" value={form.accidents} onChange={(v) => set("accidents", v)} options={[["0","0"],["1","1"],["2","2"],["3","3+"]]} />
            <SelectField label="Seller type" value={form.sellerType} onChange={(v) => set("sellerType", v as SellerType)} options={[["dealer","Dealer"],["private","Private Seller"],["certified","CPO (Certified)"]]} />
            <TextField label="Base price override ($, optional)" className="col-span-2" value={form.baseMarketPriceOverride} onChange={(v) => set("baseMarketPriceOverride", v)} placeholder="Leave blank to estimate from market data" type="number" />
          </div>

          <div className="mt-4 space-y-2">
            <Checkbox checked={form.odometerIssue} onChange={(v) => set("odometerIssue", v)} label="Odometer discrepancy reported" />
            <Checkbox checked={form.buyerIsBeginner} onChange={(v) => set("buyerIsBeginner", v)} label="I'm a first-time buyer (flag risky titles as hard avoid)" />
          </div>

          <button type="submit" className="btn-primary mt-6 w-full">
            Estimate fair price & score
          </button>
          {error && <p className="mt-3 text-sm text-bad">{error}</p>}
        </form>

        {/* Results */}
        <div id="results" className="space-y-6">
          {!result ? (
            <div className="card flex h-full min-h-64 flex-col items-center justify-center p-8 text-center text-slate-400">
              <span className="text-4xl">📊</span>
              <p className="mt-3 text-sm">
                Fill in the listing details and hit estimate to see the fair
                price, score, risk, and decision here.
              </p>
            </div>
          ) : (
            <>
              <DecisionBanner decision={result.scoring.decision} />
              <ScoreCard result={result.scoring} />

              {result.scoring.redFlags.length > 0 && (
                <div className="card border-bad/30 p-6">
                  <h3 className="flex items-center gap-2 text-lg font-bold text-bad">
                    <span>⚠️</span> Red flags
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {result.scoring.redFlags.map((f, i) => (
                      <li key={i} className="flex gap-2 text-sm text-slate-700">
                        <span className="mt-0.5 text-bad">•</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <PriceBreakdown pricing={result.pricing} />

              <ComparablesCard
                comparison={result.comparison}
                listings={result.comparables}
              />

              <div className="card p-6">
                <h3 className="text-lg font-bold">Before you buy — checklist</h3>
                <ul className="mt-3 space-y-2">
                  {getBuyingChecklist(result.input).map((item, i) => (
                    <li key={i} className="flex gap-2 text-sm text-slate-700">
                      <span className="mt-0.5 text-brand-600">☑</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {result.pricing.source === "comparable" && (
                <p className="text-xs text-slate-400">
                  Base market price is derived from comparable listings (demo
                  data). Real-time provider integration is planned.
                </p>
              )}
              {result.pricing.source === "mock" && (
                <p className="text-xs text-slate-400">
                  Base market price is estimated from mock catalog data. Connect a
                  real pricing API or enter a base price override for production
                  accuracy.
                </p>
              )}

              <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-500">
                {NOT_ADVICE_DISCLAIMER}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  className = "",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      <input
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        type={type}
        inputMode={type === "number" ? "numeric" : undefined}
      />
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<[string, string]>;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <select
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-400"
      />
      {label}
    </label>
  );
}
