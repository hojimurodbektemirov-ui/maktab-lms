import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { createClass } from "./actions";

export const metadata = { title: "Sinflar" };

export default async function ClassesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER"]);
  const { error } = await searchParams;
  const manager = user.role !== "TEACHER";
  const [classes, teachers] = await Promise.all([
    db.classGroup.findMany({
      where: manager ? {} : { OR: [{ homeroomId: user.id }, { courses: { some: { teacherId: user.id } } }] },
      orderBy: [{ grade: "asc" }, { name: "asc" }],
      include: { homeroom: true, _count: { select: { students: { where: { status: "ACTIVE" } }, courses: true } } },
    }),
    manager ? db.user.findMany({ where: { role: "TEACHER", active: true }, orderBy: { name: "asc" } }) : Promise.resolve([]),
  ]);
  return (
    <>
      <PageHeader title="Sinflar" subtitle={`${classes.length} ta sinf`} />
      {error && <Notice tone="error">{error === "exists" ? "Bunday nomli sinf bor." : "Ma'lumotlarni tekshiring."}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {classes.map((c) => (
          <Link key={c.id} href={`/classes/${c.id}`} className="card p-5 transition-colors hover:border-brand-500">
            <p className="text-2xl font-semibold text-ink">{c.name}</p>
            <p className="mt-1 text-sm text-slate-600">{c._count.students} o&apos;quvchi · {c._count.courses} fan</p>
            <p className="mt-3 text-xs text-slate-500">Sinf rahbari: {c.homeroom?.name ?? "—"}{c.room ? ` · ${c.room}-xona` : ""}</p>
          </Link>
        ))}
      </div>
      {manager && (
        <Card title="Yangi sinf" className="mt-6">
          <form action={createClass} className="grid gap-3 sm:grid-cols-5">
            <input name="name" placeholder="Masalan: 10-A" aria-label="Sinf nomi" required className="input" />
            <input name="grade" type="number" min={0} max={11} placeholder="Sinf darajasi" aria-label="Daraja" required className="input" />
            <input name="room" placeholder="Xona" aria-label="Xona" className="input" />
            <select name="homeroomId" aria-label="Sinf rahbari" className="input">
              <option value="">Sinf rahbari…</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <SubmitButton>Sinf qo&apos;shish</SubmitButton>
          </form>
        </Card>
      )}
    </>
  );
}
