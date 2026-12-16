"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { dayKey, fmtDate, parseDay } from "@/lib/format";
import { notifyParents } from "@/lib/notify";

export async function saveAttendance(form: FormData) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER"]);
  const classId = String(form.get("classId"));
  const date = parseDay(String(form.get("date")));
  const students = await db.student.findMany({ where: { classId, status: "ACTIVE" }, select: { id: true, firstName: true } });
  if (user.role === "TEACHER") {
    const allowed = await db.classGroup.count({
      where: { id: classId, OR: [{ homeroomId: user.id }, { courses: { some: { teacherId: user.id } } }] },
    });
    if (!allowed) redirect("/attendance?error=forbidden");
  }

  let notified = 0;
  for (const s of students) {
    const status = String(form.get(`s_${s.id}`) ?? "PRESENT");
    if (!(status in ATTENDANCE_STATUS)) continue;
    const note = String(form.get(`n_${s.id}`) ?? "").trim() || null;
    const prev = await db.attendance.findUnique({ where: { studentId_date: { studentId: s.id, date } } });
    const rec = await db.attendance.upsert({
      where: { studentId_date: { studentId: s.id, date } },
      create: { studentId: s.id, date, status, note, markedById: user.id },
      update: { status, note, markedById: user.id, markedAt: new Date(), notified: prev?.status === status ? prev.notified : false },
    });
    // Ota-onaga darhol xabar: kelmadi yoki kechikdi
    if ((status === "ABSENT" || status === "LATE") && !rec.notified) {
      const label = status === "ABSENT" ? "darsga kelmadi" : "darsga kechikdi";
      await notifyParents(s.id, {
        kind: "ATTENDANCE",
        title: status === "ABSENT" ? "Farzandingiz darsga kelmadi" : "Farzandingiz kechikdi",
        body: `${s.firstName} bugun (${fmtDate(date)}) ${label}.${note ? ` Izoh: ${note}` : ""} Savollar bo'lsa sinf rahbariga murojaat qiling.`,
        link: "/parent",
      });
      await db.attendance.update({ where: { id: rec.id }, data: { notified: true } });
      notified++;
    }
  }
  revalidatePath("/attendance");
  redirect(`/attendance?class=${classId}&date=${dayKey(date)}&saved=${notified}`);
}
