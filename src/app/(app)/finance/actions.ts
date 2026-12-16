"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { FINANCE, PAYMENT_METHODS } from "@/lib/constants";
import { balanceOf, generateMonthlyCharges, recordPayment, sendDebtReminders } from "@/lib/finance";
import { currentPeriod, money } from "@/lib/format";
import { notifyParents } from "@/lib/notify";

export async function addPayment(form: FormData) {
  const user = await requireUser(FINANCE);
  const studentId = String(form.get("studentId"));
  const amount = Math.round(Number(String(form.get("amount")).replace(/\s/g, "")));
  const method = String(form.get("method"));
  const note = String(form.get("note") ?? "").trim() || undefined;
  const back = String(form.get("back") ?? "/finance");
  if (!(amount > 0) || !(method in PAYMENT_METHODS)) redirect(`${back}${back.includes("?") ? "&" : "?"}error=amount`);
  await recordPayment({ studentId, amount, method, cashierId: user.id, note });
  revalidatePath("/finance");
  redirect(`${back}${back.includes("?") ? "&" : "?"}paid=${amount}`);
}

export async function cancelPayment(form: FormData) {
  await requireUser(["DIRECTOR", "ACCOUNTANT"]);
  await db.payment.update({ where: { id: String(form.get("id")) }, data: { status: "CANCELLED" } });
  revalidatePath("/finance");
  redirect("/finance?tab=payments");
}

export async function runMonthlyCharges() {
  await requireUser(FINANCE);
  const n = await generateMonthlyCharges(currentPeriod());
  revalidatePath("/finance");
  redirect(`/finance?charged=${n}`);
}

export async function remindAll() {
  await requireUser(FINANCE);
  const n = await sendDebtReminders();
  redirect(`/finance?tab=debtors&reminded=${n}`);
}

export async function remindOne(form: FormData) {
  await requireUser(FINANCE);
  const studentId = String(form.get("studentId"));
  const s = await db.student.findUniqueOrThrow({ where: { id: studentId } });
  const b = await balanceOf(studentId);
  if (b < 0) {
    await notifyParents(studentId, {
      kind: "DEBT",
      title: "To'lov eslatmasi",
      body: `${s.firstName} bo'yicha qarzdorlik: ${money(-b)}. Click yoki Payme orqali shaxsiy sahifadan to'lashingiz mumkin.`,
      link: "/parent",
    });
  }
  redirect(`/finance?tab=debtors&reminded=1`);
}

export async function addCharge(form: FormData) {
  await requireUser(FINANCE);
  const studentId = String(form.get("studentId"));
  const amount = Math.round(Number(form.get("amount")));
  const description = String(form.get("description") ?? "").trim();
  if (!(amount > 0) || !description) redirect(`/students/${studentId}?error=charge`);
  await db.charge.create({
    data: { studentId, amount, description, period: `${currentPeriod()}-x${Date.now()}`, dueDate: new Date() },
  });
  revalidatePath(`/students/${studentId}`);
  redirect(`/students/${studentId}?tab=finance`);
}
