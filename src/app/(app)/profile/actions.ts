"use server";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function linkTelegram() {
  const user = await requireUser();
  const code = randomBytes(9).toString("base64url").replace(/[^A-Za-z0-9]/g, "x");
  await db.user.update({ where: { id: user.id }, data: { telegramCode: code } });
  const bot = process.env.TELEGRAM_BOT_USERNAME;
  if (bot) redirect(`https://t.me/${bot}?start=${code}`);
  redirect("/profile?tg=nobot");
}

export async function unlinkTelegram() {
  const user = await requireUser();
  await db.user.update({ where: { id: user.id }, data: { telegramChatId: null } });
  redirect("/profile");
}

export async function changePassword(form: FormData) {
  const user = await requireUser();
  const current = String(form.get("current"));
  const next = String(form.get("next"));
  const u = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await bcrypt.compare(current, u.passwordHash))) redirect("/profile?pw=wrong");
  if (next.length < 8) redirect("/profile?pw=short");
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
  redirect("/profile?pw=ok");
}
