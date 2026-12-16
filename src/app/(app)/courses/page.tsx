import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Kurslar" };

export default async function CoursesPage() {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER", "STUDENT"]);
  let where = {};
  if (user.role === "TEACHER") where = { teacherId: user.id };
  if (user.role === "STUDENT") {
    const st = await db.student.findUnique({ where: { userId: user.id } });
    where = { classId: st?.classId ?? "-" };
  }
  const courses = await db.course.findMany({
    where,
    include: { class: true, subject: true, teacher: true, _count: { select: { assignments: true, modules: true } } },
    orderBy: [{ class: { grade: "asc" } }, { class: { name: "asc" } }, { subject: { name: "asc" } }],
  });
  const groups = new Map<string, typeof courses>();
  for (const c of courses) groups.set(c.class.name, [...(groups.get(c.class.name) ?? []), c]);

  return (
    <>
      <PageHeader title={user.role === "TEACHER" ? "Kurslarim" : "Kurslar"} subtitle={`${courses.length} ta kurs`} />
      {courses.length === 0 && <Empty title="Kurs yo'q" />}
      <div className="space-y-8">
        {[...groups.entries()].map(([cls, list]) => (
          <section key={cls}>
            {user.role !== "STUDENT" && <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{cls}</h2>}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {list.map((c) => (
                <Link key={c.id} href={`/courses/${c.id}`} className="card overflow-hidden transition-colors hover:border-brand-500">
                  <div className="h-2" style={{ background: c.subject.color }} />
                  <div className="p-4">
                    <p className="font-semibold text-ink">{c.subject.name}</p>
                    <p className="text-sm text-slate-500">{c.class.name} · {c.teacher.name}</p>
                    <p className="mt-3 text-xs text-slate-500">{c._count.modules} bo&apos;lim · {c._count.assignments} vazifa</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
