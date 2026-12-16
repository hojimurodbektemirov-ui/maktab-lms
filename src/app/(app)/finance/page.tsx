import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { FINANCE, PAYMENT_METHODS } from "@/lib/constants";
import { balances } from "@/lib/finance";
import { currentPeriod, fmtDateTime, fullName, money, pct, periodLabel } from "@/lib/format";
import { Bar, Card, Empty, Notice, PageHeader, Stat, Tabs } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { cancelPayment, remindAll, remindOne, runMonthlyCharges } from "./actions";
import { PaymentForm } from "./payment-form";

export const metadata = { title: "Moliya" };

type SP = Promise<{ tab?: string; paid?: string; charged?: string; reminded?: string; error?: string; q?: string }>;

export default async function FinancePage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser(FINANCE);
  const sp = await searchParams;
  const tab = sp.tab ?? "overview";
  const period = currentPeriod();
  const [y, m] = period.split("-").map(Number);
  const monthStart = new Date(Date.UTC(y, m - 1, 1) - 5 * 3600 * 1000);

  const students = await db.student.findMany({
    where: { status: "ACTIVE" },
    include: { class: true, parents: { include: { parent: true } } },
    orderBy: [{ lastName: "asc" }],
  });
  const bal = await balances(students.map((s) => s.id));
  const debtors = students.map((s) => ({ ...s, balance: bal.get(s.id) ?? 0 })).filter((s) => s.balance < 0).sort((a, b) => a.balance - b.balance);
  const totalDebt = debtors.reduce((a, s) => a - s.balance, 0);

  const [monthPaid, expected, monthCharges] = await Promise.all([
    db.payment.aggregate({ where: { status: "PAID", paidAt: { gte: monthStart } }, _sum: { amount: true }, _count: true }),
    db.charge.aggregate({ where: { period }, _sum: { amount: true } }),
    db.charge.count({ where: { period } }),
  ]);
  const revenue = monthPaid._sum.amount ?? 0;
  const plan = expected._sum.amount ?? 0;

  const tabs = [
    { key: "overview", label: "Umumiy", href: "/finance" },
    { key: "debtors", label: `Qarzdorlar (${debtors.length})`, href: "/finance?tab=debtors" },
    { key: "payments", label: "To'lovlar tarixi", href: "/finance?tab=payments" },
  ];

  return (
    <>
      <PageHeader title="Moliya" subtitle={`Joriy oy: ${periodLabel(period)}`} />
      {sp.paid && <Notice tone="success">{money(Number(sp.paid))} qabul qilindi va ota-onaga chek yuborildi.</Notice>}
      {sp.charged !== undefined && <Notice tone="success">{sp.charged} ta o&apos;quvchiga oylik to&apos;lov hisoblandi.</Notice>}
      {sp.reminded !== undefined && <Notice tone="success">{sp.reminded} ta o&apos;quvchining ota-onasiga eslatma yuborildi.</Notice>}
      {sp.error && <Notice tone="error">Summa yoki to&apos;lov usuli noto&apos;g&apos;ri.</Notice>}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Oy tushumi" value={money(revenue)} hint={`${monthPaid._count} ta to'lov`} />
        <Stat label="Oy rejasi" value={money(plan)} hint={`${pct(revenue, plan)}% bajarildi`} tone={pct(revenue, plan) >= 90 ? "good" : "warn"} />
        <Stat label="Umumiy qarz" value={money(totalDebt)} tone={totalDebt ? "bad" : "good"} />
        <Stat label="Qarzdorlar" value={debtors.length} hint={`${pct(debtors.length, students.length)}% o'quvchi`} tone={debtors.length ? "bad" : "good"} />
      </div>

      <Tabs tabs={tabs} active={tab} />

      {tab === "overview" && (
        <div className="space-y-6">
          <Card title="To'lov qabul qilish">
            <div id="tolov" />
            <PaymentForm />
          </Card>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Oylik hisoblash">
              <p className="text-sm text-slate-600">
                {periodLabel(period)} uchun {monthCharges} ta hisob mavjud. Tugma har bir faol o&apos;quvchiga kontrakt summasini (chegirma hisobga olingan holda) hisoblaydi. Takror bosish ikki marta hisoblamaydi.
              </p>
              <form action={runMonthlyCharges} className="mt-3">
                <SubmitButton className="btn-secondary">Oylik to&apos;lovni hisoblash</SubmitButton>
              </form>
              <p className="mt-3 text-xs text-slate-500">Avtomatlashtirish: har oy 1-sanada <code>/api/cron/monthly</code> chaqiriladi.</p>
            </Card>
            <Card title="Bajarilish">
              <div className="mb-1 flex justify-between text-sm"><span>Tushum / reja</span><span className="tabular-nums">{pct(revenue, plan)}%</span></div>
              <Bar value={revenue} max={plan} className="bg-emerald-500" />
              <p className="mt-4 text-sm text-slate-600">Qarzdorlarga eslatma Telegram va ilova orqali yuboriladi. Ota-ona Click yoki Payme orqali o&apos;z sahifasidan to&apos;laydi, to&apos;lov balansga avtomatik tushadi.</p>
              <form action={remindAll} className="mt-3">
                <SubmitButton className="btn-secondary" pendingText="Yuborilmoqda…">Barcha qarzdorlarga eslatma</SubmitButton>
              </form>
            </Card>
          </div>
        </div>
      )}

      {tab === "debtors" && (
        <Card title={`Qarzdorlar · jami ${money(totalDebt)}`} actions={<form action={remindAll}><SubmitButton className="btn-primary btn-sm" pendingText="Yuborilmoqda…">Hammasiga eslatma</SubmitButton></form>} pad={false}>
          {debtors.length === 0 ? (
            <div className="p-4"><Empty title="Qarzdorlar yo'q" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>O&apos;quvchi</th><th>Sinf</th><th>Ota-ona</th><th className="text-right">Qarz</th><th>Oy</th><th></th></tr></thead>
                <tbody>
                  {debtors.map((d) => {
                    const fee = Math.round((d.monthlyFee * (100 - d.discount)) / 100);
                    const months = fee ? Math.round((-d.balance / fee) * 10) / 10 : 0;
                    return (
                      <tr key={d.id}>
                        <td><Link href={`/students/${d.id}?tab=finance`} className="font-medium hover:underline">{fullName(d)}</Link></td>
                        <td>{d.class?.name}</td>
                        <td className="text-xs">
                          {d.parents.map((p) => (
                            <div key={p.id}>
                              {p.parent.name} <a href={`tel:${p.parent.phone}`} className="text-brand-700 tabular-nums">{p.parent.phone}</a>
                              {p.parent.telegramChatId && <span className="ml-1 badge bg-sky-100 text-sky-800">TG</span>}
                            </div>
                          ))}
                        </td>
                        <td className="text-right font-semibold tabular-nums text-rose-700">{money(-d.balance)}</td>
                        <td><span className={`badge ${months >= 2 ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>{months} oy</span></td>
                        <td className="whitespace-nowrap text-right">
                          <form action={remindOne} className="inline">
                            <input type="hidden" name="studentId" value={d.id} />
                            <button className="btn-secondary btn-sm">Eslatma</button>
                          </form>
                          <Link href={`/students/${d.id}?tab=finance`} className="btn-secondary btn-sm ml-1">To&apos;lov</Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "payments" && <PaymentsList canCancel={user.role === "DIRECTOR" || user.role === "ACCOUNTANT"} />}
    </>
  );
}

async function PaymentsList({ canCancel }: { canCancel: boolean }) {
  const payments = await db.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { student: { include: { class: true } }, cashier: true },
  });
  return (
    <Card title="Oxirgi 100 ta to'lov" pad={false}>
      <div className="overflow-x-auto">
        <table className="table">
          <thead><tr><th>Sana</th><th>O&apos;quvchi</th><th>Usul</th><th className="text-right">Summa</th><th>Kassir</th><th></th></tr></thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id} className={p.status === "CANCELLED" ? "opacity-50" : ""}>
                <td className="whitespace-nowrap text-xs tabular-nums">{fmtDateTime(p.paidAt ?? p.createdAt)}</td>
                <td><Link href={`/students/${p.studentId}?tab=finance`} className="hover:underline">{fullName(p.student)}</Link> <span className="text-slate-400">· {p.student.class?.name}</span></td>
                <td><span className="badge bg-slate-100 text-slate-700">{PAYMENT_METHODS[p.method as keyof typeof PAYMENT_METHODS] ?? p.method}</span></td>
                <td className="text-right font-medium tabular-nums">{money(p.amount)}</td>
                <td className="text-xs text-slate-500">{p.cashier?.name ?? (p.method === "CLICK" || p.method === "PAYME" ? "Onlayn" : "—")}</td>
                <td className="text-right">
                  {p.status === "CANCELLED" ? (
                    <span className="badge bg-rose-100 text-rose-800">Bekor</span>
                  ) : canCancel && (p.method !== "CLICK" && p.method !== "PAYME") ? (
                    <form action={cancelPayment}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="text-xs text-slate-400 hover:text-rose-600">Bekor qilish</button>
                    </form>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
