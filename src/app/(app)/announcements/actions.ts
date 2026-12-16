"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AUDIENCES } from "@/lib/constants";
import { notifyUsers } from "@/lib/notify";

export async function createAnnouncement(form: FormData) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER"]);
  const title = String(form.get("title")).trim();
  const body = String(form.get("body")).trim();
  let audience = String(form.get("audience"));
  const classId = String(form.get("classId") ?? "") || null;
  if (user.role === "TEACHER") audience = "CLASS"; // o'qituvchi faqat sinfga yozadi
  if (!(audience in AUDIENCES) || !title || !body || (audience === "CLASS" && !classId)) redirect("/announcements?error=1");
  if (user.role === "TEACHER") {
    const ok = await db.classGroup.count({ where: { id: classId!, OR: [{ homeroomId: user.id }, { courses: { some: { teacherId: user.id } } }] } });
    if (!ok) redirect("/announcements?error=1");
  }
  await db.announcement.create({ data: { title, body, audience, classId: audience === "CLASS" ? classId : null, authorId: user.id } });

  // Qabul qiluvchilar
  let ids: string[] = [];
  if (audience === "ALL") ids = (await db.user.findMany({ where: { active: true }, select: { id: true } })).map((u) => u.id);
  if (audience === "TEACHERS") ids = (await db.user.findMany({ where: { active: true, role: "TEACHER" }, select: { id: true } })).map((u) => u.id);
  if (audience === "PARENTS") ids = (await db.user.findMany({ where: { active: true, role: "PARENT" }, select: { id: true } })).map((u) => u.id);
  if (audience === "STUDENTS") ids = (await db.user.findMany({ where: { active: true, role: "STUDENT" }, select: { id: true } })).map((u) => u.id);
  if (audience === "CLASS") {
    const students = await db.student.findMany({ where: { classId: classId! }, include: { parents: true } });
    ids = students.flatMap((s) => [...s.parents.map((p) => p.parentId), ...(s.userId ? [s.userId] : [])]);
  }
  await notifyUsers(ids.filter((i) => i !== user.id), { kind: "ANNOUNCEMENT", title, body, link: "/announcements" });
  revalidatePath("/announcements");
  redirect(`/announcements?sent=${ids.length}`);
}
