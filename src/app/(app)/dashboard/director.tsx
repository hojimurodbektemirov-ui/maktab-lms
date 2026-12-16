import Link from "next/link";
import { db } from "@/lib/db";
import { balances } from "@/lib/finance";
import { uncoveredSlots } from "@/lib/schedule";
import { ADMISSION_STAGES, PAYMENT_METHODS } from "@/lib/constants";
import { Bar, Card, Empty, GradePill, Stat } from "@/components/ui";
import { avg, currentPeriod, dayStart, fullName, money, pct, PERIOD_TIMES, periodLabel } from "@/lib/format";

export async function DirectorDashboard() {
  const today = dayStart();
  const period = currentPeriod();
  const [y, m] = period.split("-").map(Number);
  const monthStart = new Date(Date.UTC(y, m - 1, 1) - 5 * 3600 * 1000);

  const [students, classes, todayAtt, monthPayments, admissions, uncovered, absences, classGrades] = await Promise.all([
    db.student.findMany({ where: { status: "ACTIVE" }, select: { id: true, firstName: true, lastName: true, classId: true, class: { select: { name: true } } } }),
    db.classGroup.findMany({ orderBy: [{ grade: "asc" }, { name: "asc" }], include: { _count: { select: { students: true } } } }),
    db.attendance.findMany({ where: { date: today }, include: { student: { select: { id: true, firstName: true, lastName: true, classId: true, class: { select: { name: true } } } } } }),
    db.payment.findMany({ where: { status: "PAID", paidAt: { gte: monthStart } }, select: { amount: true, method: true } }),
    db.admission.groupBy({ by: ["stage"], _count: true }),
    uncoveredSlots(today),
    db.teacherAbsence.findMany({ where: { date: today }, include: { teacher: true } }),
    db.grade.groupBy({ by: ["courseId"], _avg: { value: true } }),
  ]);

  const bal = await balances(students.map((s) => s.id));
  const debtors = students
    .map((s) => ({ ...s, balance: bal.get(s.id) ?? 0 }))
    .filter((s) => s.balance < 0)
    .sort((a, b) => a.balance - b.balance);
  const totalDebt = debtors.reduce((a, s) => a - s.balance, 0);
  const revenue = monthPayments.reduce((a, p) => a + p.amount, 0);
  const expected = await db.charge.aggregate({ where: { period }, _sum: { amount: true } });

  const present = todayAtt.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const absentToday = todayAtt.filter((a) => a.status === "ABSENT");
  const markedClasses = new Set(todayAtt.map((a) => a.student.classId));
  const unmarked = classes.filter((c) => c._count.students > 0 && !markedClasses.has(c.id));

  const byMethod = new Map<string, number>();
  for (const p of monthPayments) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amount);

  const adm = new Map(admissions.map((a) => [a.stage, a._count]));
  const admMax = Math.max(1, ...admissions.map((a) => a._count));
  const openUncovered = uncovered.filter((s) => s.substitutions.length === 0);

  // Sinf bo'yicha o'rtacha baho
  const courses = await db.course.findMany({ select: { id: true, classId: true } });
  const courseClass = new Map(courses.map((c) => [c.id, c.classId]));
  const classAvg = new Map<string, number[]>();
  for (const g of classGrades) {
    const cid = courseClass.get(g.courseId);
    if (cid && g._avg.value) classAvg.set(cid, [...(classAvg.get(cid) ?? []), g._avg.value]);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="O'quvchilar" value={students.length} hint={`${classes.length} ta sinf`} href="/students" />
        <Stat
          label="Bugungi davomat"
          value={todayAtt.length ? `${pct(present, todayAtt.length)}%` : "—"}
          hint={`${absentToday.length} kishi kelmadi · ${unmarked.length} sinf belgilanmagan`}
          tone={todayAtt.length && pct(present, todayAtt.length) < 90 ? "warn" : "good"}
          href="/attendance"
        />
        <Stat label={`Tushum: ${periodLabel(period)}`} value={money(revenue)} hint={`Reja: ${money(expected._sum.amount ?? 0)} · ${pct(revenue, expected._sum.amount ?? 0)}%`} href="/finance" />
        <Stat label="Qarzdorlik" value={money(totalDebt)} hint={`${debtors.length} ta qarzdor o'quvchi`} tone={debtors.length ? "bad" : "good"} href="/finance?tab=debtors" />
      </div>

      {(absences.length > 0 || openUncovered.length > 0) && (
        <Card
          title={`O'qituvchi kelmagan darslar · ${openUncovered.length} ta o'rinbosarsiz`}
          actions={<Link href="/schedule?view=today" className="btn-secondary btn-sm">O'rinbosar tayinlash</Link>}
          pad={false}
        >
          <table className="table">
            <thead>
              <tr><th>Soat</th><th>Sinf</th><th>Fan</th><th>O&apos;qituvchi</th><th>O&apos;rinbosar</th></tr>
            </thead>
            <tbody>
              {uncovered.map((s) => (
                <tr key={s.id}>
                  <td className="whitespace-nowrap tabular-nums">{s.period}-soat <span className="text-slate-400">{PERIOD_TIMES[s.period]}</span></td>
                  <td>{s.course.class.name}</td>
                  <td>{s.course.subject.name}</td>
                  <td>{s.course.teacher.name}</td>
                  <td>
                    {s.substitutions[0] ? (
                      <span className="badge bg-emerald-100 text-emerald-800">{s.substitutions[0].substitute.name}</span>
                    ) : (
                      <Link href={`/schedule?view=today&slot=${s.id}`} className="badge bg-rose-100 text-rose-800 hover:bg-rose-200">Tayinlanmagan</Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Bugun kelmaganlar" actions={<Link href="/attendance" className="text-xs font-medium text-brand-700">Davomat →</Link>} pad={false} className="lg:col-span-1">
          {absentToday.length === 0 ? (
            <div className="p-4"><Empty title="Hamma joyida">Kelmagan o&apos;quvchi yo&apos;q yoki yo&apos;qlama hali qilinmagan.</Empty></div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {absentToday.slice(0, 8).map((a) => (
                <li key={a.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <Link href={`/students/${a.student.id}`} className="hover:underline">{fullName(a.student)}</Link>
                  <span className="text-slate-500">{a.student.class?.name}</span>
                </li>
              ))}
            </ul>
          )}
          {unmarked.length > 0 && (
            <p className="border-t border-slate-100 px-4 py-2.5 text-xs text-amber-700">
              Yo&apos;qlama qilinmagan: {unmarked.map((c) => c.name).join(", ")}
            </p>
          )}
        </Card>

        <Card title="Eng katta qarzdorlar" actions={<Link href="/finance?tab=debtors" className="text-xs font-medium text-brand-700">Hammasi →</Link>} pad={false}>
          {debtors.length === 0 ? (
            <div className="p-4"><Empty title="Qarzdorlar yo'q" /></div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {debtors.slice(0, 8).map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                  <Link href={`/students/${d.id}`} className="truncate hover:underline">
                    {fullName(d)} <span className="text-slate-400">· {d.class?.name}</span>
                  </Link>
                  <span className="whitespace-nowrap font-medium tabular-nums text-rose-700">{money(-d.balance)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Qabul voronkasi" actions={<Link href="/admissions" className="text-xs font-medium text-brand-700">Doska →</Link>}>
          <ul className="space-y-2.5">
            {ADMISSION_STAGES.map((s) => (
              <li key={s.key}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-600">{s.label}</span>
                  <span className="font-medium tabular-nums">{adm.get(s.key) ?? 0}</span>
                </div>
                <Bar value={adm.get(s.key) ?? 0} max={admMax} className={s.key === "REJECTED" ? "bg-rose-400" : "bg-brand-500"} />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={`To'lov usullari · ${periodLabel(period)}`}>
          {revenue === 0 ? (
            <Empty title="Bu oy to'lov yo'q" />
          ) : (
            <ul className="space-y-3">
              {[...byMethod.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                <li key={k}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{PAYMENT_METHODS[k as keyof typeof PAYMENT_METHODS] ?? k}</span>
                    <span className="tabular-nums text-slate-600">{money(v)} · {pct(v, revenue)}%</span>
                  </div>
                  <Bar value={v} max={revenue} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Sinflar: o'rtacha baho" pad={false}>
          <table className="table">
            <thead><tr><th>Sinf</th><th>O&apos;quvchi</th><th>O&apos;rtacha</th></tr></thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/classes/${c.id}`} className="font-medium hover:underline">{c.name}</Link></td>
                  <td className="tabular-nums">{c._count.students}</td>
                  <td><GradePill value={avg(classAvg.get(c.id) ?? [])} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
