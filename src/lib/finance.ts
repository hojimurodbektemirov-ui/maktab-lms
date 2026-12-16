import "server-only";
import { db } from "./db";
import { currentPeriod, money, periodLabel } from "./format";
import { notifyParents } from "./notify";

/** Balans: musbat — oldindan to'langan, manfiy — qarz. */
export async function balances(studentIds?: string[]): Promise<Map<string, number>> {
  const where = studentIds ? { studentId: { in: studentIds } } : {};
  const [paid, charged] = await Promise.all([
    db.payment.groupBy({ by: ["studentId"], where: { ...where, status: "PAID" }, _sum: { amount: true } }),
    db.charge.groupBy({ by: ["studentId"], where, _sum: { amount: true } }),
  ]);
  const map = new Map<string, number>();
  for (const id of studentIds ?? []) map.set(id, 0);
  for (const p of paid) map.set(p.studentId, (map.get(p.studentId) ?? 0) + (p._sum.amount ?? 0));
  for (const c of charged) map.set(c.studentId, (map.get(c.studentId) ?? 0) - (c._sum.amount ?? 0));
  return map;
}

export async function balanceOf(studentId: string): Promise<number> {
  return (await balances([studentId])).get(studentId) ?? 0;
}

export function feeAfterDiscount(fee: number, discount: number): number {
  return Math.round((fee * (100 - Math.min(100, Math.max(0, discount)))) / 100);
}

/** Oylik kontrakt summasini barcha faol o'quvchilarga hisoblaydi (takror hisoblamaydi). */
export async function generateMonthlyCharges(period = currentPeriod()): Promise<number> {
  const [y, m] = period.split("-").map(Number);
  const dueDate = new Date(Date.UTC(y, m - 1, 10));
  const students = await db.student.findMany({ where: { status: "ACTIVE", monthlyFee: { gt: 0 } } });
  let created = 0;
  for (const s of students) {
    const amount = feeAfterDiscount(s.monthlyFee, s.discount);
    if (amount <= 0) continue;
    const description = `Oylik to'lov: ${periodLabel(period)}`;
    const exists = await db.charge.findUnique({
      where: { studentId_period_description: { studentId: s.id, period, description } },
    });
    if (exists) continue;
    await db.charge.create({ data: { studentId: s.id, amount, period, description, dueDate } });
    created++;
  }
  return created;
}

/** To'lovni qayd qiladi va ota-onaga chek yuboradi. */
export async function recordPayment(input: {
  studentId: string;
  amount: number;
  method: string;
  cashierId?: string;
  externalId?: string;
  note?: string;
}) {
  const payment = await db.payment.create({
    data: {
      studentId: input.studentId,
      amount: input.amount,
      method: input.method,
      status: "PAID",
      paidAt: new Date(),
      cashierId: input.cashierId,
      externalId: input.externalId,
      note: input.note,
    },
    include: { student: true },
  });
  const bal = await balanceOf(input.studentId);
  await notifyParents(input.studentId, {
    kind: "PAYMENT",
    title: "To'lov qabul qilindi",
    body: `${payment.student.firstName} uchun ${money(input.amount)} qabul qilindi. Joriy balans: ${money(bal)}.`,
    link: "/parent",
  });
  return payment;
}

/** Qarzdor o'quvchilarning ota-onalariga eslatma. */
export async function sendDebtReminders(minDebt = 1): Promise<number> {
  const students = await db.student.findMany({ where: { status: "ACTIVE" }, select: { id: true, firstName: true } });
  const bal = await balances(students.map((s) => s.id));
  let n = 0;
  for (const s of students) {
    const b = bal.get(s.id) ?? 0;
    if (b <= -minDebt) {
      await notifyParents(s.id, {
        kind: "DEBT",
        title: "To'lov eslatmasi",
        body: `${s.firstName} bo'yicha qarzdorlik: ${money(-b)}. Click yoki Payme orqali shaxsiy sahifadan to'lashingiz mumkin.`,
        link: "/parent",
      });
      n++;
    }
  }
  return n;
}
