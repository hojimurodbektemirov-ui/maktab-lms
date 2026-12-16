import Link from "next/link";
import type { ReactNode } from "react";
import { Bell, ClipboardCheck, UserPlus, Users, Wallet } from "lucide-react";
import { headerStats, type Chip } from "@/lib/header-stats";

const CHIP_ICONS: Record<Chip["key"], typeof Users> = { students: Users, attendance: ClipboardCheck, debtors: Wallet, admissions: UserPlus, unread: Bell };

/** Katta sarlavha + (xodimlar uchun) jonli ko'rsatkichlar */
export async function PageHeader({ title, subtitle, actions, chips = true }: { title: string; subtitle?: ReactNode; actions?: ReactNode; chips?: boolean }) {
  const stats = chips ? await headerStats() : [];
  return (
    <div className="mb-6 flex flex-wrap items-end gap-x-8 gap-y-4 pt-2">
      <div className="page-title min-w-0">
        <h1>{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {stats.length > 0 && (
        <div className="stat-chips pb-1">
          {stats.map((c) => {
            const Icon = CHIP_ICONS[c.key];
            return (
              <Link key={c.key} href={c.href} className={`stat-chip ${c.warn ? "warn" : ""}`} title={`${c.label} — ochish`}>
                <span className="ic"><Icon size={17} aria-hidden /></span>
                <span><b className="tabular-nums">{c.value}</b><small>{c.label}</small></span>
              </Link>
            );
          })}
        </div>
      )}
      {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className = "", pad = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
          {actions}
        </header>
      )}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint, tone = "default", href }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "default" | "good" | "warn" | "bad"; href?: string }) {
  const toneCls = { default: "text-ink", good: "text-emerald-700", warn: "text-amber-700", bad: "text-rose-700" }[tone];
  const body = (
    <div className="card h-full p-4 transition hover:-translate-y-0.5">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1.5 text-[26px] font-bold tracking-tight tabular-nums ${toneCls}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center">
      <p className="text-sm font-medium text-slate-700">{title}</p>
      {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function Badge({ children, className = "bg-slate-100 text-slate-700" }: { children: ReactNode; className?: string }) {
  return <span className={`badge ${className}`}>{children}</span>;
}

export function GradePill({ value }: { value: number | null | undefined }) {
  if (value == null) return <span className="text-slate-400">—</span>;
  const cls =
    value >= 4.5 ? "bg-emerald-100 text-emerald-800" : value >= 3.5 ? "bg-sky-100 text-sky-800" : value >= 2.5 ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800";
  return <span className={`badge tabular-nums ${cls}`}>{Number.isInteger(value) ? value : value.toFixed(1)}</span>;
}

export function Tabs({ tabs, active }: { tabs: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <nav className="mb-5 flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-[var(--glass)] p-1">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={`whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm font-semibold transition ${
            t.key === active ? "btn-primary !px-3.5 !py-1.5" : "text-slate-500 hover:text-slate-800"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function Bar({ value, max = 100, className = "bg-brand-500" }: { value: number; max?: number; className?: string }) {
  const w = max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
      <div className={`h-full rounded-full ${className}`} style={{ width: `${w}%` }} />
    </div>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "success" | "warn" | "error" }) {
  const cls = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    warn: "border-amber-200 bg-amber-50 text-amber-900",
    error: "border-rose-200 bg-rose-50 text-rose-900",
  }[tone];
  return <div className={`mb-4 rounded-lg border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}
