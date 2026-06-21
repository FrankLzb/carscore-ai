import Link from "next/link";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4">
      {/* Hero */}
      <section className="py-16 text-center sm:py-24">
        <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-1.5 text-xs font-semibold text-brand-700">
          For people who don&apos;t speak &ldquo;car&rdquo;
        </span>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          Paste your needs or a car listing. We estimate{" "}
          <span className="text-brand-600">fair price</span>,{" "}
          <span className="text-warn">risk</span>, and whether it&apos;s{" "}
          <span className="text-good">worth buying</span>.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          No jargon, no chatbot runaround. We turn your plain-English needs into a
          shortlist, and score any specific used car with transparent rules — not a
          black box.
        </p>

        {/* Two main actions */}
        <div className="mx-auto mt-10 grid max-w-3xl gap-4 sm:grid-cols-2">
          <Link
            href="/recommend"
            className="card group p-6 text-left transition hover:border-brand-300 hover:shadow-md"
          >
            <span className="text-2xl">🧭</span>
            <h2 className="mt-3 text-xl font-bold">
              I don&apos;t know what car to buy
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Describe your budget and life in a sentence. Get matched to reliable,
              sensible models.
            </p>
            <span className="mt-4 inline-block text-sm font-semibold text-brand-600 group-hover:underline">
              Find my car →
            </span>
          </Link>

          <Link
            href="/analyze"
            className="card group p-6 text-left transition hover:border-brand-300 hover:shadow-md"
          >
            <span className="text-2xl">🔍</span>
            <h2 className="mt-3 text-xl font-bold">
              I already found a car. Analyze it
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Enter the details from the listing. See a fair price, a 0–100 score,
              risk, and a clear buy/avoid call.
            </p>
            <span className="mt-4 inline-block text-sm font-semibold text-brand-600 group-hover:underline">
              Analyze a listing →
            </span>
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-slate-200 py-14">
        <h2 className="text-center text-2xl font-bold">How it works</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {[
            {
              n: "1",
              t: "Tell us what you need",
              d: "AI reads your sentence and turns it into structured filters — that's the only thing AI does here.",
            },
            {
              n: "2",
              t: "We price & score with rules",
              d: "Fair price and the 0–100 score come from deterministic code: title, damage, mileage, owners, service, and market value.",
            },
            {
              n: "3",
              t: "You get a clear decision",
              d: "Buy, Fair Deal, Overpriced, or Avoid — with a full breakdown of every dollar and point.",
            },
          ].map((s) => (
            <div key={s.n} className="card p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                {s.n}
              </span>
              <h3 className="mt-4 font-bold">{s.t}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.d}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link href="/terms" className="btn-secondary">
            New to this? Learn the buying terms first →
          </Link>
        </div>
      </section>
    </div>
  );
}
