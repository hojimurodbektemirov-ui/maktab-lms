// Telegram bot webhook. Ota-ona botga "/start <kod>" yuborganda hisobiga ulanadi.
// O'rnatish: https://api.telegram.org/bot<TOKEN>/setWebhook?url=<APP_URL>/api/telegram&secret_token=<TELEGRAM_WEBHOOK_SECRET>
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendTelegram } from "@/lib/telegram";

export async function POST(req: NextRequest) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || req.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const update = (await req.json()) as { message?: { chat: { id: number }; text?: string } };
  const msg = update.message;
  if (!msg?.text) return NextResponse.json({ ok: true });
  const chatId = String(msg.chat.id);
  const m = msg.text.trim().match(/^\/start\s+(\w+)$/);
  if (m) {
    const user = await db.user.findUnique({ where: { telegramCode: m[1] } });
    if (user) {
      await db.user.update({ where: { id: user.id }, data: { telegramChatId: chatId, telegramCode: null } });
      await sendTelegram(chatId, `Assalomu alaykum, ${user.name}! Hisobingiz ulandi. Endi davomat, baholar va to'lovlar haqida shu yerda xabar olasiz.`);
    } else {
      await sendTelegram(chatId, "Kod topilmadi yoki eskirgan. Ilovadagi \"Telegram'ni ulash\" tugmasini qayta bosing.");
    }
  } else {
    await sendTelegram(chatId, "Hisobni ulash uchun ilovadagi \"Telegram'ni ulash\" tugmasidan foydalaning.");
  }
  return NextResponse.json({ ok: true });
}
