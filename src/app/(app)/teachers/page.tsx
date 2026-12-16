import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLES } from "@/lib/constants";
import { addDays, dayStart } from "@/lib/format";
import { Badge, Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { createStaff, toggleActive } from "./actions";

export const metadata = { title: "Xodimlar" };

export default async function TeachersPage({ searchParams }: { searchParams: Promise<{ created?: string; error?: string }> }) {
  const me = await requireUser(["DIRECTOR", "ADMIN"]);
  const sp = await searchParams;
  const flashRaw = (await cookies()).get("flash_pw")?.value;
  const flash = flashRaw ? (JSON.parse(flashRaw) as { phone: string; password: string }) : null;
  const [staff, subjects, absences] = await Promise.all([
    db.user.findMany({
      where: { role: { in: ["TEACHER", "ADMIN", "ACCOUNTANT"] } },
      orderBy: [{ role: "desc" }, { name: "asc" }],
      include: {
        teacherSubjects: { include: { subject: true } },
        courses: { include: { class: true, subject: true, _count: { select: { slots: true } } } },
        homeroomOf: true,
      },
    }),
    db.subject.findMany({ orderBy: { name: "asc" } }),
    db.teacherAbsence.groupBy({ by: ["teacherId"], where: { date: { gte: addDays(dayStart(), -90) } }, _count: true }),
  ]);
  const abs = new Map(absences.map((a) => [a.teacherId, a._count]));
  return (
    <>
      <PageHeader title="O'qituvchilar va xodimlar" subtitle={`${staff.filter((s) => s.role === "TEACHER").length} o'qituvchi`} />
      {sp.created && flash && <Notice tone="warn">Hisob ochildi: <b>{flash.phone}</b>, vaqtinchalik parol: <b>{flash.password}</b>. Xodimga bering.</Notice>}
      {sp.error && <Notice tone="error">{sp.error === "phone" ? "Bu telefon raqam bilan hisob bor." : "Xato."}</Notice>}
      <Card pad={false}>
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Xodim</th><th>Fanlar</th><th>Sinflar</th><th>Yuklama</th><th>Kelmagan (90 kun)</th><th></th></tr></thead>
            <tbody>
              {staff.map((t) => (
                <tr key={t.id} className={t.active ? "" : "opacity-50"}>
                  <td>
                    <p className="font-medium">{t.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">{t.phone} · {ROLES[t.role as keyof typeof ROLES]}{t.homeroomOf.length ? ` · ${t.homeroomOf.map((h) => h.name).join(", ")} rahbari` : ""}</p>
                  </td>
                  <td><div className="flex flex-wrap gap-1">{t.teacherSubjects.map((ts) => <Badge key={ts.id}>{ts.subject.name}</Badge>)}</div></td>
                  <td className="text-xs text-slate-600">{[...new Set(t.courses.map((c) => c.class.name))].join(", ") || "—"}</td>
                  <td className="tabular-nums">{t.courses.reduce((a, c) => a + c._count.slots, 0)} soat</td>
                  <td className="tabular-nums">{abs.get(t.id) ?? 0}</td>
                  <td className="text-right">
                    {me.role === "DIRECTOR" && t.id !== me.id && (
                      <form action={toggleActive}>
                        <input type="hidden" name="id" value={t.id} />
                        <button className="text-xs text-slate-500 hover:text-rose-600">{t.active ? "Bloklash" : "Faollashtirish"}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Yangi xodim" className="mt-6">
        <form action={createStaff} className="grid gap-3 sm:grid-cols-4">
          <input name="name" placeholder="F.I.Sh." aria-label="F.I.Sh." required className="input" />
          <input name="phone" type="tel" placeholder="+998…" aria-label="Telefon" required className="input" />
          <select name="role" aria-label="Lavozim" className="input">
            <option value="TEACHER">O&apos;qituvchi</option><option value="ADMIN">Administrator</option><option value="ACCOUNTANT">Buxgalter</option>
          </select>
          <SubmitButton>Qo&apos;shish</SubmitButton>
          <fieldset className="sm:col-span-4">
            <legend className="label">Fanlar (o&apos;qituvchi uchun)</legend>
            <div className="flex flex-wrap gap-2">
              {subjects.map((s) => (
                <label key={s.id} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm">
                  <input type="checkbox" name="subjects" value={s.id} /> {s.name}
                </label>
              ))}
            </div>
          </fieldset>
        </form>
      </Card>
    </>
  );
}
