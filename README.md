# CarScore AI — MVP

A car-buying analysis tool for people who don't speak "car." Describe your needs
in plain English to get a shortlist, or paste a specific used-car listing to get
a **fair price estimate, a 0–100 score, a risk level, and a clear buy/avoid
decision**.

> Product rule: **AI only parses natural language into structured filters.** All
> pricing, scoring, and buying decisions are produced by deterministic code so
> results are transparent, reproducible, and auditable.

## Stack

- **Next.js 15** (App Router) + **TypeScript**
- **Tailwind CSS**
- **OpenAI** — used *only* for need-parsing, with a deterministic fallback
- Modular pricing/scoring logic in `src/lib`

## Getting started

```bash
npm install
cp .env.example .env.local   # optional — fill OPENAI_API_KEY to enable AI parsing
npm run dev
```

Open http://localhost:3000.

Without an `OPENAI_API_KEY`, the recommendation page uses the rule-based parser
in `src/lib/parseNeeds.ts` — everything still works.

### Dev server: port already in use

`next dev` uses port **3000** by default and auto-falls back to the next free
port (e.g. 3001) if it's taken — watch the startup log for the actual URL. To
force a specific port:

```bash
If port 3000 is busy, run:
npm run dev -- -p 3001
```

If a previous run is stuck, find and stop the process holding the port
(Windows: `Get-NetTCPConnection -LocalPort 3000`; macOS/Linux: `lsof -i :3000`).

## Pages

| Route        | What it does                                                        |
| ------------ | ------------------------------------------------------------------- |
| `/`          | Landing page with the two main actions                              |
| `/recommend` | Natural-language need → structured filters → rule-based model picks |
| `/analyze`   | Manual entry **or paste a listing URL** → fair price, score, risk, decision, comparables |
| `/terms`     | Static, SEO-friendly glossary of car-buying terms                   |

## Where the logic lives

```
src/
  app/
    page.tsx                 # home
    recommend/page.tsx       # need → recommendations
    analyze/page.tsx         # listing → price + score + decision
    terms/page.tsx           # static education page
    api/parse-needs/route.ts # OpenAI (or fallback) need parsing
  components/
    ScoreCard.tsx            # 0–100 gauge + factors
    PriceBreakdown.tsx       # reusable price-adjustment breakdown
    DecisionBanner.tsx       # Buy / Fair / Overpriced / Avoid
    RiskBadge.tsx            # green/yellow/orange/red risk
    Header.tsx, Footer.tsx
  lib/
    pricing.ts               # deterministic fair-price engine (modular fns)
    scoring.ts               # deterministic score + decision + hard-avoid
    recommend.ts             # rule-based model recommendations
    parseNeeds.ts            # fallback NL parser + AI-output validation
    checklist.ts             # rule-based "before you buy" checklist
    disclaimers.ts           # shared disclaimer copy
    format.ts                # currency + color-system helpers
    types.ts                 # shared domain types
    mockData.ts              # sample listings + example need
    providers/               # data-provider seams (real-data integration)
      types.ts               #   VehicleDataProvider, MarketPricingProvider, …
      reference.ts           #   shared catalog reference-price helper
      mock.ts                #   offline mock providers
      index.ts               #   active provider registry
    listings/                # listing parser (URL + raw pasted text)
      types.ts               #   ParsedListing, IMPORTANT_FIELDS, interface
      parser.ts              #   parseListingUrl / parseRawListingText
      providers/             #   mockListingParser (regex extraction)
    comparables/             # comparable listings + market comparison
      types.ts               #   ComparableListing, MarketComparison
      mockComparables.ts     #   deterministic mock comp provider
      compare.ts             #   calculateComparableMarketPrice + copy
    apis/
      nhtsa.ts               # VIN decode + recall lookup (public, key-free)
    __tests__/               # vitest unit tests (pricing, scoring, listings, comparables)
  data/
    cars.ts                  # mock catalog
    terms.ts                 # glossary content
supabase/
  migrations/0001_init.sql   # users, vehicles, car_analyses, price_adjustments,
                             #   saved_searches, user_feedback, car_terms
```

## Scoring (see `src/lib/scoring.ts`)

Starts at 100, then applies deductions/additions (salvage −40, rebuilt −25, flood
−40, frame −35, major accident −20, no service history −5, mileage −5…−20, price
above fair value −10/−20; one owner +5, full service +5, clean title +5, below
fair value +5). Decision rules:

- `score ≥ 85` and price `≤ fair × 1.03` → **Buy**
- `score ≥ 70` and price `≤ fair × 1.10` → **Fair Deal / Consider**
- price `> fair × 1.10` (score ≥ 60) → **Overpriced**
- `score < 60` → **Avoid**

**Beginner-safe hard avoid** (`evaluateBeginnerHardAvoid`, independently tested):
for a first-time buyer, any of salvage title, flood damage, odometer issue, frame
damage, or a rebuilt title with a major accident forces **Avoid** regardless of price.

## Pricing (see `src/lib/pricing.ts`)

Modular and pure — one exported function per dimension, each returning
`{ label, amount, reason, severity }`:

`getBaseMarketPrice` · `calculateMileageAdjustment` · `calculateTitleAdjustment` ·
`calculateDamageAdjustment` · `calculateOwnershipAdjustment` ·
`calculateServiceHistoryAdjustment` · `calculateLocationAdjustment` ·
`calculateSellerTypeAdjustment` · `calculateFinalFairPrice` (orchestrator).

The base price comes from a `MarketPricingProvider` (mock for now), interpolating
within each model's catalog price band by age.

## Data providers (real-data seams)

`src/lib/providers/types.ts` defines the integration interfaces; `mock.ts` ships
offline implementations; `index.ts` registers the active ones. Swap a mock for a
real provider with no caller changes:

- **`VehicleDataProvider`** — VIN decode (e.g. NHTSA vPIC)
- **`MarketPricingProvider`** — base market price (e.g. a valuation API)
- **`VehicleHistoryProvider`** — title/accident/owner history (e.g. Carfax-style)
- **`RecallProvider`** — open recalls (e.g. NHTSA recalls)

Raw, key-free NHTSA fetch helpers live in `src/lib/apis/nhtsa.ts`.

## Listing parser (`src/lib/listings/`)

The Analyze page has two input modes: **manual entry** and **paste a listing
URL** (which also accepts pasted listing **text**).

- `parseListingUrl(url)` and `parseRawListingText(text)` both return a
  `ParsedListing { …, confidence, missingFields }`.
- The MVP ships a deterministic `MockListingParser`: on a URL, query params are
  authoritative and slug heuristics (`2019-toyota-camry-se`) fill the rest; on
  raw text, regex pulls year/make/model/mileage/price/VIN/zip/title/damage. **No
  AI, no scraping of protected sites.**
- `detectSourceSite(url)` classifies the source: `cars.com`, `autotrader.com`,
  `cargurus.com`, a generic `dealer website`, or `unknown`.
- **Missing-field handling:** any of the important fields (year, make, model,
  mileage, listingPrice, zipCode, titleStatus, damageHistory, vin) that can't be
  found are returned in `missingFields`; the UI prompts you to complete them and
  the parsed fields remain fully editable before you run the analysis.
- Runs server-side via `POST /api/parse-listing` (`{ url }` or `{ text }`) so
  real per-site scrapers — implementing `ListingParserProvider` — can drop in later.

## VIN decode (NHTSA) — first real API integration

`src/lib/providers/nhtsaVinProvider.ts` calls the public, key-free **NHTSA vPIC**
API to decode a VIN into `{ vin, year, make, model, trim, bodyType, manufacturer,
source: "nhtsa" }`.

- On the Analyze page, enter a VIN and click **Decode VIN** (server-side via
  `POST /api/decode-vin`). It fills **only empty** year/make/model/trim — it never
  overwrites what you typed.
- Errors are handled explicitly: `invalid_vin` (not 17 valid chars), `not_found`
  (no usable result), and `unavailable` (service down).
- **Scope:** VIN decode only fills vehicle details. It does **not** affect price,
  score, the Buy/Avoid decision, or title/accident history — those stay
  deterministic and come from user input / comparables / future history providers.
- Pure helpers `normalizeNhtsaResult`, `isValidVin`, and `fillEmptyVehicleFields`
  are unit-tested without network (fetch is mocked).

## Comparable listings & market comparison (`src/lib/comparables/`)

Supports (never overrides) the deterministic fair-price estimate.

- `getComparableListings(query)` — `MockComparablesProvider` returns similar
  clean-title cars based on make/model/year/mileage/zip/seller, deterministically
  seeded by the vehicle and priced off the shared catalog reference.
- `calculateComparableMarketPrice(vehicle, comparables)` → `MarketComparison`:
  `medianPrice`, `averagePrice`, `mileageAdjustedPrice`, `listingPrice`,
  `differenceFromMarket`, `differencePercent`, `pricePercentile`, and
  `marketStatus` (`below_market` / `near_market` / `above_market`, ±4% band).
- `marketStatusExplanation(status)` — fixed, consumer-friendly copy per position.

### How fair price is calculated

The base clean-title market price feeding the pricing engine follows this
priority (most trustworthy first):

1. **Manual override** (explicit user value), then
2. **Comparable listings** (`comparableBasePrice`, normalized to expected
   mileage so the engine's own mileage adjustment isn't double-counted), then
3. **Market pricing provider** (mock catalog) as the fallback.

From that base, `src/lib/pricing.ts` applies the deterministic adjustments and
`src/lib/scoring.ts` produces the score and Buy/Fair/Overpriced/Avoid decision —
**unchanged** regardless of where the base came from. AI is never in this path.

**Shared mileage logic.** Both the pricing engine and the comparable-market logic
import `calculateBoundedMileageAdjustment` from `src/lib/mileage.ts`, so they
value mileage identically: a low-mileage credit capped at 8% of base and a
high-mileage deduction capped at 20%. This prevents the market comparison and the
pricing decision from contradicting each other on extreme inputs (e.g. an old car
with unusually low miles no longer reads "Below market" while pricing says
"Overpriced").

## Disclaimers

Shown on the analysis page and in the price breakdown (`src/lib/disclaimers.ts`):
demo/mock-data notice + "not financial, legal, or mechanical advice."

## Database

PostgreSQL / Supabase schema in `supabase/migrations/0001_init.sql` (see
`supabase/README.md`). Tables: `users`, `vehicles`, `car_analyses`,
`price_adjustments`, `saved_searches`, `user_feedback`, `car_terms`. Each analysis
stores the vehicle snapshot, listing + fair price, score, decision, risk level,
the adjustment breakdown, and `created_at`.

## Scripts

```bash
npm run dev        # local dev (next dev)
npm run build      # production build (next build)
npm start          # serve the production build
npm run typecheck  # tsc --noEmit
npm test           # vitest unit tests
```

## Deployment (Vercel)

1. Push the repo to GitHub and **Import Project** in Vercel (framework
   auto-detected as Next.js).
2. **Build command:** `next build` · **Dev command:** `next dev` · **Install:**
   `npm install` (all auto-detected).
3. Add environment variables (Project → Settings → Environment Variables) from
   `.env.example`:

   | Variable | Required? | Purpose |
   | --- | --- | --- |
   | `OPENAI_API_KEY` | optional | Natural-language need parsing only. Without it, the deterministic fallback parser is used. |
   | `NEXT_PUBLIC_SITE_URL` | optional | Public base URL for metadata/absolute links. |
   | `NEXT_PUBLIC_SUPABASE_URL` | optional | Supabase project URL (when persisting data). |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | optional | Supabase public anon key. |
   | `SUPABASE_SERVICE_ROLE_KEY` | optional | Server-only Supabase secret — never exposed to the client. |

4. Deploy. NHTSA VIN decode/recall APIs are public and need **no** key.

> **Data note:** pricing and comparable listings are deterministic **mock/demo
> data** until a real market provider is connected (`src/lib/comparables`,
> `src/lib/providers`). The UI labels this as demo data throughout. VIN decode is
> the one live integration (NHTSA).

## Tests

`src/lib/__tests__` covers the pricing adjustment functions, scoring, decision
rules, beginner hard-avoid logic, the listing parser (URL + raw text + source
detection + missing fields), comparable median/average/mileage-adjusted price,
price percentile, market-status classification, the no-comparables fallback, and
comparable-first pricing, VIN-decode normalization / validation / form-fill, and
seller-type display formatting, and the shared bounded mileage adjustment
(pricing/comparables consistency) — all deterministic, no network (NHTSA fetch is
mocked). **99 tests**, run with `npm test`.

> Estimates are educational and not a guarantee of value or condition. Always get
> a pre-purchase inspection and verify title/history before buying.
