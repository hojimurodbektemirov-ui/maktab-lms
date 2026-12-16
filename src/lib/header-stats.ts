import "server-only";
import { cache } from "react";
import { db } from "./db";
import { getUser } from "./auth";
import { balances } from "./finance";
import { dayStart, pct } from "./format";

export type Chip = { key: "students" | "attendance" | "debtors" | "admissions" | "unread"; value: string; label: string; href: string; warn?: boolean };

/** Har sahifa sarlavhasidagi jonli ko'rsatkichlar (bitta so'rov ichida bir marta hisoblanadi) */
export const headerStats = cache(async (): Promise<Chip[]> => {
  const user = await getUser();
  if (!user || !["DIRECTOR", "ADMIN", "ACCOUNTANT", "TEACHER"].includes(user.role)) return [];
  const today = dayStart();
  const [students, att, newAdm, unread] = await Promise.all([
    db.student.findMany({ where: { status: "ACTIVE" }, select: { id: true } }),
    db.attendance.groupBy({ by: ["status"], where: { date: today }, _count: true }),
    db.admission.count({ where: { stage: "NEW" } }),
    db.notification.count({ where: { userId: user.id, read: false } }),
  ]);
  const marked = att.reduce((a, x) => a + x._count, 0);
  const present = att.filter((x) => x.status === "PRESENT" || x.status === "LATE").reduce((a, x) => a + x._count, 0);
  const rate = marked ? pct(present, marked) : null;
  const chips: Chip[] = [
    { key: "students", value: String(students.length), label: "o'quvchi", href: "/students" },
    { key: "attendance", value: rate === null ? "—" : `${rate}%`, label: "bugungi davomat", href: "/attendance", warn: rate !== null && rate < 90 },
  ];
  if (user.role !== "TEACHER") {
    const bal = await balances(students.map((s) => s.id));
    const debtors = [...bal.values()].filter((b) => b < 0).length;
    chips.push({ key: "debtors", value: String(debtors), label: "qarzdor", href: "/finance?tab=debtors", warn: debtors > 0 });
    if (user.role !== "ACCOUNTANT") chips.push({ key: "admissions", value: String(newAdm), label: "yangi ariza", href: "/admissions" });
  }
  chips.push({ key: "unread", value: String(unread), label: "yangi xabar", href: "/notifications", warn: unread > 0 });
  return chips;
});
