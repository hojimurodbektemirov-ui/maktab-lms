import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DAYS, dayKey, fmtDateFull, parseDay, PERIOD_TIMES, weekday } from "@/lib/format";
import { findSubstitutes, uncoveredSlots } from "@/lib/schedule";
import { Card, Empty, Notice, PageHeader, Tabs } from "@/components/ui";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { SubmitButton } from "@/components/submit-button";
import { addSlot, assignSubstitute, deleteSlot, markAbsent, removeAbsence, removeSubstitute } from "./actions";

export const metadata = { title: "Dars jadvali" };

type SP = Promise<{ view?: string; class?: string; teacher?: string; date?: string; error?: string; slot?: string }>;
const PERIODS = [1, 2, 3, 4, 5, 6, 7];
const WEEK = [1, 2, 3, 4, 5, 6];

type GridSlot = { id: string; dayOfWeek: number; period: number; room: string | null; course: { subject: { name: string; color: string }; class: { name: string }; teacher: { name: string } } };

function Grid({ slots, show, canDelete }: { slots: GridSlot[]; show: "teacher" | "class"; canDelete: boolean }) {
  const at = new Map(slots.map((s) => [`${s.dayOfWeek}-${s.period}`, s]));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr>
            <th className="w-24 border-b border-slate-200 bg-slate-50 px-2 py-2 text-left text-xs font-semibold text-slate-500">Soat</th>
            {WEEK.map((d) => (
              <th key={d} className="border-b border-slate-200 bg-slate-50 px-2 py-2 text-left text-xs font-semibold text-slate-500">{DAYS[d]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERIODS.map((p) => (
            <tr key={p}>
              <td className="border-b border-slate-100 px-2 py-1.5 align-top text-xs text-slate-500">
                <p className="font-semibold text-slate-700">{p}</p>
                {PERIOD_TIMES[p]}
              </td>
              {WEEK.map((d) => {
                const s = at.get(`${d}-${p}`);
                return (
                  <td key={d} className="h-16 border-b border-l border-slate-100 p-1 align-top">
                    {s && (
                      <div className="group relative h-full rounded-md px-2 py-1.5" style={{ backgroundColor: `${s.course.subject.color}14`, borderLeft: `3px solid ${s.course.subject.color}` }}>
                        <p className="text-xs font-semibold text-slate-800">{s.course.subject.name}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {show === "teacher" ? s.course.teacher.name : s.course.class.name}
                          {s.room ? ` · ${s.room}` : ""}
                        </p>
                        {canDelete && (
                          <form action={deleteSlot} className="absolute right-1 top-1 hidden group-hover:block">
                            <input type="hidden" name="id" value={s.id} />
                            <button className="rounded px-1 text-xs text-slate-400 hover:bg-white hover:text-rose-600" aria-label="Darsni o'chirish">✕</button>
                          </form>
                        )}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const include = { course: { include: { subject: true, class: true, teacher: true } } } as const;

export default async function SchedulePage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER", "STUDENT"]);
  const sp = await searchParams;
  const manager = user.role === "DIRECTOR" || user.role === "ADMIN";

  if (user.role === "STUDENT") {
    const st = await db.student.findUnique({ where: { userId: user.id } });
    const slots = st?.classId ? await db.scheduleSlot.findMany({ where: { course: { classId: st.classId } }, include }) : [];
    return (<><PageHeader title="Dars jadvali" /><Card pad={false}><Grid slots={slots} show="teacher" canDelete={false} /></Card></>);
  }

  const view = sp.view ?? (manager ? "class" : "mine");
  const tabs = [
    ...(user.role === "TEACHER" ? [{ key: "mine", label: "Mening jadvalim", href: "/schedule?view=mine" }] : []),
    { key: "class", label: "Sinflar bo'yicha", href: "/schedule?view=class" },
    { key: "teacher", label: "O'qituvchilar bo'yicha", href: "/schedule?view=teacher" },
    ...(manager ? [{ key: "today", label: "Kelmagan o'qituvchilar va o'rinbosar", href: "/schedule?view=today" }] : []),
  ];

  let body: React.ReactNode;

  if (view === "today" && manager) {
    const date = parseDay(sp.date);
    const [teachers, absences, slots] = await Promise.all([
      db.user.findMany({ where: { role: "TEACHER", active: true }, orderBy: { name: "asc" } }),
      db.teacherAbsence.findMany({ where: { date }, include: { teacher: true } }),
      uncoveredSlots(date),
    ]);
    const candidates = new Map(await Promise.all(slots.map(async (s) => [s.id, await findSubstitutes(s.id, date)] as const)));
    body = (
      <div className="space-y-6">
        <form className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="view" value="today" />
          <div>
            <label className="label" htmlFor="d">Sana</label>
            <input id="d" type="date" name="date" defaultValue={dayKey(date)} className="input" />
          </div>
          <button className="btn-secondary">Ko&apos;rish</button>
          <p className="pb-2 text-sm text-slate-500">{DAYS[weekday(date)] ?? "Yakshanba"}, {fmtDateFull(date)}</p>
        </form>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="O'qituvchi kelmasa" className="lg:col-span-1">
            <form action={markAbsent} className="space-y-3">
              <input type="hidden" name="date" value={dayKey(date)} />
              <div>
                <label className="label" htmlFor="t">O&apos;qituvchi</label>
                <select id="t" name="teacherId" className="input" required>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="r">Sabab</label>
                <input id="r" name="reason" className="input" placeholder="Kasal, ta'til, malaka oshirish…" />
              </div>
              <SubmitButton>Kelmagan deb belgilash</SubmitButton>
            </form>
            {absences.length > 0 && (
              <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {absences.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                    <span>{a.teacher.name}{a.reason && <span className="text-slate-500"> · {a.reason}</span>}</span>
                    <form action={removeAbsence}>
                      <input type="hidden" name="id" value={a.id} />
                      <button className="text-xs text-slate-500 hover:text-rose-600">Bekor qilish</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="O'rinbosar kerak bo'lgan darslar" className="lg:col-span-2" pad={false}>
            {slots.length === 0 ? (
              <div className="p-4"><Empty title="Bu kunda o'rinbosar kerak emas">Kelmagan o&apos;qituvchi belgilansa, uning darslari shu yerda chiqadi.</Empty></div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {slots.map((s) => {
                  const sub = s.substitutions[0];
                  const cands = candidates.get(s.id) ?? [];
                  return (
                    <li key={s.id} id={s.id} className={`px-4 py-3 ${sp.slot === s.id ? "bg-amber-50" : ""}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium">{s.period}-soat · {s.course.class.name} · {s.course.subject.name}</p>
                          <p className="text-xs text-slate-500">{PERIOD_TIMES[s.period]} · asosiy o&apos;qituvchi: {s.course.teacher.name}</p>
                        </div>
                        {sub && (
                          <form action={removeSubstitute} className="flex items-center gap-2">
                            <span className="badge bg-emerald-100 text-emerald-800">{sub.substitute.name}</span>
                            <input type="hidden" name="id" value={sub.id} />
                            <button className="text-xs text-slate-500 hover:text-rose-600">Almashtirish</button>
                          </form>
                        )}
                      </div>
                      {!sub && (
                        cands.length === 0 ? (
                          <p className="mt-2 text-sm text-rose-700">Bu soatda bo&apos;sh o&apos;qituvchi yo&apos;q.</p>
                        ) : (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {cands.slice(0, 6).map((c) => (
                              <form key={c.id} action={assignSubstitute}>
                                <input type="hidden" name="slotId" value={s.id} />
                                <input type="hidden" name="date" value={dayKey(date)} />
                                <input type="hidden" name="substituteId" value={c.id} />
                                <button className={`rounded-lg border px-3 py-1.5 text-left text-xs hover:border-brand-500 hover:bg-brand-50 ${c.sameSubject ? "border-emerald-300 bg-emerald-50" : "border-slate-200"}`}>
                                  <span className="block font-medium text-slate-800">{c.name}</span>
                                  <span className="text-slate-500">{c.sameSubject ? "Shu fan · " : ""}bugun {c.loadToday} dars</span>
                                </button>
                              </form>
                            ))}
                          </div>
                        )
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    );
  } else if (view === "teacher" || view === "mine") {
    const teachers = await db.user.findMany({ where: { role: "TEACHER", active: true }, orderBy: { name: "asc" } });
    const tid = view === "mine" ? user.id : (sp.teacher ?? teachers[0]?.id);
    const slots = tid ? await db.scheduleSlot.findMany({ where: { course: { teacherId: tid } }, include }) : [];
    body = (
      <>
        {view === "teacher" && (
          <form className="mb-4 max-w-xs">
            <input type="hidden" name="view" value="teacher" />
            <AutoSubmitSelect name="teacher" defaultValue={tid} label="O'qituvchi">
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </AutoSubmitSelect>
          </form>
        )}
        <Card title={`Haftalik yuklama: ${slots.length} soat`} pad={false}>
          <Grid slots={slots} show="class" canDelete={false} />
        </Card>
      </>
    );
  } else {
    const classes = await db.classGroup.findMany({ orderBy: [{ grade: "asc" }, { name: "asc" }] });
    const cid = sp.class ?? classes[0]?.id;
    const [slots, courses] = await Promise.all([
      db.scheduleSlot.findMany({ where: { course: { classId: cid } }, include }),
      db.course.findMany({ where: { classId: cid }, include: { subject: true, teacher: true, _count: { select: { slots: true } } } }),
    ]);
    body = (
      <>
        <div className="mb-4 flex flex-wrap gap-2">
          {classes.map((c) => (
            <Link key={c.id} href={`/schedule?view=class&class=${c.id}`} className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${c.id === cid ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
              {c.name}
            </Link>
          ))}
        </div>
        {sp.error && <Notice tone="error">{sp.error}</Notice>}
        <Card pad={false}><Grid slots={slots} show="teacher" canDelete={manager} /></Card>
        {manager && (
          <Card title="Jadvalga dars qo'shish" className="mt-6">
            <form action={addSlot} className="grid gap-3 sm:grid-cols-4">
              <select name="courseId" className="input" aria-label="Fan" required>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.subject.name} — {c.teacher.name} ({c._count.slots} soat)</option>)}
              </select>
              <select name="dayOfWeek" className="input" aria-label="Kun">
                {WEEK.map((d) => <option key={d} value={d}>{DAYS[d]}</option>)}
              </select>
              <select name="period" className="input" aria-label="Soat">
                {PERIODS.map((p) => <option key={p} value={p}>{p}-soat ({PERIOD_TIMES[p]})</option>)}
              </select>
              <SubmitButton>Qo&apos;shish</SubmitButton>
            </form>
            <p className="mt-2 text-xs text-slate-500">Tizim sinf va o&apos;qituvchi bandligini tekshiradi, to&apos;qnashuvga yo&apos;l qo&apos;ymaydi.</p>
          </Card>
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader title="Dars jadvali" />
      <Tabs tabs={tabs} active={view} />
      {body}
    </>
  );
}
