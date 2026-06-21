import type { RiskLevel } from "@/lib/types";
import { RISK_STYLES } from "@/lib/format";

export default function RiskBadge({ level }: { level: RiskLevel }) {
  const s = RISK_STYLES[level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${s.bg} ${s.text}`}
    >
      <span className="h-2 w-2 rounded-full bg-current" />
      {s.label}
    </span>
  );
}
