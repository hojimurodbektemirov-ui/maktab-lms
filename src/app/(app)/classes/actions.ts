"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function createClass(form: FormData) {
  await requireUser(["DIRECTOR", "ADMIN"]);
  const name = String(form.get("name")).trim();
  const grade = Number(form.get("grade"));
  const homeroomId = String(form.get("homeroomId") ?? "") || null;
  if (!name || !(grade >= 0 && grade <= 11)) redirect("/classes?error=1");
  const exists = await db.classGroup.findUnique({ where: { name } });
  if (exists) redirect("/classes?error=exists");
  await db.classGroup.create({ data: { name, grade, homeroomId, room: String(form.get("room") ?? "") || null } });
  revalidatePath("/classes");
  redirect("/classes");
}

export async function addCourse(form: FormData) {
  await requireUser(["DIRECTOR", "ADMIN"]);
  const classId = String(form.get("classId"));
  const subjectId = String(form.get("subjectId"));
  const teacherId = String(form.get("teacherId"));
  await db.course.upsert({
    where: { classId_subjectId: { classId, subjectId } },
    create: { classId, subjectId, teacherId },
    update: { teacherId },
  });
  revalidatePath(`/classes/${classId}`);
  redirect(`/classes/${classId}`);
}
