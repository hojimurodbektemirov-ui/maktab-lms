import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { addDays, dayKey, dayStart, fmtDateFull, fullName, parseDay, pct } from "@/lib/format";
import { Card, Empty, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { saveAttendance } from "./actions";

export const metadata = { title: "Davomat" };

type SP = Promise<{ class?: string; date?: string; saved?: string; error?: string }>;

export default async function AttendancePage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER"]);
  const sp = await searchParams;
  const date = parseDay(sp.date);
  const isToday = date.getTime() === dayStart().getTime();

  const classes = await db.classGroup.findMany({
    where: user.role === "TEACHER" ? { OR: [{ homeroomId: user.id }, { courses: { some: { teacherId: user.id } } }] } : {},
    orderBy: [{ grade: "asc" }, { name: "asc" }],
    include: { students: { where: { status: "ACTIVE" }, select: { id: true } } },
  });
  if (classes.length === 0) {
    return (<><PageHeader title="Davomat" /><Empty title="Sizga biriktirilgan sinf yo'q" /></>);
  }
  const preferred = user.role === "TEACHER" ? classes.find((c) => c.homeroomId === user.id) : undefined;
  const cls = classes.find((c) => c.id === sp.class) ?? preferred ?? classes[0];

  const [students, records, overview] = await Promise.all([
    db.student.findMany({ where: { classId: cls.id, status: "ACTIVE" }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
    db.attendance.findMany({ where: { date, student: { classId: cls.id } } }),
    db.attendance.groupBy({ by: ["status"], where: { date, studentId: { in: classes.flatMap((c) => c.students.map((s) => s.id)) } }, _count: true }),
  ]);
  const rec = new Map(records.map((r) => [r.studentId, r]));
  const marked = records.length > 0;

  // 30 kunlik foiz har bir o'quvchi uchun
  const month = await db.attendance.groupBy({
    by: ["studentId", "status"],
    where: { studentId: { in: students.map((s) => s.id) }, date: { gte: addDays(date, -30), lte: date } },
    _count: true,
  });
  const rate = new Map<string, { ok: number; all: number }>();
  for (const r of month) {
    const e = rate.get(r.studentId) ?? { ok: 0, all: 0 };
    e.all += r._count;
    if (r.status !== "ABSENT") e.ok += r._count;
    rate.set(r.studentId, e);
  }
  const ov = new Map(overview.map((o) => [o.status, o._count]));

  return (
    <>
      <PageHeader
        title="Davomat"
        subtitle={`${fmtDateFull(date)}${isToday ? " · bugun" : ""}`}
        actions={
          <form className="flex gap-2">
            <input type="hidden" name="class" value={cls.id} />
            <input type="date" name="date" defaultValue={dayKey(date)} className="input w-auto" aria-label="Sana" />
            <button className="btn-secondary">Ko&apos;rish</button>
          </form>
        }
      />
      {sp.saved !== undefined && (
        <Notice tone="success">
          Davomat saqlandi.{Number(sp.saved) > 0 ? ` ${sp.saved} ta o'quvchining ota-onasiga xabar yuborildi.` : ""}
        </Notice>
      )}
      {sp.error && <Notice tone="error">Bu sinf uchun davomat belgilashga ruxsatingiz yo&apos;q.</Notice>}

      <div className="mb-4 flex flex-wrap gap-2">
        {classes.map((c) => (
          <Link
            key={c.id}
            href={`/attendance?class=${c.id}&date=${dayKey(date)}`}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${c.id === cls.id ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
          >
            {c.name}
          </Link>
        ))}
      </div>

      {user.role !== "TEACHER" && (
        <div className="mb-4 flex flex-wrap gap-2 text-xs">
          {Object.entries(ATTENDANCE_STATUS).map(([k, v]) => (
            <span key={k} className={`badge ${v.cls}`}>{v.label}: {ov.get(k) ?? 0}</span>
          ))}
        </div>
      )}

      <Card
        title={`${cls.name} · ${students.length} o'quvchi`}
        actions={marked ? <span className="badge bg-emerald-100 text-emerald-800">Belgilangan</span> : <span className="badge bg-amber-100 text-amber-800">Belgilanmagan</span>}
        pad={false}
      >
        {students.length === 0 ? (
          <div className="p-4"><Empty title="Sinfda o'quvchi yo'q" /></div>
        ) : (
          <form action={saveAttendance}>
            <input type="hidden" name="classId" value={cls.id} />
            <input type="hidden" name="date" value={dayKey(date)} />
            <ul className="divide-y divide-slate-100">
              {students.map((s, i) => {
                const r = rec.get(s.id);
                const current = r?.status ?? "PRESENT";
                const rt = rate.get(s.id);
                return (
                  <li key={s.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        <span className="mr-2 text-slate-400 tabular-nums">{i + 1}.</span>
                        {fullName(s)}
                      </p>
                      {rt && <p className="text-xs text-slate-500">30 kun: {pct(rt.ok, rt.all)}% qatnashgan{r?.notified ? " · ota-onaga xabar ketgan" : ""}</p>}
                    </div>
                    <fieldset className="flex gap-1" aria-label={`${fullName(s)} holati`}>
                      {Object.entries(ATTENDANCE_STATUS).map(([k, v]) => (
                        <label key={k} className="cursor-pointer">
                          <input type="radio" name={`s_${s.id}`} value={k} defaultChecked={current === k} className="peer sr-only" />
                          <span className={`block min-w-11 rounded-lg border border-slate-200 px-2.5 py-2 text-center text-xs font-medium text-slate-500 peer-checked:border-transparent peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 ${v.on}`}>
                            {v.label}
                          </span>
                        </label>
                      ))}
                    </fieldset>
                    <input name={`n_${s.id}`} defaultValue={r?.note ?? ""} placeholder="Izoh" aria-label="Izoh" className="input sm:w-36" />
                  </li>
                );
              })}
            </ul>
            <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3">
              <p className="text-xs text-slate-500">Kelmagan va kechikkanlarning ota-onasiga Telegram va ilova orqali darhol xabar boradi.</p>
              <SubmitButton>Saqlash</SubmitButton>
            </div>
          </form>
        )}
      </Card>
    </>
  );
}
