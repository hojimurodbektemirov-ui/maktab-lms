import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { SESSION_COOKIE, verifySession } from "./session";
import type { Role } from "./constants";

export const getUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const s = await verifySession(token);
  if (!s) return null;
  const user = await db.user.findUnique({
    where: { id: s.uid },
    select: { id: true, name: true, role: true, phone: true, active: true, telegramChatId: true },
  });
  if (!user || !user.active) return null;
  return { ...user, role: user.role as Role };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getUser>>>;

export async function requireUser(roles?: Role[]): Promise<CurrentUser> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/dashboard?denied=1");
  return user;
}

/** O'qituvchi faqat o'z kursini boshqaradi; direktor/admin hammasini. */
export async function canManageCourse(user: CurrentUser, courseId: string): Promise<boolean> {
  if (user.role === "DIRECTOR" || user.role === "ADMIN") return true;
  if (user.role !== "TEACHER") return false;
  const c = await db.course.findUnique({ where: { id: courseId }, select: { teacherId: true } });
  return c?.teacherId === user.id;
}

/** Ota-onaning farzandlari ID lari. */
export async function childIds(parentId: string): Promise<string[]> {
  const links = await db.parentLink.findMany({ where: { parentId }, select: { studentId: true } });
  return links.map((l) => l.studentId);
}
