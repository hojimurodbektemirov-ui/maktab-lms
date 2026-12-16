import Link from "next/link";
import { db } from "@/lib/db";
import { ATTENDANCE_STATUS, GRADE_KINDS, PAYMENT_METHODS } from "@/lib/constants";
import { balanceOf, feeAfterDiscount } from "@/lib/finance";
import { addDays, avg, dayStart, DAYS, fmtDate, fmtDateTime, money, pct, PERIOD_TIMES, weekday } from "@/lib/format";
import { clickCheckoutUrl, paymeCheckoutUrl } from "@/lib/payments-links";
import { Badge, Card, Empty, GradePill, Stat } from "@/components/ui";

/** Ota-ona va o'quvchi uchun umumiy ko'rinish: baholar, vazifalar, davomat, jadval, to'lov. */
export async function ChildOverview({ studentId, viewer }: { studentId: string; viewer: "PARENT" | "STUDENT" }) {
  const today = dayStart();
  const s = await db.student.findUniqueOrThrow({ where: { id: studentId }, include: { class: { include: { homeroom: true } } } });
  const [grades, att, todayAtt, assignments, slots, balance, payments] = await Promise.all([
    db.grade.findMany({ where: { studentId }, include: { course: { include: { subject: true } } }, orderBy: { date: "desc" } }),
    db.attendance.findMany({ where: { studentId, date: { gte: addDays(today, -30) } } }),
    db.attendance.findUnique({ where: { studentId_date: { studentId, date: today } } }),
    db.assignment.findMany({
      where: { course: { classId: s.classId ?? "-" }, dueAt: { gte: addDays(today, -7) } },
      include: { course: { include: { subject: true } }, submissions: { where: { studentId } } },
      orderBy: { dueAt: "asc" },
    }),
    db.scheduleSlot.findMany({ where: { dayOfWeek: weekday(today), course: { classId: s.classId ?? "-" } }, include: { course: { include: { subject: true, teacher: true } } }, orderBy: { period: "asc" } }),
    viewer === "PARENT" ? balanceOf(studentId) : Promise.resolve(0),
    viewer === "PARENT" ? db.payment.findMany({ where: { studentId, status: "PAID" }, orderBy: { createdAt: "desc" }, take: 6 }) : Promise.resolve([]),
  ]);

  const attOk = att.filter((a) => a.status !== "ABSENT").length;
  const bySubject = new Map<string, { name: string; color: string; values: number[] }>();
  for (const g of grades) {
    const e = bySubject.get(g.course.subjectId) ?? { name: g.course.subject.name, color: g.course.subject.color, values: [] };
    e.values.push(g.value);
    bySubject.set(g.course.subjectId, e);
  }
  const now = new Date();
  const todo = assignments.filter((a) => a.submissions.length === 0 && a.dueAt >= now);
  const missed = assignments.filter((a) => a.submissions.length === 0 && a.dueAt < now);
  const todaySt = todayAtt ? ATTENDANCE_STATUS[todayAtt.status as keyof typeof ATTENDANCE_STATUS] : null;
  const debt = balance < 0 ? -balance : 0;
  const payAmount = debt || feeAfterDiscount(s.monthlyFee, s.discount);
  const payme = viewer === "PARENT" ? paymeCheckoutUrl(studentId, payAmount) : null;
  const click = viewer === "PARENT" ? clickCheckoutUrl(studentId, payAmount) : null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Bugun" value={todaySt ? todaySt.label : "Belgilanmagan"} tone={todayAtt?.status === "ABSENT" ? "bad" : todayAtt ? "good" : "default"} hint={`${DAYS[weekday(today)] ?? "Dam olish"}`} />
        <Stat label="O'rtacha baho" value={avg(grades.map((g) => g.value)) ?? "—"} hint={`${grades.length} ta baho`} />
        <Stat label="Davomat (30 kun)" value={att.length ? `${pct(attOk, att.length)}%` : "—"} hint={`${att.length - attOk} kun kelmagan`} tone={att.length && pct(attOk, att.length) < 90 ? "warn" : "good"} />
        {viewer === "PARENT" ? (
          <Stat label="Balans" value={money(balance)} tone={balance < 0 ? "bad" : "good"} hint={balance < 0 ? "To'lov kerak" : "Qarz yo'q"} />
        ) : (
          <Stat label="Vazifalar" value={todo.length} hint={missed.length ? `${missed.length} ta o'tkazib yuborilgan` : "Hammasi o'z vaqtida"} tone={missed.length ? "warn" : "good"} />
        )}
      </div>

      {viewer === "PARENT" && (
        <Card title="To'lov">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-600">{debt ? "Qarzdorlik" : "Oylik to'lov"}</p>
              <p className={`text-2xl font-semibold tabular-nums ${debt ? "text-rose-700" : "text-ink"}`}>{money(payAmount)}</p>
              {s.discount > 0 && <p className="text-xs text-slate-500">{s.discount}% chegirma qo&apos;llangan</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {payme && <a href={payme} className="btn bg-[#00cccc] px-5 text-white hover:opacity-90" target="_blank" rel="noreferrer">Payme orqali to&apos;lash</a>}
              {click && <a href={click} className="btn bg-[#0077ff] px-5 text-white hover:opacity-90" target="_blank" rel="noreferrer">Click orqali to&apos;lash</a>}
              {!payme && !click && <p className="max-w-xs text-sm text-slate-500">Onlayn to&apos;lov hali ulanmagan. Maktab kassasida naqd yoki karta bilan to&apos;lashingiz mumkin.</p>}
            </div>
          </div>
          {payments.length > 0 && (
            <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-sm">
              {payments.map((p) => (
                <li key={p.id} className="flex justify-between py-2">
                  <span className="text-slate-600">{fmtDateTime(p.paidAt ?? p.createdAt)} · {PAYMENT_METHODS[p.method as keyof typeof PAYMENT_METHODS] ?? p.method}</span>
                  <span className="font-medium tabular-nums text-emerald-700">+{money(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Uy vazifalari" pad={false}>
          {assignments.length === 0 ? <div className="p-4"><Empty title="Vazifa yo'q" /></div> : (
            <ul className="divide-y divide-slate-100">
              {assignments.map((a) => {
                const sub = a.submissions[0];
                const status = sub ? (sub.score != null ? <GradePill value={Math.round((sub.score / a.maxScore) * 50) / 10} /> : <Badge className="bg-sky-100 text-sky-800">Topshirilgan</Badge>)
                  : a.dueAt < now ? <Badge className="bg-rose-100 text-rose-800">Topshirilmagan</Badge> : <Badge className="bg-amber-100 text-amber-800">Bajarish kerak</Badge>;
                const title = <><span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: a.course.subject.color }} />{a.course.subject.name}: {a.title}</>;
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      {viewer === "STUDENT" ? <Link href={`/assignments/${a.id}`} className="font-medium hover:underline">{title}</Link> : <p className="font-medium">{title}</p>}
                      <p className="text-xs text-slate-500">Muddat: {fmtDateTime(a.dueAt)}</p>
                    </div>
                    {status}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title={`Bugungi darslar · ${s.class?.name ?? ""}`} pad={false}>
          {slots.length === 0 ? <div className="p-4"><Empty title="Bugun dars yo'q" /></div> : (
            <ul className="divide-y divide-slate-100">
              {slots.map((sl) => (
                <li key={sl.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="w-24 shrink-0 text-xs text-slate-500"><b className="text-slate-700">{sl.period}</b> · {PERIOD_TIMES[sl.period]}</span>
                  <span className="flex-1 font-medium">{sl.course.subject.name}</span>
                  <span className="text-xs text-slate-500">{sl.course.teacher.name}</span>
                </li>
              ))}
            </ul>
          )}
          {s.class?.homeroom && <p className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">Sinf rahbari: {s.class.homeroom.name}</p>}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Fanlar bo'yicha o'zlashtirish" pad={false}>
          {bySubject.size === 0 ? <div className="p-4"><Empty title="Baho yo'q" /></div> : (
            <ul className="divide-y divide-slate-100">
              {[...bySubject.values()].sort((a, b) => (avg(a.values) ?? 0) - (avg(b.values) ?? 0)).map((e) => (
                <li key={e.name} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span><span className="mr-2 inline-block size-2 rounded-full" style={{ background: e.color }} />{e.name}</span>
                  <span className="flex items-center gap-3"><span className="text-xs text-slate-400">{e.values.length} baho</span><GradePill value={avg(e.values)} /></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Oxirgi baholar" pad={false}>
          {grades.length === 0 ? <div className="p-4"><Empty title="Baho yo'q" /></div> : (
            <ul className="divide-y divide-slate-100">
              {grades.slice(0, 10).map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                  <div>
                    <p className="font-medium">{g.course.subject.name}</p>
                    <p className="text-xs text-slate-500">{fmtDate(g.date)} · {GRADE_KINDS[g.kind as keyof typeof GRADE_KINDS] ?? g.kind}{g.comment ? ` · ${g.comment}` : ""}</p>
                  </div>
                  <GradePill value={g.value} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
