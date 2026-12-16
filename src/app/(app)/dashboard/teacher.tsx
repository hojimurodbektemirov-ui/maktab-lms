import Link from "next/link";
import { db } from "@/lib/db";
import { Card, Empty, Stat } from "@/components/ui";
import { dayStart, fmtDate, PERIOD_TIMES, weekday } from "@/lib/format";

export async function TeacherDashboard({ userId }: { userId: string }) {
  const today = dayStart();
  const dow = weekday(today);
  const [mySlots, subs, courses, homeroom, toGrade] = await Promise.all([
    db.scheduleSlot.findMany({
      where: { dayOfWeek: dow, course: { teacherId: userId } },
      include: { course: { include: { class: true, subject: true } }, substitutions: { where: { date: today }, include: { substitute: true } } },
      orderBy: { period: "asc" },
    }),
    db.substitution.findMany({
      where: { date: today, substituteId: userId },
      include: { slot: { include: { course: { include: { class: true, subject: true, teacher: true } } } } },
    }),
    db.course.findMany({ where: { teacherId: userId }, include: { class: true, subject: true, _count: { select: { assignments: true } } } }),
    db.classGroup.findMany({ where: { homeroomId: userId }, include: { students: { where: { status: "ACTIVE" }, select: { id: true } } } }),
    db.submission.findMany({
      where: { score: null, assignment: { course: { teacherId: userId }, type: { not: "QUIZ" } } },
      include: { assignment: { include: { course: { include: { class: true, subject: true } } } } },
    }),
  ]);

  const lessons = [
    ...mySlots.map((s) => ({ period: s.period, title: `${s.course.class.name} · ${s.course.subject.name}`, room: s.room, courseId: s.course.id, note: s.substitutions[0] ? `O'rningizga: ${s.substitutions[0].substitute.name}` : null })),
    ...subs.map((s) => ({ period: s.slot.period, title: `${s.slot.course.class.name} · ${s.slot.course.subject.name}`, room: s.slot.room, courseId: s.slot.course.id, note: `O'rinbosar (${s.slot.course.teacher.name} o'rniga)` })),
  ].sort((a, b) => a.period - b.period);

  const homeroomMarked = await Promise.all(
    homeroom.map(async (c) => ({
      c,
      marked: (await db.attendance.count({ where: { date: today, studentId: { in: c.students.map((s) => s.id) } } })) > 0,
    })),
  );

  const byAssignment = new Map<string, { a: (typeof toGrade)[number]["assignment"]; n: number }>();
  for (const s of toGrade) {
    const e = byAssignment.get(s.assignmentId) ?? { a: s.assignment, n: 0 };
    e.n++;
    byAssignment.set(s.assignmentId, e);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Bugungi darslar" value={lessons.length} />
        <Stat label="Kurslarim" value={courses.length} href="/courses" />
        <Stat label="Tekshirilmagan ishlar" value={toGrade.length} tone={toGrade.length ? "warn" : "good"} />
        <Stat label="Sinf rahbarligi" value={homeroom.map((h) => h.name).join(", ") || "—"} />
      </div>

      {homeroomMarked.filter((h) => !h.marked).map(({ c }) => (
        <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>{c.name} sinfida bugungi yo&apos;qlama hali qilinmagan.</span>
          <Link href={`/attendance?class=${c.id}`} className="btn-primary btn-sm">Hozir belgilash</Link>
        </div>
      ))}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Bugungi darslarim" pad={false}>
          {lessons.length === 0 ? (
            <div className="p-4"><Empty title="Bugun darsingiz yo'q" /></div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lessons.map((l, i) => (
                <li key={i} className="flex items-center gap-4 px-4 py-3">
                  <div className="w-20 shrink-0 text-xs text-slate-500">
                    <p className="font-semibold text-slate-800">{l.period}-soat</p>
                    {PERIOD_TIMES[l.period]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/courses/${l.courseId}`} className="font-medium hover:underline">{l.title}</Link>
                    <p className="text-xs text-slate-500">{l.room ? `${l.room}-xona` : ""} {l.note && <span className="text-amber-700">· {l.note}</span>}</p>
                  </div>
                  <Link href={`/courses/${l.courseId}?tab=journal`} className="btn-secondary btn-sm">Jurnal</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Tekshirish kerak" pad={false}>
          {byAssignment.size === 0 ? (
            <div className="p-4"><Empty title="Hammasi tekshirilgan" /></div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {[...byAssignment.values()].map(({ a, n }) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <Link href={`/assignments/${a.id}`} className="font-medium hover:underline">{a.title}</Link>
                    <p className="text-xs text-slate-500">{a.course.class.name} · {a.course.subject.name} · muddat {fmtDate(a.dueAt)}</p>
                  </div>
                  <span className="badge bg-amber-100 text-amber-800">{n} ta ish</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
