import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, avg, dayStart, fullName, pct } from "@/lib/format";
import { Card, GradePill, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { addCourse } from "../actions";

export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER"]);
  const { id } = await params;
  const c = await db.classGroup.findUnique({
    where: { id },
    include: {
      homeroom: true,
      students: { where: { status: "ACTIVE" }, orderBy: [{ lastName: "asc" }] },
      courses: { include: { subject: true, teacher: true, _count: { select: { slots: true } } }, orderBy: { subject: { name: "asc" } } },
    },
  });
  if (!c) notFound();
  const manager = user.role !== "TEACHER";
  const ids = c.students.map((s) => s.id);
  const [grades, att, subjects, teachers] = await Promise.all([
    db.grade.groupBy({ by: ["studentId"], where: { studentId: { in: ids } }, _avg: { value: true } }),
    db.attendance.groupBy({ by: ["studentId", "status"], where: { studentId: { in: ids }, date: { gte: addDays(dayStart(), -30) } }, _count: true }),
    manager ? db.subject.findMany({ orderBy: { name: "asc" } }) : Promise.resolve([]),
    manager ? db.user.findMany({ where: { role: "TEACHER", active: true }, orderBy: { name: "asc" } }) : Promise.resolve([]),
  ]);
  const g = new Map(grades.map((x) => [x.studentId, x._avg.value]));
  const a = new Map<string, { ok: number; all: number }>();
  for (const r of att) {
    const e = a.get(r.studentId) ?? { ok: 0, all: 0 };
    e.all += r._count;
    if (r.status !== "ABSENT") e.ok += r._count;
    a.set(r.studentId, e);
  }
  const classAvg = avg(grades.map((x) => x._avg.value ?? 0).filter(Boolean));

  return (
    <>
      <PageHeader
        title={`${c.name} sinf`}
        subtitle={`Sinf rahbari: ${c.homeroom?.name ?? "—"} · ${c.students.length} o'quvchi · o'rtacha baho ${classAvg ?? "—"}`}
        actions={<>
          <Link href={`/attendance?class=${c.id}`} className="btn-secondary">Davomat</Link>
          <Link href={`/schedule?view=class&class=${c.id}`} className="btn-secondary">Jadval</Link>
        </>}
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="O'quvchilar" pad={false} className="lg:col-span-3">
          <table className="table">
            <thead><tr><th>#</th><th>F.I.Sh.</th><th>O&apos;rtacha</th><th>Davomat (30 kun)</th></tr></thead>
            <tbody>
              {c.students.map((s, i) => {
                const at = a.get(s.id);
                const p = at ? pct(at.ok, at.all) : null;
                return (
                  <tr key={s.id}>
                    <td className="text-slate-400 tabular-nums">{i + 1}</td>
                    <td><Link href={`/students/${s.id}`} className="font-medium hover:underline">{fullName(s)}</Link></td>
                    <td><GradePill value={g.get(s.id) ?? null} /></td>
                    <td className={`tabular-nums ${p !== null && p < 90 ? "text-rose-700" : ""}`}>{p === null ? "—" : `${p}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        <Card title="Fanlar va o'qituvchilar" pad={false} className="lg:col-span-2">
          <ul className="divide-y divide-slate-100">
            {c.courses.map((co) => (
              <li key={co.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                <Link href={`/courses/${co.id}`} className="hover:underline">
                  <span className="mr-2 inline-block size-2 rounded-full" style={{ background: co.subject.color }} />
                  {co.subject.name}
                </Link>
                <span className="text-right text-xs text-slate-500">{co.teacher.name} · {co._count.slots} soat/hafta</span>
              </li>
            ))}
          </ul>
          {manager && (
            <form action={addCourse} className="grid gap-2 border-t border-slate-100 p-4">
              <input type="hidden" name="classId" value={c.id} />
              <select name="subjectId" aria-label="Fan" className="input">{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
              <select name="teacherId" aria-label="O'qituvchi" className="input">{teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
              <SubmitButton className="btn-secondary">Fan qo&apos;shish / o&apos;qituvchini almashtirish</SubmitButton>
            </form>
          )}
        </Card>
      </div>
    </>
  );
}
