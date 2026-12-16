"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canManageCourse, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayStart } from "@/lib/format";
import { notifyParents, notifyUsers } from "@/lib/notify";

async function guardAssignment(assignmentId: string) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER"]);
  const a = await db.assignment.findUniqueOrThrow({ where: { id: assignmentId }, include: { course: { include: { subject: true } } } });
  if (!(await canManageCourse(user, a.courseId))) redirect(`/assignments/${assignmentId}`);
  return { user, a };
}

export async function addQuestion(form: FormData) {
  const id = String(form.get("assignmentId"));
  await guardAssignment(id);
  const options = [1, 2, 3, 4].map((i) => String(form.get(`o${i}`) ?? "").trim()).filter(Boolean);
  const correctIndex = Number(form.get("correct") ?? 0);
  const text = String(form.get("text") ?? "").trim();
  if (text && options.length >= 2 && correctIndex < options.length) {
    const count = await db.quizQuestion.count({ where: { assignmentId: id } });
    await db.quizQuestion.create({ data: { assignmentId: id, text, options: JSON.stringify(options), correctIndex, points: Number(form.get("points") ?? 1), position: count + 1 } });
    const total = await db.quizQuestion.aggregate({ where: { assignmentId: id }, _sum: { points: true } });
    await db.assignment.update({ where: { id }, data: { maxScore: total._sum.points ?? 1 } });
  }
  revalidatePath(`/assignments/${id}`);
  redirect(`/assignments/${id}?edit=1`);
}

export async function deleteQuestion(form: FormData) {
  const id = String(form.get("assignmentId"));
  await guardAssignment(id);
  await db.quizQuestion.delete({ where: { id: String(form.get("questionId")) } });
  redirect(`/assignments/${id}?edit=1`);
}

/** Tekshirish: ball + izoh, ixtiyoriy jurnalga 5 ballik baho sifatida yozish. */
export async function gradeSubmission(form: FormData) {
  const id = String(form.get("assignmentId"));
  const { user, a } = await guardAssignment(id);
  const subId = String(form.get("submissionId"));
  const score = Number(form.get("score"));
  const feedback = String(form.get("feedback") ?? "").trim() || null;
  if (!(score >= 0 && score <= a.maxScore)) redirect(`/assignments/${id}?error=score`);
  const sub = await db.submission.update({ where: { id: subId }, data: { score, feedback, gradedAt: new Date() }, include: { student: true } });
  if (form.get("toJournal")) {
    const value = Math.max(2, Math.min(5, Math.round((score / a.maxScore) * 5)));
    await db.grade.create({ data: { courseId: a.courseId, studentId: sub.studentId, teacherId: user.id, value, kind: a.type === "EXAM" ? "EXAM" : "HOMEWORK", date: dayStart(), comment: a.title } });
  }
  if (sub.student.userId) {
    await notifyUsers([sub.student.userId], { kind: "GRADE", title: `${a.course.subject.name}: ishingiz tekshirildi`, body: `${a.title}: ${score}/${a.maxScore}.${feedback ? ` ${feedback}` : ""}`, link: `/assignments/${id}` });
  }
  await notifyParents(sub.studentId, { kind: "GRADE", title: `${a.course.subject.name}: vazifa baholandi`, body: `${sub.student.firstName}: "${a.title}" — ${score}/${a.maxScore}.`, link: "/parent" });
  revalidatePath(`/assignments/${id}`);
  redirect(`/assignments/${id}`);
}

/** O'quvchi topshirig'i. Test bo'lsa avtomatik baholanadi. */
export async function submitWork(form: FormData) {
  const user = await requireUser(["STUDENT"]);
  const id = String(form.get("assignmentId"));
  const student = await db.student.findUniqueOrThrow({ where: { userId: user.id } });
  const a = await db.assignment.findUniqueOrThrow({ where: { id }, include: { questions: true, course: true } });
  if (a.course.classId !== student.classId) redirect("/student");
  const existing = await db.submission.findUnique({ where: { assignmentId_studentId: { assignmentId: id, studentId: student.id } } });

  if (a.type === "QUIZ") {
    if (existing) redirect(`/assignments/${id}`); // test bir marta topshiriladi
    const answers: Record<string, number> = {};
    let score = 0;
    for (const q of a.questions) {
      const v = form.get(`q_${q.id}`);
      if (v === null) continue;
      answers[q.id] = Number(v);
      if (Number(v) === q.correctIndex) score += q.points;
    }
    await db.submission.create({ data: { assignmentId: id, studentId: student.id, answers: JSON.stringify(answers), score, gradedAt: new Date(), feedback: "Avtomatik tekshirildi" } });
    const value = Math.max(2, Math.min(5, Math.round((score / Math.max(1, a.maxScore)) * 5)));
    await db.grade.create({ data: { courseId: a.courseId, studentId: student.id, teacherId: a.course.teacherId, value, kind: "TEST", date: dayStart(), comment: a.title } });
  } else {
    const text = String(form.get("text") ?? "").trim() || null;
    const fileUrl = String(form.get("fileUrl") ?? "").trim() || null;
    if (!text && !fileUrl) redirect(`/assignments/${id}?error=empty`);
    await db.submission.upsert({
      where: { assignmentId_studentId: { assignmentId: id, studentId: student.id } },
      create: { assignmentId: id, studentId: student.id, text, fileUrl },
      update: { text, fileUrl, submittedAt: new Date(), score: null, gradedAt: null },
    });
  }
  revalidatePath(`/assignments/${id}`);
  redirect(`/assignments/${id}?submitted=1`);
}
