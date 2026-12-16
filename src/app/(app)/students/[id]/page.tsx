import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ATTENDANCE_STATUS, FINANCE, GRADE_KINDS, MANAGERS, PAYMENT_METHODS } from "@/lib/constants";
import { balanceOf, feeAfterDiscount } from "@/lib/finance";
import { avg, dayStart, addDays, fmtDate, fmtDateFull, fmtDateTime, fullName, money, pct } from "@/lib/format";
import { Badge, Card, Empty, GradePill, Notice, PageHeader, Stat, Tabs } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { addParent, resetParentPassword, updateStudent } from "../actions";
import { addCharge } from "../../finance/actions";
import { PaymentForm } from "../../finance/payment-form";

type SP = Promise<{ tab?: string; created?: string; saved?: string; paid?: string }>;

export default async function StudentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER"]);
  const { id } = await params;
  const sp = await searchParams;
  const s = await db.student.findUnique({ where: { id }, include: { class: { include: { homeroom: true } }, parents: { include: { parent: true } }, user: true } });
  if (!s) notFound();
  const manager = MANAGERS.includes(user.role);
  const finance = FINANCE.includes(user.role);
  const tab = sp.tab ?? "overview";

  const flashRaw = (await cookies()).get("flash_pw")?.value;
  const flash = flashRaw ? (JSON.parse(flashRaw) as { phone: string; password: string }) : null;

  const since = addDays(dayStart(), -60);
  const [grades, att, balance, classes] = await Promise.all([
    db.grade.findMany({ where: { studentId: id }, include: { course: { include: { subject: true } } }, orderBy: { date: "desc" } }),
    db.attendance.findMany({ where: { studentId: id, date: { gte: since } }, orderBy: { date: "desc" } }),
    finance ? balanceOf(id) : Promise.resolve(0),
    db.classGroup.findMany({ orderBy: [{ grade: "asc" }, { name: "asc" }] }),
  ]);

  const bySubject = new Map<string, { name: string; color: string; values: number[]; last: { value: number; date: Date; kind: string }[] }>();
  for (const g of grades) {
    const e = bySubject.get(g.course.subjectId) ?? { name: g.course.subject.name, color: g.course.subject.color, values: [], last: [] };
    e.values.push(g.value);
    if (e.last.length < 10) e.last.push({ value: g.value, date: g.date, kind: g.kind });
    bySubject.set(g.course.subjectId, e);
  }
  const attOk = att.filter((a) => a.status !== "ABSENT").length;

  const tabs = [
    { key: "overview", label: "Umumiy", href: `/students/${id}` },
    { key: "grades", label: "Baholar", href: `/students/${id}?tab=grades` },
    { key: "attendance", label: "Davomat", href: `/students/${id}?tab=attendance` },
    ...(finance ? [{ key: "finance", label: "To'lovlar", href: `/students/${id}?tab=finance` }] : []),
  ];

  return (
    <>
      <PageHeader
        title={fullName(s)}
        subtitle={<>{s.class?.name ?? "Sinfsiz"} {s.status !== "ACTIVE" && <Badge className="ml-2 bg-slate-200">{s.status}</Badge>}</>}
        actions={<Link href="/students" className="btn-secondary">← Ro&apos;yxat</Link>}
      />
      {sp.created && <Notice tone="success">O&apos;quvchi qo&apos;shildi.</Notice>}
      {sp.saved && <Notice tone="success">Saqlandi.</Notice>}
      {sp.paid && <Notice tone="success">{money(Number(sp.paid))} qabul qilindi.</Notice>}
      {flash && manager && (
        <Notice tone="warn">
          Ota-ona hisobi: <b className="tabular-nums">{flash.phone}</b>, vaqtinchalik parol: <b className="tabular-nums">{flash.password}</b>. Uni ota-onaga bering, bu xabar 2 daqiqadan so&apos;ng yo&apos;qoladi.
        </Notice>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="O'rtacha baho" value={avg(grades.map((g) => g.value)) ?? "—"} hint={`${grades.length} ta baho`} />
        <Stat label="Davomat (60 kun)" value={att.length ? `${pct(attOk, att.length)}%` : "—"} hint={`${att.length - attOk} kun kelmagan`} tone={att.length && pct(attOk, att.length) < 90 ? "warn" : "good"} />
        {finance && <Stat label="Balans" value={money(balance)} tone={balance < 0 ? "bad" : "good"} hint={balance < 0 ? "Qarzdor" : "Qarz yo'q"} />}
        {finance && <Stat label="Oylik to'lov" value={money(feeAfterDiscount(s.monthlyFee, s.discount))} hint={s.discount ? `${s.discount}% chegirma` : undefined} />}
      </div>

      <Tabs tabs={tabs} active={tab} />

      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Ma'lumotlar">
            {manager ? (
              <form action={updateStudent} className="grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={s.id} />
                <div><label className="label" htmlFor="ln">Familiya</label><input id="ln" name="lastName" defaultValue={s.lastName} className="input" required /></div>
                <div><label className="label" htmlFor="fn">Ism</label><input id="fn" name="firstName" defaultValue={s.firstName} className="input" required /></div>
                <div>
                  <label className="label" htmlFor="cl">Sinf</label>
                  <select id="cl" name="classId" defaultValue={s.classId ?? ""} className="input">
                    <option value="">—</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="st">Holat</label>
                  <select id="st" name="status" defaultValue={s.status} className="input">
                    <option value="ACTIVE">O&apos;qiyapti</option><option value="SUSPENDED">To&apos;xtatilgan</option><option value="LEFT">Ketgan</option><option value="GRADUATED">Bitirgan</option>
                  </select>
                </div>
                <div><label className="label" htmlFor="mf">Oylik to&apos;lov</label><input id="mf" name="monthlyFee" type="number" step={1000} defaultValue={s.monthlyFee} className="input" /></div>
                <div><label className="label" htmlFor="dc">Chegirma, %</label><input id="dc" name="discount" type="number" min={0} max={100} defaultValue={s.discount} className="input" /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="nt">Izoh</label><textarea id="nt" name="notes" defaultValue={s.notes ?? ""} rows={2} className="input" /></div>
                <div><SubmitButton>Saqlash</SubmitButton></div>
              </form>
            ) : (
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <dt className="text-slate-500">Sinf</dt><dd>{s.class?.name ?? "—"}</dd>
                <dt className="text-slate-500">Sinf rahbari</dt><dd>{s.class?.homeroom?.name ?? "—"}</dd>
                <dt className="text-slate-500">Tug&apos;ilgan sana</dt><dd>{s.birthDate ? fmtDateFull(s.birthDate) : "—"}</dd>
              </dl>
            )}
          </Card>
          <Card title="Ota-onalar">
            {s.parents.length === 0 ? <Empty title="Ota-ona biriktirilmagan" /> : (
              <ul className="divide-y divide-slate-100">
                {s.parents.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div>
                      <p className="font-medium">{p.parent.name} <span className="font-normal text-slate-500">· {p.relation}</span></p>
                      <a href={`tel:${p.parent.phone}`} className="text-xs text-brand-700 tabular-nums">{p.parent.phone}</a>
                      {p.parent.telegramChatId ? <Badge className="ml-2 bg-sky-100 text-sky-800">Telegram ulangan</Badge> : <Badge className="ml-2 bg-slate-100 text-slate-500">Telegram yo&apos;q</Badge>}
                    </div>
                    {manager && (
                      <form action={resetParentPassword}>
                        <input type="hidden" name="parentId" value={p.parentId} />
                        <input type="hidden" name="studentId" value={s.id} />
                        <button className="btn-secondary btn-sm">Yangi parol</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {manager && (
              <form action={addParent} className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-4">
                <input type="hidden" name="studentId" value={s.id} />
                <input name="name" placeholder="F.I.Sh." aria-label="Ota-ona ismi" required className="input sm:col-span-2" />
                <input name="phone" type="tel" placeholder="+998…" aria-label="Telefon" required className="input" />
                <select name="relation" aria-label="Kimi" className="input"><option>Ona</option><option>Ota</option><option>Vasiy</option></select>
                <div className="sm:col-span-4"><SubmitButton className="btn-secondary btn-sm">Ota-ona qo&apos;shish</SubmitButton></div>
              </form>
            )}
          </Card>
        </div>
      )}

      {tab === "grades" && (
        <Card pad={false}>
          {bySubject.size === 0 ? <div className="p-4"><Empty title="Baholar yo'q" /></div> : (
            <table className="table">
              <thead><tr><th>Fan</th><th>O&apos;rtacha</th><th>Oxirgi baholar</th></tr></thead>
              <tbody>
                {[...bySubject.values()].sort((a, b) => a.name.localeCompare(b.name)).map((e) => (
                  <tr key={e.name}>
                    <td className="font-medium"><span className="mr-2 inline-block size-2 rounded-full" style={{ background: e.color }} />{e.name}</td>
                    <td><GradePill value={avg(e.values)} /></td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {e.last.map((g, i) => (
                          <span key={i} title={`${fmtDate(g.date)} · ${GRADE_KINDS[g.kind as keyof typeof GRADE_KINDS] ?? g.kind}`}><GradePill value={g.value} /></span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {tab === "attendance" && (
        <Card title="Oxirgi 60 kun" pad={false}>
          {att.length === 0 ? <div className="p-4"><Empty title="Yozuv yo'q" /></div> : (
            <ul className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-4 lg:grid-cols-6">
              {att.map((a) => {
                const st = ATTENDANCE_STATUS[a.status as keyof typeof ATTENDANCE_STATUS];
                return (
                  <li key={a.id} className="bg-white px-3 py-2 text-sm">
                    <p className="text-xs text-slate-500">{fmtDate(a.date)}</p>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                    {a.note && <p className="mt-0.5 text-xs text-slate-500">{a.note}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      {tab === "finance" && finance && <FinanceTab studentId={id} />}
    </>
  );
}

async function FinanceTab({ studentId }: { studentId: string }) {
  const [charges, payments] = await Promise.all([
    db.charge.findMany({ where: { studentId }, orderBy: { dueDate: "desc" } }),
    db.payment.findMany({ where: { studentId }, orderBy: { createdAt: "desc" }, include: { cashier: true } }),
  ]);
  return (
    <div className="space-y-6">
      <Card title="To'lov qabul qilish">
        <PaymentForm studentId={studentId} back={`/students/${studentId}?tab=finance`} />
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Hisoblangan to'lovlar" pad={false}>
          <table className="table">
            <thead><tr><th>Izoh</th><th>Muddat</th><th className="text-right">Summa</th></tr></thead>
            <tbody>
              {charges.map((c) => (
                <tr key={c.id}><td>{c.description}</td><td className="text-xs">{fmtDate(c.dueDate)}</td><td className="text-right tabular-nums">{money(c.amount)}</td></tr>
              ))}
            </tbody>
          </table>
          <form action={addCharge} className="flex flex-wrap gap-2 border-t border-slate-100 p-3">
            <input type="hidden" name="studentId" value={studentId} />
            <input name="description" placeholder="Qo'shimcha xizmat (forma, ekskursiya…)" aria-label="Izoh" required className="input flex-1" />
            <input name="amount" type="number" step={1000} min={1000} placeholder="Summa" aria-label="Summa" required className="input w-32" />
            <SubmitButton className="btn-secondary">Qo&apos;shish</SubmitButton>
          </form>
        </Card>
        <Card title="To'lovlar" pad={false}>
          {payments.length === 0 ? <div className="p-4"><Empty title="To'lov yo'q" /></div> : (
            <table className="table">
              <thead><tr><th>Sana</th><th>Usul</th><th className="text-right">Summa</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className={p.status === "CANCELLED" ? "line-through opacity-50" : ""}>
                    <td className="text-xs tabular-nums">{fmtDateTime(p.paidAt ?? p.createdAt)}</td>
                    <td>{PAYMENT_METHODS[p.method as keyof typeof PAYMENT_METHODS] ?? p.method}</td>
                    <td className="text-right font-medium tabular-nums text-emerald-700">{money(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
