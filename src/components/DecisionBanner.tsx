import type { Decision } from "@/lib/types";
import { DECISION_STYLES } from "@/lib/format";

const COPY: Record<Decision, string> = {
  Buy: "This looks like a solid buy at or near the asking price.",
  "Fair Deal / Consider":
    "Reasonable deal. Worth considering — negotiate and get an inspection.",
  Overpriced: "The asking price is above what we estimate is fair.",
  Avoid: "We'd steer clear of this one — the risks outweigh the price.",
};

const ICON: Record<Decision, string> = {
  Buy: "✓",
  "Fair Deal / Consider": "≈",
  Overpriced: "$",
  Avoid: "✕",
};

export default function DecisionBanner({ decision }: { decision: Decision }) {
  const s = DECISION_STYLES[decision];
  return (
    <div className={`card p-6 ring-2 ${s.ring}`}>
      <div className="flex items-center gap-4">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xl font-black ${s.bg} ${s.text}`}
        >
          {ICON[decision]}
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Decision
          </p>
          <p className={`text-2xl font-extrabold ${s.text}`}>{decision}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-600">{COPY[decision]}</p>
    </div>
  );
}
