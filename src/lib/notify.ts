import "server-only";
import { db } from "./db";
import { escapeHtml, sendTelegram } from "./telegram";

type Kind = "ATTENDANCE" | "PAYMENT" | "DEBT" | "GRADE" | "HOMEWORK" | "ANNOUNCEMENT" | "SYSTEM";

type Msg = { kind: Kind; title: string; body: string; link?: string };

/** Foydalanuvchiga bildirishnoma: ilova ichida saqlanadi va Telegram ulangan bo'lsa yuboriladi. */
export async function notifyUsers(userIds: string[], msg: Msg): Promise<number> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return 0;
  const users = await db.user.findMany({
    where: { id: { in: ids }, active: true },
    select: { id: true, telegramChatId: true },
  });
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  await Promise.all(
    users.map(async (u) => {
      let sent = false;
      if (u.telegramChatId) {
        const text =
          `<b>${escapeHtml(msg.title)}</b>\n${escapeHtml(msg.body)}` +
          (msg.link && appUrl ? `\n\n${appUrl}${msg.link}` : "");
        sent = await sendTelegram(u.telegramChatId, text);
      }
      await db.notification.create({
        data: { userId: u.id, kind: msg.kind, title: msg.title, body: msg.body, link: msg.link, telegram: sent },
      });
    }),
  );
  return users.length;
}

/** O'quvchining barcha ota-onalariga. */
export async function notifyParents(studentId: string, msg: Msg): Promise<number> {
  const links = await db.parentLink.findMany({ where: { studentId }, select: { parentId: true } });
  return notifyUsers(links.map((l) => l.parentId), msg);
}
