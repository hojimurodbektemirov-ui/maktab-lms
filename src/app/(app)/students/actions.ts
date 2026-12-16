"use server";
import bcrypt from "bcryptjs";
import { randomInt } from "crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MANAGERS } from "@/lib/constants";
import { normalizePhone } from "@/lib/format";

function tempPassword() {
  return String(randomInt(10000000, 99999999));
}

/** Vaqtinchalik parolni URL'da emas, 2 daqiqalik httpOnly cookie'da ko'rsatamiz. */
async function flashPassword(phone: string, password: string) {
  (await cookies()).set("flash_pw", JSON.stringify({ phone, password }), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/students", maxAge: 120,
  });
}

/** Ota-onani telefon bo'yicha topadi yoki yaratadi. Yangi bo'lsa vaqtinchalik parol qaytaradi. */
async function ensureParent(name: string, rawPhone: string) {
  const phone = normalizePhone(rawPhone);
  const existing = await db.user.findUnique({ where: { phone } });
  if (existing) return { user: existing, password: null };
  const password = tempPassword();
  const user = await db.user.create({ data: { name, phone, role: "PARENT", passwordHash: await bcrypt.hash(password, 10) } });
  return { user, password };
}

export async function createStudent(form: FormData) {
  await requireUser([...MANAGERS]);
  const firstName = String(form.get("firstName") ?? "").trim();
  const lastName = String(form.get("lastName") ?? "").trim();
  const classId = String(form.get("classId") ?? "") || null;
  const monthlyFee = Number(form.get("monthlyFee") ?? 0);
  const discount = Number(form.get("discount") ?? 0);
  const birth = String(form.get("birthDate") ?? "");
  const parentName = String(form.get("parentName") ?? "").trim();
  const parentPhone = String(form.get("parentPhone") ?? "").trim();
  if (!firstName || !lastName) redirect("/students?error=name");

  const s = await db.student.create({
    data: { firstName, lastName, classId, monthlyFee, discount, birthDate: birth ? new Date(birth) : null, gender: String(form.get("gender") ?? "") || null },
  });
  if (parentName && parentPhone) {
    const { user, password } = await ensureParent(parentName, parentPhone);
    await db.parentLink.create({ data: { parentId: user.id, studentId: s.id, relation: String(form.get("relation") ?? "Ota-ona") } });
    if (password) await flashPassword(user.phone, password);
  }
  revalidatePath("/students");
  redirect(`/students/${s.id}?created=1`);
}

export async function updateStudent(form: FormData) {
  await requireUser([...MANAGERS]);
  const id = String(form.get("id"));
  await db.student.update({
    where: { id },
    data: {
      firstName: String(form.get("firstName")).trim(),
      lastName: String(form.get("lastName")).trim(),
      classId: String(form.get("classId") ?? "") || null,
      monthlyFee: Number(form.get("monthlyFee") ?? 0),
      discount: Number(form.get("discount") ?? 0),
      status: String(form.get("status") ?? "ACTIVE"),
      notes: String(form.get("notes") ?? "").trim() || null,
    },
  });
  revalidatePath(`/students/${id}`);
  redirect(`/students/${id}?saved=1`);
}

export async function addParent(form: FormData) {
  await requireUser([...MANAGERS]);
  const studentId = String(form.get("studentId"));
  const { user, password } = await ensureParent(String(form.get("name")).trim(), String(form.get("phone")));
  await db.parentLink.upsert({
    where: { parentId_studentId: { parentId: user.id, studentId } },
    create: { parentId: user.id, studentId, relation: String(form.get("relation") ?? "Ota-ona") },
    update: {},
  });
  if (password) await flashPassword(user.phone, password);
  revalidatePath(`/students/${studentId}`);
  redirect(`/students/${studentId}`);
}

export async function resetParentPassword(form: FormData) {
  await requireUser([...MANAGERS]);
  const parentId = String(form.get("parentId"));
  const studentId = String(form.get("studentId"));
  const password = tempPassword();
  const u = await db.user.update({ where: { id: parentId }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  await flashPassword(u.phone, password);
  redirect(`/students/${studentId}`);
}
