import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MANAGERS } from "@/lib/constants";
import { balances } from "@/lib/finance";
import { fullName, money } from "@/lib/format";
import { Card, Empty, Notice, PageHeader } from "@/components/ui";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { SubmitButton } from "@/components/submit-button";
import { createStudent } from "./actions";

export const metadata = { title: "O'quvchilar" };

type SP = Promise<{ q?: string; class?: string; status?: string; new?: string; error?: string; firstName?: string; lastName?: string; parentName?: string; parentPhone?: string }>;

export default async function StudentsPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER"]);
  const sp = await searchParams;
  const q = sp.q?.trim();
  const manager = MANAGERS.includes(user.role);
  const classes = await db.classGroup.findMany({ orderBy: [{ grade: "asc" }, { name: "asc" }] });

  const students = await db.student.findMany({
    where: {
      status: sp.status ?? "ACTIVE",
      ...(sp.class ? { classId: sp.class } : {}),
      ...(q ? { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }] } : {}),
      ...(user.role === "TEACHER" ? { class: { OR: [{ homeroomId: user.id }, { courses: { some: { teacherId: user.id } } }] } } : {}),
    },
    include: { class: true, parents: { include: { parent: true } } },
    orderBy: [{ class: { grade: "asc" } }, { lastName: "asc" }],
  });
  const showMoney = user.role !== "TEACHER";
  const bal = showMoney ? await balances(students.map((s) => s.id)) : new Map<string, number>();

  return (
    <>
      <PageHeader
        title="O'quvchilar"
        subtitle={`${students.length} ta o'quvchi`}
        actions={manager && <Link href="/students?new=1#yangi" className="btn-primary">Yangi o&apos;quvchi</Link>}
      />
      {sp.error && <Notice tone="error">Ism va familiya majburiy.</Notice>}

      {manager && sp.new && (
        <Card title="Yangi o'quvchi qo'shish" className="mb-6">
          <form id="yangi" action={createStudent} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div><label className="label" htmlFor="ln">Familiya</label><input id="ln" name="lastName" required defaultValue={sp.lastName} className="input" /></div>
            <div><label className="label" htmlFor="fn">Ism</label><input id="fn" name="firstName" required defaultValue={sp.firstName} className="input" /></div>
            <div><label className="label" htmlFor="bd">Tug&apos;ilgan sana</label><input id="bd" name="birthDate" type="date" className="input" /></div>
            <div>
              <label className="label" htmlFor="g">Jinsi</label>
              <select id="g" name="gender" className="input"><option value="M">O&apos;g&apos;il</option><option value="F">Qiz</option></select>
            </div>
            <div>
              <label className="label" htmlFor="c">Sinf</label>
              <select id="c" name="classId" className="input">{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            </div>
            <div><label className="label" htmlFor="mf">Oylik to&apos;lov (so&apos;m)</label><input id="mf" name="monthlyFee" type="number" step={1000} defaultValue={2500000} className="input" /></div>
            <div><label className="label" htmlFor="dc">Chegirma (%)</label><input id="dc" name="discount" type="number" min={0} max={100} defaultValue={0} className="input" /></div>
            <div />
            <div><label className="label" htmlFor="pn">Ota-ona F.I.Sh.</label><input id="pn" name="parentName" defaultValue={sp.parentName} className="input" /></div>
            <div><label className="label" htmlFor="pp">Ota-ona telefoni</label><input id="pp" name="parentPhone" type="tel" defaultValue={sp.parentPhone} className="input" placeholder="+998 90 123 45 67" /></div>
            <div>
              <label className="label" htmlFor="rl">Kimi</label>
              <select id="rl" name="relation" className="input"><option>Ona</option><option>Ota</option><option>Vasiy</option></select>
            </div>
            <div className="flex items-end"><SubmitButton>O&apos;quvchini qo&apos;shish</SubmitButton></div>
          </form>
          <p className="mt-3 text-xs text-slate-500">Ota-ona uchun hisob avtomatik ochiladi va vaqtinchalik parol ko&apos;rsatiladi.</p>
        </Card>
      )}

      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Ism yoki familiya…" className="input max-w-xs" aria-label="Qidirish" />
        <div className="w-36">
          <AutoSubmitSelect name="class" defaultValue={sp.class ?? ""} label="Sinf">
            <option value="">Barcha sinflar</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </AutoSubmitSelect>
        </div>
        {manager && (
          <div className="w-40">
            <AutoSubmitSelect name="status" defaultValue={sp.status ?? "ACTIVE"} label="Holat">
              <option value="ACTIVE">O&apos;qiyapti</option>
              <option value="LEFT">Ketgan</option>
              <option value="GRADUATED">Bitirgan</option>
              <option value="SUSPENDED">To&apos;xtatilgan</option>
            </AutoSubmitSelect>
          </div>
        )}
        <button className="btn-secondary">Qidirish</button>
      </form>

      <Card pad={false}>
        {students.length === 0 ? (
          <div className="p-4"><Empty title="O'quvchi topilmadi">Qidiruv so&apos;zini yoki filtrni o&apos;zgartiring.</Empty></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>#</th><th>F.I.Sh.</th><th>Sinf</th><th>Ota-ona</th>{showMoney && <th className="text-right">Balans</th>}</tr></thead>
              <tbody>
                {students.map((s, i) => {
                  const b = bal.get(s.id) ?? 0;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="text-slate-400 tabular-nums">{i + 1}</td>
                      <td><Link href={`/students/${s.id}`} className="font-medium hover:underline">{fullName(s)}</Link></td>
                      <td>{s.class?.name ?? "—"}</td>
                      <td className="text-xs text-slate-600">{s.parents.map((p) => `${p.parent.name} (${p.parent.phone})`).join(", ") || "—"}</td>
                      {showMoney && <td className={`text-right tabular-nums ${b < 0 ? "font-medium text-rose-700" : "text-slate-600"}`}>{money(b)}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
