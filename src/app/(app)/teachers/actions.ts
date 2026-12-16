"use server";
import bcrypt from "bcryptjs";
import { randomInt } from "crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/format";

export async function createStaff(form: FormData) {
  await requireUser(["DIRECTOR", "ADMIN"]);
  const name = String(form.get("name")).trim();
  const phone = normalizePhone(String(form.get("phone")));
  const role = String(form.get("role") ?? "TEACHER");
  if (!["TEACHER", "ADMIN", "ACCOUNTANT"].includes(role)) redirect("/teachers?error=role");
  if (await db.user.findUnique({ where: { phone } })) redirect("/teachers?error=phone");
  const password = String(randomInt(10000000, 99999999));
  const subjectIds = form.getAll("subjects").map(String);
  await db.user.create({
    data: {
      name, phone, role, passwordHash: await bcrypt.hash(password, 10),
      teacherSubjects: { create: subjectIds.map((subjectId) => ({ subjectId })) },
    },
  });
  (await cookies()).set("flash_pw", JSON.stringify({ phone, password }), { httpOnly: true, sameSite: "lax", path: "/teachers", maxAge: 120, secure: process.env.NODE_ENV === "production" });
  revalidatePath("/teachers");
  redirect("/teachers?created=1");
}

export async function toggleActive(form: FormData) {
  const me = await requireUser(["DIRECTOR"]);
  const id = String(form.get("id"));
  if (id === me.id) redirect("/teachers");
  const u = await db.user.findUniqueOrThrow({ where: { id } });
  await db.user.update({ where: { id }, data: { active: !u.active } });
  revalidatePath("/teachers");
  redirect("/teachers");
}
