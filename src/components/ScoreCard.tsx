import type { ScoringResult } from "@/lib/types";
import { scoreColor } from "@/lib/format";
import RiskBadge from "./RiskBadge";

/** Circular score gauge (0–100) with risk badge and contributing factors. */
export default function ScoreCard({ result }: { result: ScoringResult }) {
  const { score } = result;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - score / 100);
  const color = scoreColor(score);

  return (
    <div className="card p-6">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-8">
        <div className="relative h-32 w-32 shrink-0">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              className="text-slate-200"
            />
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className={color}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-3xl font-extrabold ${color}`}>{score}</span>
            <span className="text-xs font-medium text-slate-400">/ 100</span>
          </div>
        </div>

        <div className="flex-1 text-center sm:text-left">
          <h3 className="text-lg font-bold">Vehicle score</h3>
          <div className="mt-2 flex justify-center sm:justify-start">
            <RiskBadge level={result.riskLevel} />
          </div>
          {result.reasons.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm text-slate-600">
              {result.reasons.slice(0, 3).map((r, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-slate-400">•</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-6 border-t border-slate-100 pt-4">
        <p className="label">Score factors</p>
        <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
          {result.deductions.map((d, i) => (
            <li key={i} className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{d.label}</span>
              <span
                className={`font-semibold tabular-nums ${
                  d.points >= 0 ? "text-good" : "text-bad"
                }`}
              >
                {d.points > 0 ? `+${d.points}` : d.points}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
