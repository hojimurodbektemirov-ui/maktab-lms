"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canManageCourse, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ASSIGNMENT_TYPES, GRADE_KINDS } from "@/lib/constants";
import { fmtDate, fmtDateTime, parseDay, parseLocalDateTime } from "@/lib/format";
import { notifyParents, notifyUsers } from "@/lib/notify";

async function guard(courseId: string) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER"]);
  if (!(await canManageCourse(user, courseId))) redirect(`/courses/${courseId}?error=forbidden`);
  return user;
}

export async function addPost(form: FormData) {
  const courseId = String(form.get("courseId"));
  const user = await guard(courseId);
  const body = String(form.get("body") ?? "").trim();
  if (body) await db.coursePost.create({ data: { courseId, authorId: user.id, body } });
  revalidatePath(`/courses/${courseId}`);
  redirect(`/courses/${courseId}`);
}

export async function addModule(form: FormData) {
  const courseId = String(form.get("courseId"));
  await guard(courseId);
  const title = String(form.get("title") ?? "").trim();
  const count = await db.module.count({ where: { courseId } });
  if (title) await db.module.create({ data: { courseId, title, position: count + 1 } });
  redirect(`/courses/${courseId}?tab=materials`);
}

export async function addLesson(form: FormData) {
  const courseId = String(form.get("courseId"));
  await guard(courseId);
  const moduleId = String(form.get("moduleId"));
  const count = await db.lesson.count({ where: { moduleId } });
  await db.lesson.create({
    data: {
      moduleId,
      title: String(form.get("title")).trim(),
      content: String(form.get("content") ?? ""),
      videoUrl: String(form.get("videoUrl") ?? "").trim() || null,
      fileUrl: String(form.get("fileUrl") ?? "").trim() || null,
      position: count + 1,
    },
  });
  redirect(`/courses/${courseId}?tab=materials`);
}

export async function createAssignment(form: FormData) {
  const courseId = String(form.get("courseId"));
  await guard(courseId);
  const type = String(form.get("type"));
  if (!(type in ASSIGNMENT_TYPES)) redirect(`/courses/${courseId}?tab=assignments`);
  const a = await db.assignment.create({
    data: {
      courseId,
      title: String(form.get("title")).trim(),
      description: String(form.get("description") ?? ""),
      type,
      dueAt: parseLocalDateTime(String(form.get("dueAt"))),
      maxScore: Number(form.get("maxScore") ?? 5),
    },
    include: { course: { include: { subject: true, class: { include: { students: { where: { status: "ACTIVE" }, select: { id: true, userId: true } } } } } } },
  });
  // O'quvchilar va ota-onalarga xabar
  const students = a.course.class.students;
  await notifyUsers(students.map((s) => s.userId).filter(Boolean) as string[], {
    kind: "HOMEWORK",
    title: `Yangi vazifa: ${a.course.subject.name}`,
    body: `${a.title}. Muddat: ${fmtDateTime(a.dueAt)}.`,
    link: `/assignments/${a.id}`,
  });
  for (const s of students) {
    await notifyParents(s.id, {
      kind: "HOMEWORK",
      title: `Uy vazifasi: ${a.course.subject.name}`,
      body: `${a.title}. Muddat: ${fmtDateTime(a.dueAt)}.`,
      link: "/parent",
    });
  }
  redirect(type === "QUIZ" ? `/assignments/${a.id}?edit=1` : `/courses/${courseId}?tab=assignments`);
}

/** Jurnalga bir kunlik baholarni ommaviy kiritish. */
export async function saveGrades(form: FormData) {
  const courseId = String(form.get("courseId"));
  const user = await guard(courseId);
  const date = parseDay(String(form.get("date")));
  const kind = String(form.get("kind"));
  if (!(kind in GRADE_KINDS)) redirect(`/courses/${courseId}?tab=journal`);
  const course = await db.course.findUniqueOrThrow({ where: { id: courseId }, include: { subject: true, class: { include: { students: { where: { status: "ACTIVE" } } } } } });
  let n = 0;
  for (const s of course.class.students) {
    const raw = String(form.get(`g_${s.id}`) ?? "").trim();
    if (!raw) continue;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 1 || value > 5) continue;
    const comment = String(form.get(`c_${s.id}`) ?? "").trim() || null;
    await db.grade.create({ data: { courseId, studentId: s.id, teacherId: user.id, value, kind, date, comment } });
    n++;
    if (value <= 2 || kind === "QUARTER") {
      await notifyParents(s.id, {
        kind: "GRADE",
        title: `${course.subject.name}: ${value} baho`,
        body: `${s.firstName} ${fmtDate(date)} kuni ${course.subject.name} fanidan ${value} oldi (${GRADE_KINDS[kind as keyof typeof GRADE_KINDS]}).${comment ? ` Izoh: ${comment}` : ""}`,
        link: "/parent",
      });
    }
  }
  revalidatePath(`/courses/${courseId}`);
  redirect(`/courses/${courseId}?tab=journal&saved=${n}`);
}

export async function deleteGrade(form: FormData) {
  const courseId = String(form.get("courseId"));
  await guard(courseId);
  await db.grade.delete({ where: { id: String(form.get("id")) } });
  redirect(`/courses/${courseId}?tab=journal`);
}
