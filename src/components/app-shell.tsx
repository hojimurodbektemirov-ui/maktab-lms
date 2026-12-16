"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import {
  Baby, Bell, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, ClipboardCheck, Dock, GraduationCap, Home,
  LayoutPanelLeft, LayoutPanelTop, LogOut, Megaphone, Menu, Monitor, Moon, School, Search, Sun, User, UserCog,
  UserPlus, Users, Wallet, X,
} from "lucide-react";
import {
  APPEARANCE_KEY, DEFAULT_APPEARANCE, GLASSES, PALETTES, applyAppearance, loadAppearance,
  type Appearance, type Layout, type ThemeMode,
} from "@/lib/appearance";
import { searchStudents, type StudentHit } from "@/app/actions";

const ICONS = { Home, Users, School, UserCog, BookOpen, ClipboardCheck, CalendarDays, Wallet, UserPlus, Megaphone, Bell, Baby, GraduationCap };
type Item = { href: string; label: string; short?: string; icon: keyof typeof ICONS; roles: string[] };

const ALL = ["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER", "PARENT", "STUDENT"];
const NAV: Item[] = [
  { href: "/dashboard", label: "Bosh sahifa", icon: "Home", roles: ["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER"] },
  { href: "/parent", label: "Farzandlarim", icon: "Baby", roles: ["PARENT"] },
  { href: "/student", label: "Mening sahifam", icon: "GraduationCap", roles: ["STUDENT"] },
  { href: "/courses", label: "Kurslar", icon: "BookOpen", roles: ["DIRECTOR", "ADMIN", "TEACHER", "STUDENT"] },
  { href: "/attendance", label: "Davomat", icon: "ClipboardCheck", roles: ["DIRECTOR", "ADMIN", "TEACHER"] },
  { href: "/schedule", label: "Dars jadvali", short: "Jadval", icon: "CalendarDays", roles: ["DIRECTOR", "ADMIN", "TEACHER", "STUDENT"] },
  { href: "/students", label: "O'quvchilar", icon: "Users", roles: ["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER"] },
  { href: "/classes", label: "Sinflar", icon: "School", roles: ["DIRECTOR", "ADMIN", "TEACHER"] },
  { href: "/teachers", label: "O'qituvchilar", icon: "UserCog", roles: ["DIRECTOR", "ADMIN"] },
  { href: "/finance", label: "Moliya", icon: "Wallet", roles: ["DIRECTOR", "ADMIN", "ACCOUNTANT"] },
  { href: "/admissions", label: "Qabul", icon: "UserPlus", roles: ["DIRECTOR", "ADMIN"] },
  { href: "/announcements", label: "E'lonlar", icon: "Megaphone", roles: ALL },
  { href: "/notifications", label: "Bildirishnomalar", short: "Xabarlar", icon: "Bell", roles: ALL },
];

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Faol havola ostida silliq suzuvchi "suyuq" pill */
function useLiquidPill(activeKey: string | undefined, axis: "x" | "y", deps: unknown[] = []) {
  const ref = useRef<HTMLElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({ opacity: 0 });
  const measure = useCallback(() => {
    const root = ref.current;
    const el = root?.querySelector<HTMLElement>(`[data-key="${activeKey}"]`);
    if (!root || !el || el.offsetParent === null) return setStyle({ opacity: 0 });
    setStyle(axis === "x" ? { opacity: 1, left: el.offsetLeft, width: el.offsetWidth } : { opacity: 1, top: el.offsetTop, height: el.offsetHeight });
    if (axis === "x") {
      const l = el.offsetLeft - root.scrollLeft;
      if (l < 0 || l + el.offsetWidth > root.clientWidth) root.scrollTo({ left: el.offsetLeft - 24, behavior: "smooth" });
    }
  }, [activeKey, axis]);
  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (ref.current) ro.observe(ref.current);
    window.addEventListener("resize", measure);
    const t = setTimeout(measure, 350);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);
  return { ref, style };
}

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return { open, setOpen, ref };
}

type Props = {
  role: string; roleLabel: string; name: string; school: string; unread: number;
  logout: () => Promise<void>; children: React.ReactNode;
};

export function AppShell({ role, roleLabel, name, school, unread, logout, children }: Props) {
  const pathname = usePathname();
  const items = NAV.filter((i) => i.roles.includes(role));
  const active = items.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  const [ap, setAp] = useState<Appearance>(DEFAULT_APPEARANCE);
  const [ready, setReady] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdk, setCmdk] = useState(false);

  // localStorage'dagi tanlovni o'qish (server renderida mavjud emas)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAp(loadAppearance());
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    applyAppearance(ap);
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(ap));
    if (ap.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyAppearance(ap);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [ap, ready]);
  const set = (patch: Partial<Appearance>) => setAp((a) => ({ ...a, ...patch }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setCmdk((v) => !v); }
      else if (e.key === "/" && !typing) { e.preventDefault(); setCmdk(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMobileOpen(false), [pathname]);

  const { ref: topRef, style: topPill } = useLiquidPill(active?.href, "x", [ap.layout, ready]);
  const { ref: sideRef, style: sidePill } = useLiquidPill(active?.href, "y", [ap.layout, ap.collapsed, mobileOpen, ready]);

  const navLink = (i: Item, cls: "tnav" | "side" | "dock") => {
    const Icon = ICONS[i.icon];
    const on = active?.href === i.href;
    const badge = i.href === "/notifications" && unread > 0 ? <span className="nav-badge">{unread > 99 ? "99+" : unread}</span> : null;
    return (
      <Link key={i.href} href={i.href} data-key={i.href} className={on ? "active" : undefined} aria-current={on ? "page" : undefined}
        title={cls === "side" && ap.collapsed ? i.label : undefined} aria-label={cls === "dock" ? i.label : undefined}>
        <Icon aria-hidden />
        {cls === "tnav" && <span className="tl">{i.short ?? i.label}</span>}
        {cls === "side" && <span className="side-label flex-1">{i.label}</span>}
        {cls === "dock" && <span className="dock-tip">{i.label}</span>}
        {badge}
      </Link>
    );
  };

  const brand = (
    <Link href="/" className="brand flex items-center gap-3">
      <span className="brand-logo"><GraduationCap size={20} aria-hidden /></span>
      <span className="brand-text min-w-0 leading-tight">
        <b className="block truncate text-[15px] text-[var(--text)]">{school}</b>
        <small className="block text-[11px] text-[var(--text-3)]">LMS · CRM</small>
      </span>
    </Link>
  );

  const cls = [`shell layout-${ap.layout}`, ap.collapsed && "collapsed", mobileOpen && "mobile-open"].filter(Boolean).join(" ");

  return (
    <div className={cls}>
      {/* Mobil yuqori panel */}
      <div className="mobile-bar glass items-center justify-between">
        {brand}
        <div className="flex items-center gap-2">
          <button className="round-btn" aria-label="Qidirish" onClick={() => setCmdk(true)}><Search /></button>
          <button className="round-btn" aria-label="Menyuni ochish" onClick={() => setMobileOpen(true)}><Menu /></button>
        </div>
      </div>
      {mobileOpen && <div className="scrim" onClick={() => setMobileOpen(false)} />}

      {/* Yon panel */}
      <aside className="sidebar glass" aria-label="Yon menyu">
        <div className="side-brand">
          <span className="brand-logo"><GraduationCap size={20} aria-hidden /></span>
          <span className="side-label min-w-0 leading-tight">
            <b className="block truncate text-[15px] text-[var(--text)]">{school}</b>
            <small className="block text-[11px] text-[var(--text-3)]">LMS · CRM</small>
          </span>
          {mobileOpen && (
            <button className="round-btn ml-auto" aria-label="Menyuni yopish" onClick={() => setMobileOpen(false)}><X /></button>
          )}
        </div>
        <button className="collapse-btn" aria-label={ap.collapsed ? "Menyuni yoyish" : "Menyuni yig'ish"} onClick={() => set({ collapsed: !ap.collapsed })}>
          {ap.collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
        <nav className="side-nav" aria-label="Asosiy menyu" ref={sideRef as React.RefObject<HTMLElement>}>
          <span className="liquid-pill" style={sidePill} aria-hidden />
          {items.map((i) => navLink(i, "side"))}
        </nav>
        <div className="side-foot side-nav">
          <Link href="/profile"><User aria-hidden /><span className="side-label flex-1 truncate">{name}</span></Link>
          <form action={logout}>
            <button className="flex h-[42px] w-full items-center gap-3 rounded-[13px] px-[13px] text-sm font-semibold text-[var(--text-2)] hover:bg-[var(--glass-hover)]">
              <LogOut size={19} aria-hidden /><span className="side-label">Chiqish</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Yuqori menyu */}
      <header className="topnav glass">
        {brand}
        <div className="crumb">
          <span>{school}</span><ChevronRight size={14} aria-hidden /><b>{active?.label ?? "Sahifa"}</b>
        </div>
        <nav className={`tnav ${items.length > 6 ? "many" : ""}`} aria-label="Asosiy menyu" ref={topRef as React.RefObject<HTMLElement>}>
          <span className="liquid-pill" style={topPill} aria-hidden />
          {items.map((i) => navLink(i, "tnav"))}
        </nav>
        <button className="search-field" onClick={() => setCmdk(true)}>
          <Search size={16} aria-hidden /><span>Qidirish: o'quvchi, sahifa…</span><kbd>Ctrl K</kbd>
        </button>
        <div className="flex items-center gap-2">
          {ap.layout === "top" && <button className="round-btn" aria-label="Qidirish (Ctrl+K)" title="Qidirish (Ctrl+K)" onClick={() => setCmdk(true)}><Search /></button>}
          <ThemeMenu ap={ap} set={set} />
          <Link href="/notifications" className="round-btn" aria-label={`Bildirishnomalar${unread ? `: ${unread} ta yangi` : ""}`} title="Bildirishnomalar">
            <Bell />{unread > 0 && <span className="dot" />}
          </Link>
          <ProfileMenu name={name} roleLabel={roleLabel} logout={logout} />
        </div>
      </header>

      <main className="shell-main">
        <div className="wrap">{children}</div>
      </main>

      {/* Dock */}
      <nav className="dock glass" aria-label="Asosiy menyu (dock)">
        {items.map((i) => navLink(i, "dock"))}
      </nav>

      {cmdk && <CommandPalette items={items} staff={["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER"].includes(role)} onClose={() => setCmdk(false)} />}
    </div>
  );
}

function ThemeMenu({ ap, set }: { ap: Appearance; set: (p: Partial<Appearance>) => void }) {
  const { open, setOpen, ref } = usePopover();
  const modes: { k: ThemeMode; label: string; Icon: typeof Sun }[] = [
    { k: "light", label: "Kunduzgi", Icon: Sun }, { k: "dark", label: "Tungi", Icon: Moon }, { k: "system", label: "Tizim", Icon: Monitor },
  ];
  const layouts: { k: Layout; label: string; Icon: typeof Sun }[] = [
    { k: "top", label: "Tepada", Icon: LayoutPanelTop }, { k: "side", label: "Yonda", Icon: LayoutPanelLeft }, { k: "dock", label: "Dock", Icon: Dock },
  ];
  return (
    <div className="relative" ref={ref}>
      <button className={`round-btn ${open ? "on" : ""}`} aria-label="Ko'rinish: mavzu va menyu" title="Ko'rinish" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="gem" aria-hidden />
      </button>
      {open && (
        <div className="menu-pop theme-pop" role="dialog" aria-label="Ko'rinish sozlamalari">
          <p className="px-2 pt-1 pb-2 text-[11px] font-semibold tracking-wider text-[var(--text-3)] uppercase">Mavzu rangi</p>
          <div className="theme-grid">
            {PALETTES.map((p) => (
              <button key={p.key} className={`mi ${ap.palette === p.key ? "on" : ""}`} onClick={() => set({ palette: p.key })} title={p.hint}>
                <span className="pal-dots" aria-hidden><i style={{ background: p.p }} /><i style={{ background: p.s }} /></span>
                <span className="flex-1 truncate">{p.label}</span>
                {ap.palette === p.key && <Check size={14} aria-hidden />}
              </button>
            ))}
          </div>
          <div className="seg-row" role="group" aria-label="Rejim">
            {modes.map(({ k, label, Icon }) => (
              <button key={k} className={ap.theme === k ? "on" : ""} aria-pressed={ap.theme === k} onClick={() => set({ theme: k })}><Icon size={14} aria-hidden />{label}</button>
            ))}
          </div>
          <div className="seg-row" role="group" aria-label="Shisha">
            {GLASSES.map((g) => (
              <button key={g.key} className={ap.glass === g.key ? "on" : ""} aria-pressed={ap.glass === g.key} onClick={() => set({ glass: g.key })}>{g.label}</button>
            ))}
          </div>
          <div className="seg-row" role="group" aria-label="Menyu joylashuvi">
            {layouts.map(({ k, label, Icon }) => (
              <button key={k} className={ap.layout === k ? "on" : ""} aria-pressed={ap.layout === k} onClick={() => set({ layout: k })}><Icon size={14} aria-hidden />{label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileMenu({ name, roleLabel, logout }: { name: string; roleLabel: string; logout: () => Promise<void> }) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div className="relative" ref={ref}>
      <button className="me-btn" aria-expanded={open} aria-label="Profil menyusi" onClick={() => setOpen(!open)}>
        <span className="avatar">{initials(name)}</span>
        <span className="me-text text-left leading-tight">
          <b className="block max-w-[140px] truncate text-[13px] text-[var(--text)]">{name}</b>
          <small className="block text-[11px] text-[var(--text-3)]">{roleLabel}</small>
        </span>
      </button>
      {open && (
        <div className="menu-pop" role="menu">
          <div className="px-2.5 pt-1.5 pb-2">
            <p className="truncate text-sm font-semibold text-[var(--text)]">{name}</p>
            <p className="text-xs text-[var(--text-3)]">{roleLabel}</p>
          </div>
          <hr />
          <Link href="/profile" className="mi" role="menuitem" onClick={() => setOpen(false)}><User size={16} aria-hidden />Profil va sozlamalar</Link>
          <Link href="/notifications" className="mi" role="menuitem" onClick={() => setOpen(false)}><Bell size={16} aria-hidden />Bildirishnomalar</Link>
          <hr />
          <form action={logout}>
            <button className="mi" role="menuitem"><LogOut size={16} aria-hidden />Chiqish</button>
          </form>
        </div>
      )}
    </div>
  );
}

type Hit = { key: string; group: string; label: string; sub?: string; href: string; Icon: typeof Sun };

function CommandPalette({ items, staff, onClose }: { items: Item[]; staff: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [students, setStudents] = useState<StudentHit[]>([]);
  const [, startTransition] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!staff || q.trim().length < 2) return;
    const t = setTimeout(() => startTransition(async () => setStudents(await searchStudents(q))), 180);
    return () => clearTimeout(t);
  }, [q, staff]);

  const norm = q.trim().toLowerCase();
  const pages: Hit[] = items
    .filter((i) => !norm || i.label.toLowerCase().includes(norm) || i.href.includes(norm))
    .map((i) => ({ key: i.href, group: "Sahifalar", label: i.label, href: i.href, Icon: ICONS[i.icon] }));
  const people: Hit[] = norm.length >= 2
    ? students.map((s) => ({ key: s.id, group: "O'quvchilar", label: s.name, sub: s.className ?? undefined, href: `/students/${s.id}`, Icon: Users }))
    : [];
  const hits = [...people, ...pages];
  const cur = Math.min(sel, Math.max(hits.length - 1, 0));

  const go = (h?: Hit) => { if (!h) return; onClose(); router.push(h.href); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((cur + 1) % Math.max(hits.length, 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((cur - 1 + hits.length) % Math.max(hits.length, 1)); }
    else if (e.key === "Enter") { e.preventDefault(); go(hits[cur]); }
    else if (e.key === "Escape") onClose();
  };
  useEffect(() => { listRef.current?.querySelector(".sel")?.scrollIntoView({ block: "nearest" }); }, [cur]);

  let lastGroup = "";
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Qidiruv">
        <div className="cmdk-input">
          <Search size={20} aria-hidden />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} onKeyDown={onKey}
            placeholder={staff ? "O'quvchi ismi yoki sahifa…" : "Sahifa nomi…"} aria-label="Qidiruv" />
          <kbd>Esc</kbd>
        </div>
        <div className="cmdk-list" ref={listRef}>
          {hits.length === 0 && <p className="px-3 py-6 text-center text-sm text-[var(--text-3)]">Hech narsa topilmadi. Boshqa so&apos;z bilan urinib ko&apos;ring.</p>}
          {hits.map((h, idx) => {
            const head = h.group !== lastGroup ? <p className="cmdk-group">{h.group}</p> : null;
            lastGroup = h.group;
            return (
              <div key={h.key}>
                {head}
                <button className={`cmdk-item ${idx === cur ? "sel" : ""}`} onMouseEnter={() => setSel(idx)} onClick={() => go(h)}>
                  <span className="ic"><h.Icon size={17} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm font-semibold text-[var(--text)]">{h.label}</b>
                    {h.sub && <small className="text-xs text-[var(--text-3)]">{h.sub}</small>}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
