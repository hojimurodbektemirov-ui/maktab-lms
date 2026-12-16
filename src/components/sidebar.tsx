"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell, BookOpen, CalendarDays, ClipboardCheck, GraduationCap, Home, LogOut, Megaphone, Menu, School,
  UserPlus, Users, Wallet, X, UserCog, Baby,
} from "lucide-react";

type Item = { href: string; label: string; icon: keyof typeof ICONS; roles: string[] };

const ICONS = { Home, Users, School, UserCog, BookOpen, ClipboardCheck, CalendarDays, Wallet, UserPlus, Megaphone, Bell, Baby, GraduationCap };

const ALL = ["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER", "PARENT", "STUDENT"];
const NAV: Item[] = [
  { href: "/dashboard", label: "Bosh sahifa", icon: "Home", roles: ["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER"] },
  { href: "/parent", label: "Farzandlarim", icon: "Baby", roles: ["PARENT"] },
  { href: "/student", label: "Mening sahifam", icon: "GraduationCap", roles: ["STUDENT"] },
  { href: "/courses", label: "Kurslar", icon: "BookOpen", roles: ["DIRECTOR", "ADMIN", "TEACHER", "STUDENT"] },
  { href: "/attendance", label: "Davomat", icon: "ClipboardCheck", roles: ["DIRECTOR", "ADMIN", "TEACHER"] },
  { href: "/schedule", label: "Dars jadvali", icon: "CalendarDays", roles: ["DIRECTOR", "ADMIN", "TEACHER", "STUDENT"] },
  { href: "/students", label: "O'quvchilar", icon: "Users", roles: ["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER"] },
  { href: "/classes", label: "Sinflar", icon: "School", roles: ["DIRECTOR", "ADMIN", "TEACHER"] },
  { href: "/teachers", label: "O'qituvchilar", icon: "UserCog", roles: ["DIRECTOR", "ADMIN"] },
  { href: "/finance", label: "Moliya", icon: "Wallet", roles: ["DIRECTOR", "ADMIN", "ACCOUNTANT"] },
  { href: "/admissions", label: "Qabul", icon: "UserPlus", roles: ["DIRECTOR", "ADMIN"] },
  { href: "/announcements", label: "E'lonlar", icon: "Megaphone", roles: ALL },
  { href: "/notifications", label: "Bildirishnomalar", icon: "Bell", roles: ALL },
];

export function Sidebar({ role, roleLabel, name, school, unread, logout }: { role: string; roleLabel: string; name: string; school: string; unread: number; logout: () => Promise<void> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((i) => i.roles.includes(role));

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-3" aria-label="Asosiy menyu">
      {items.map((i) => {
        const Icon = ICONS[i.icon];
        const active = pathname === i.href || pathname.startsWith(`${i.href}/`);
        return (
          <Link
            key={i.href}
            href={i.href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
              active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon size={18} aria-hidden />
            <span className="flex-1">{i.label}</span>
            {i.href === "/notifications" && unread > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 text-xs font-semibold text-white">{unread}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t border-slate-200 p-3">
      <Link href="/profile" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-slate-100">
        <p className="truncate text-sm font-medium text-slate-900">{name}</p>
        <p className="text-xs text-slate-500">{roleLabel}</p>
      </Link>
      <form action={logout}>
        <button className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
          <LogOut size={18} aria-hidden /> Chiqish
        </button>
      </form>
    </div>
  );

  const brand = (
    <Link href="/" className="flex items-center gap-2.5 px-5 py-4">
      <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white">
        <GraduationCap size={18} aria-hidden />
      </span>
      <span className="truncate text-sm font-semibold text-ink">{school}</span>
    </Link>
  );

  return (
    <>
      {/* Mobil yuqori panel */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-2 lg:hidden">
        {brand}
        <button className="rounded-lg p-2.5 text-slate-600 hover:bg-slate-100" aria-label="Menyuni ochish" onClick={() => setOpen(true)}>
          <Menu size={22} />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between pr-2">
              {brand}
              <button className="rounded-lg p-2.5 text-slate-600 hover:bg-slate-100" aria-label="Menyuni yopish" onClick={() => setOpen(false)}>
                <X size={20} />
              </button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        {brand}
        {nav}
        {footer}
      </aside>
    </>
  );
}
