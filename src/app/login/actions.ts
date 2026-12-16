"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";

export type LoginState = { error?: string; phone?: string };

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const password = String(form.get("password") ?? "");
  const next = String(form.get("next") ?? "");
  const user = await db.user.findUnique({ where: { phone } });
  if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
    return { error: "Telefon raqam yoki parol noto'g'ri. Qayta tekshirib ko'ring.", phone: String(form.get("phone") ?? "") };
  }
  const token = await signSession({ uid: user.id, role: user.role, name: user.name });
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions);
  const home = user.role === "PARENT" ? "/parent" : user.role === "STUDENT" ? "/student" : "/dashboard";
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : home);
}
