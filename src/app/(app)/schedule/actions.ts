"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DAYS, dayKey, fmtDate, parseDay, PERIOD_TIMES } from "@/lib/format";
import { notifyUsers } from "@/lib/notify";

const MANAGE = ["DIRECTOR", "ADMIN"] as const;

export async function markAbsent(form: FormData) {
  await requireUser([...MANAGE]);
  const teacherId = String(form.get("teacherId"));
  const date = parseDay(String(form.get("date")));
  const reason = String(form.get("reason") ?? "").trim() || null;
  await db.teacherAbsence.upsert({
    where: { teacherId_date: { teacherId, date } },
    create: { teacherId, date, reason },
    update: { reason },
  });
  revalidatePath("/schedule");
  redirect(`/schedule?view=today&date=${dayKey(date)}`);
}

export async function removeAbsence(form: FormData) {
  await requireUser([...MANAGE]);
  const id = String(form.get("id"));
  const a = await db.teacherAbsence.delete({ where: { id } });
  // shu kungi o'rinbosarliklarni ham olib tashlaymiz
  await db.substitution.deleteMany({ where: { originalId: a.teacherId, date: a.date } });
  revalidatePath("/schedule");
  redirect(`/schedule?view=today&date=${dayKey(a.date)}`);
}

export async function assignSubstitute(form: FormData) {
  await requireUser([...MANAGE]);
  const slotId = String(form.get("slotId"));
  const substituteId = String(form.get("substituteId"));
  const date = parseDay(String(form.get("date")));
  const slot = await db.scheduleSlot.findUniqueOrThrow({
    where: { id: slotId },
    include: { course: { include: { class: true, subject: true } } },
  });
  await db.substitution.upsert({
    where: { slotId_date: { slotId, date } },
    create: { slotId, date, substituteId, originalId: slot.course.teacherId },
    update: { substituteId },
  });
  await notifyUsers([substituteId], {
    kind: "SYSTEM",
    title: "Sizga o'rinbosar dars biriktirildi",
    body: `${fmtDate(date)}, ${slot.period}-soat (${PERIOD_TIMES[slot.period]}): ${slot.course.class.name} · ${slot.course.subject.name}${slot.room ? `, ${slot.room}-xona` : ""}.`,
    link: "/dashboard",
  });
  revalidatePath("/schedule");
  redirect(`/schedule?view=today&date=${dayKey(date)}`);
}

export async function removeSubstitute(form: FormData) {
  await requireUser([...MANAGE]);
  const s = await db.substitution.delete({ where: { id: String(form.get("id")) } });
  revalidatePath("/schedule");
  redirect(`/schedule?view=today&date=${dayKey(s.date)}`);
}

export async function addSlot(form: FormData) {
  await requireUser([...MANAGE]);
  const courseId = String(form.get("courseId"));
  const dayOfWeek = Number(form.get("dayOfWeek"));
  const period = Number(form.get("period"));
  const course = await db.course.findUniqueOrThrow({ where: { id: courseId }, include: { teacher: true } });
  const back = `/schedule?view=class&class=${course.classId}`;
  const classBusy = await db.scheduleSlot.findFirst({ where: { dayOfWeek, period, course: { classId: course.classId } } });
  if (classBusy) redirect(`${back}&error=${encodeURIComponent("Sinfda bu soatda boshqa dars bor")}`);
  const teacherBusy = await db.scheduleSlot.findFirst({
    where: { dayOfWeek, period, course: { teacherId: course.teacherId } },
    include: { course: { include: { class: true } } },
  });
  if (teacherBusy)
    redirect(`${back}&error=${encodeURIComponent(`${course.teacher.name} ${DAYS[dayOfWeek]} ${period}-soatda ${teacherBusy.course.class.name} sinfida band`)}`);
  await db.scheduleSlot.create({ data: { courseId, dayOfWeek, period } });
  revalidatePath("/schedule");
  redirect(back);
}

export async function deleteSlot(form: FormData) {
  await requireUser([...MANAGE]);
  const s = await db.scheduleSlot.delete({ where: { id: String(form.get("id")) }, include: { course: true } });
  revalidatePath("/schedule");
  redirect(`/schedule?view=class&class=${s.course.classId}`);
}
