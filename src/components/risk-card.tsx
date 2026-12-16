import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Card, Empty } from "@/components/ui";
import { riskSignals } from "@/lib/insights";

/** Davomat, baho va qarz bo'yicha e'tibor talab qiladigan o'quvchilar */
export async function RiskCard({ withDebt = true }: { withDebt?: boolean }) {
  const all = await riskSignals(withDebt);
  const risks = all.slice(0, 8);
  return (
    <Card
      title={<span className="inline-flex items-center gap-2"><ShieldAlert size={16} className="text-rose-600" aria-hidden />Xavf signallari · {all.length}</span>}
      actions={<Link href="/students" className="text-xs font-medium text-brand-700">oxirgi 30 kun →</Link>}
      pad={false}
    >
      {risks.length === 0 ? (
        <div className="p-4"><Empty title="Hammasi joyida">Davomat, baholar va to&apos;lovlarda xavotirli holat yo&apos;q.</Empty></div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {risks.map((r) => (
            <li key={r.id}>
              <Link href={`/students/${r.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{r.name} <span className="text-slate-400">· {r.className}</span></span>
                  <span className="block truncate text-xs text-slate-500">{r.reasons.join(" · ")}</span>
                </span>
                <span className="risk-meter" title={`Xavf darajasi: ${r.score}/100`}><i style={{ width: `${Math.max(8, r.score)}%` }} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
