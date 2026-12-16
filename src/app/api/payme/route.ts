// Payme Merchant API (JSON-RPC 2.0). Kabinetda endpoint: https://<domen>/api/payme
// Hujjat: https://developer.help.paycom.uz/
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recordPayment } from "@/lib/finance";

const TIMEOUT_MS = 12 * 60 * 60 * 1000; // 12 soat
const MIN_AMOUNT = 1000 * 100; // 1000 so'm, tiyinda

type RpcError = { code: number; message: { uz: string; ru: string; en: string }; data?: string };

const MESSAGES: Record<number, { ru: string; en: string }> = {
  [-32700]: { ru: "Ошибка разбора JSON", en: "Parse error" },
  [-32504]: { ru: "Недостаточно привилегий", en: "Insufficient privileges" },
  [-32601]: { ru: "Метод не найден", en: "Method not found" },
  [-31001]: { ru: "Неверная сумма", en: "Invalid amount" },
  [-31003]: { ru: "Транзакция не найдена", en: "Transaction not found" },
  [-31008]: { ru: "Невозможно выполнить операцию", en: "Unable to perform operation" },
  [-31050]: { ru: "Ученик не найден или счёт занят", en: "Student not found or account busy" },
};

function err(id: unknown, code: number, uz: string, data?: string) {
  const t = MESSAGES[code] ?? { ru: uz, en: uz };
  const e: RpcError = { code, message: { uz, ru: t.ru, en: t.en }, data };
  return NextResponse.json({ jsonrpc: "2.0", id, error: e });
}
function ok(id: unknown, result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id, result });
}

function authorized(req: NextRequest): boolean {
  const key = process.env.PAYME_KEY;
  if (!key) return false;
  const h = req.headers.get("authorization") ?? "";
  if (!h.startsWith("Basic ")) return false;
  const decoded = Buffer.from(h.slice(6), "base64").toString();
  return decoded === `Paycom:${key}`;
}

async function checkAccount(params: { amount?: number; account?: { student_id?: string } }) {
  const studentId = params.account?.student_id;
  if (!studentId) return { error: [-31050, "O'quvchi ID ko'rsatilmagan", "student_id"] as const };
  const student = await db.student.findUnique({ where: { id: studentId } });
  if (!student || student.status !== "ACTIVE")
    return { error: [-31050, "O'quvchi topilmadi", "student_id"] as const };
  if (typeof params.amount !== "number" || params.amount < MIN_AMOUNT)
    return { error: [-31001, "Noto'g'ri summa"] as const };
  return { student };
}

const n = (b: bigint) => Number(b);

export async function POST(req: NextRequest) {
  let body: { id?: unknown; method?: string; params?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return err(null, -32700, "JSON xato");
  }
  const { id, method, params = {} } = body;
  if (!authorized(req)) return err(id, -32504, "Ruxsat yo'q");

  switch (method) {
    case "CheckPerformTransaction": {
      const r = await checkAccount(params as never);
      if ("error" in r && r.error) return err(id, r.error[0], r.error[1], r.error[2]);
      return ok(id, { allow: true });
    }

    case "CreateTransaction": {
      const p = params as { id: string; time: number; amount: number; account: { student_id: string } };
      const existing = await db.paymeTransaction.findUnique({ where: { paymeId: p.id } });
      if (existing) {
        if (existing.state !== 1) return err(id, -31008, "Tranzaksiyani bajarib bo'lmaydi");
        if (Date.now() - n(existing.createTime) > TIMEOUT_MS) {
          await db.paymeTransaction.update({
            where: { id: existing.id },
            data: { state: -1, reason: 4, cancelTime: BigInt(Date.now()) },
          });
          return err(id, -31008, "Tranzaksiya muddati o'tgan");
        }
        return ok(id, { create_time: n(existing.createTime), transaction: existing.id, state: existing.state });
      }
      const r = await checkAccount(p);
      if ("error" in r && r.error) return err(id, r.error[0], r.error[1], r.error[2]);
      // Bitta o'quvchi uchun parallel kutilayotgan tranzaksiya bo'lmasligi kerak
      const pending = await db.paymeTransaction.findFirst({ where: { studentId: p.account.student_id, state: 1 } });
      if (pending) return err(id, -31050, "Boshqa to'lov kutilmoqda", "student_id");
      const t = await db.paymeTransaction.create({
        data: {
          paymeId: p.id,
          studentId: p.account.student_id,
          amount: p.amount,
          state: 1,
          paymeTime: BigInt(p.time),
          createTime: BigInt(Date.now()),
        },
      });
      return ok(id, { create_time: n(t.createTime), transaction: t.id, state: 1 });
    }

    case "PerformTransaction": {
      const p = params as { id: string };
      const t = await db.paymeTransaction.findUnique({ where: { paymeId: p.id } });
      if (!t) return err(id, -31003, "Tranzaksiya topilmadi");
      if (t.state === 2) return ok(id, { transaction: t.id, perform_time: n(t.performTime), state: 2 });
      if (t.state !== 1) return err(id, -31008, "Tranzaksiyani bajarib bo'lmaydi");
      if (Date.now() - n(t.createTime) > TIMEOUT_MS) {
        await db.paymeTransaction.update({ where: { id: t.id }, data: { state: -1, reason: 4, cancelTime: BigInt(Date.now()) } });
        return err(id, -31008, "Tranzaksiya muddati o'tgan");
      }
      const payment = await recordPayment({
        studentId: t.studentId,
        amount: Math.round(t.amount / 100),
        method: "PAYME",
        externalId: `payme:${t.paymeId}`,
      });
      const performTime = BigInt(Date.now());
      await db.paymeTransaction.update({ where: { id: t.id }, data: { state: 2, performTime, paymentId: payment.id } });
      return ok(id, { transaction: t.id, perform_time: n(performTime), state: 2 });
    }

    case "CancelTransaction": {
      const p = params as { id: string; reason: number };
      const t = await db.paymeTransaction.findUnique({ where: { paymeId: p.id } });
      if (!t) return err(id, -31003, "Tranzaksiya topilmadi");
      if (t.state === -1 || t.state === -2)
        return ok(id, { transaction: t.id, cancel_time: n(t.cancelTime), state: t.state });
      const cancelTime = BigInt(Date.now());
      const newState = t.state === 1 ? -1 : -2;
      if (t.state === 2 && t.paymentId) {
        await db.payment.update({ where: { id: t.paymentId }, data: { status: "CANCELLED" } });
      }
      await db.paymeTransaction.update({ where: { id: t.id }, data: { state: newState, reason: p.reason, cancelTime } });
      return ok(id, { transaction: t.id, cancel_time: n(cancelTime), state: newState });
    }

    case "CheckTransaction": {
      const p = params as { id: string };
      const t = await db.paymeTransaction.findUnique({ where: { paymeId: p.id } });
      if (!t) return err(id, -31003, "Tranzaksiya topilmadi");
      return ok(id, {
        create_time: n(t.createTime),
        perform_time: n(t.performTime),
        cancel_time: n(t.cancelTime),
        transaction: t.id,
        state: t.state,
        reason: t.reason ?? null,
      });
    }

    case "GetStatement": {
      const p = params as { from: number; to: number };
      const list = await db.paymeTransaction.findMany({
        where: { paymeTime: { gte: BigInt(p.from), lte: BigInt(p.to) } },
        orderBy: { paymeTime: "asc" },
      });
      return ok(id, {
        transactions: list.map((t) => ({
          id: t.paymeId,
          time: n(t.paymeTime),
          amount: t.amount,
          account: { student_id: t.studentId },
          create_time: n(t.createTime),
          perform_time: n(t.performTime),
          cancel_time: n(t.cancelTime),
          transaction: t.id,
          state: t.state,
          reason: t.reason ?? null,
        })),
      });
    }

    default:
      return err(id, -32601, "Metod topilmadi", method);
  }
}
