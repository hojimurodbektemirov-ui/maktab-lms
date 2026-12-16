"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { STAFF } from "@/lib/constants";
import { db } from "@/lib/db";
import { answerQuestion, type Answer } from "@/lib/insights";

export async function logout() {
  (await cookies()).delete("maktab_session");
  redirect("/login");
}

export type StudentHit = { id: string; name: string; className: string | null };

/** Ctrl+K qidiruvi uchun: xodimlar o'quvchini ism/familiya bo'yicha topadi. */
export async function searchStudents(q: string): Promise<StudentHit[]> {
  const user = await getUser();
  const term = q.trim().slice(0, 40);
  if (!user || !STAFF.includes(user.role) || term.length < 2) return [];
  const variants = Array.from(new Set([term, term[0].toUpperCase() + term.slice(1).toLowerCase(), term.toLowerCase()]));
  const rows = await db.student.findMany({
    where: {
      status: "ACTIVE",
      OR: variants.flatMap((v) => [{ firstName: { contains: v } }, { lastName: { contains: v } }]),
    },
    select: { id: true, firstName: true, lastName: true, class: { select: { name: true } } },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: 8,
  });
  return rows.map((r) => ({ id: r.id, name: `${r.lastName} ${r.firstName}`, className: r.class?.name ?? null }));
}

/** Bosh sahifadagi "Maktabdan so'rang" paneli: savolga bazadan javob. */
export async function askSchool(q: string): Promise<Answer> {
  const user = await getUser();
  const text = q.trim().slice(0, 200);
  if (!user || !STAFF.includes(user.role) || !text) return { text: "", items: [] };
  return answerQuestion(text, user.role);
}
