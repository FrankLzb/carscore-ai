import Link from "next/link";

const NAV = [
  { href: "/recommend", label: "Find a car" },
  { href: "/analyze", label: "Analyze a listing" },
  { href: "/terms", label: "Buying terms" },
];

export default function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
            CS
          </span>
          <span className="text-lg font-bold tracking-tight">
            CarScore<span className="text-brand-600"> AI</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
