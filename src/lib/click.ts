import "server-only";
import { createHash } from "crypto";
import { db } from "./db";
import { recordPayment } from "./finance";

// Click SHOP API: Prepare (action=0) va Complete (action=1).
// Hujjat: https://docs.click.uz/click-api-request/

type ClickParams = Record<string, string>;

export async function readClickParams(req: Request): Promise<ClickParams> {
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    const j = (await req.json()) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(j).map(([k, v]) => [k, String(v ?? "")]));
  }
  const form = await req.formData();
  return Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
}

function md5(s: string) {
  return createHash("md5").update(s).digest("hex");
}

function validSign(p: ClickParams, withPrepareId: boolean): boolean {
  const secret = process.env.CLICK_SECRET_KEY;
  if (!secret) return false;
  const raw =
    p.click_trans_id +
    p.service_id +
    secret +
    p.merchant_trans_id +
    (withPrepareId ? p.merchant_prepare_id : "") +
    p.amount +
    p.action +
    p.sign_time;
  return md5(raw) === p.sign_string;
}

const reply = (p: ClickParams, error: number, error_note: string, extra: Record<string, unknown> = {}) => ({
  click_trans_id: p.click_trans_id,
  merchant_trans_id: p.merchant_trans_id,
  error,
  error_note,
  ...extra,
});

export async function clickPrepare(p: ClickParams) {
  if (!validSign(p, false)) return reply(p, -1, "SIGN CHECK FAILED!");
  if (p.action !== "0") return reply(p, -3, "Action not found");
  const student = await db.student.findUnique({ where: { id: p.merchant_trans_id } });
  if (!student) return reply(p, -5, "User does not exist");
  const amount = Number(p.amount);
  if (!(amount >= 1000)) return reply(p, -2, "Incorrect parameter amount");
  const existing = await db.clickTransaction.findUnique({ where: { clickTransId: p.click_trans_id } });
  if (existing?.status === "COMPLETED") return reply(p, -4, "Already paid");
  const t =
    existing ??
    (await db.clickTransaction.create({
      data: { clickTransId: p.click_trans_id, studentId: student.id, amount, status: "PREPARED" },
    }));
  return reply(p, 0, "Success", { merchant_prepare_id: t.id });
}

export async function clickComplete(p: ClickParams) {
  if (!validSign(p, true)) return reply(p, -1, "SIGN CHECK FAILED!");
  if (p.action !== "1") return reply(p, -3, "Action not found");
  const t = await db.clickTransaction.findUnique({ where: { id: p.merchant_prepare_id } });
  if (!t || t.clickTransId !== p.click_trans_id) return reply(p, -6, "Transaction does not exist");
  if (t.status === "COMPLETED") return reply(p, -4, "Already paid", { merchant_confirm_id: t.id });
  if (t.status === "CANCELLED") return reply(p, -9, "Transaction cancelled");
  if (Math.abs(Number(p.amount) - t.amount) > 0.01) return reply(p, -2, "Incorrect parameter amount");
  // Click tomonida xato bo'lsa (error < 0) — bekor qilamiz
  if (Number(p.error) < 0) {
    await db.clickTransaction.update({ where: { id: t.id }, data: { status: "CANCELLED" } });
    return reply(p, -9, "Transaction cancelled");
  }
  const payment = await recordPayment({
    studentId: t.studentId,
    amount: Math.round(t.amount),
    method: "CLICK",
    externalId: `click:${t.clickTransId}`,
  });
  await db.clickTransaction.update({ where: { id: t.id }, data: { status: "COMPLETED", paymentId: payment.id } });
  return reply(p, 0, "Success", { merchant_confirm_id: t.id });
}
