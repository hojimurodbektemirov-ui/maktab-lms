import "server-only";
import { db } from "./db";
import { weekday } from "./format";

export type SubstituteCandidate = {
  id: string;
  name: string;
  sameSubject: boolean;
  loadToday: number;
};

/**
 * O'qituvchi kelmasa: shu dars soatida bo'sh, kelgan va (afzalan) shu fanni
 * o'tadigan o'qituvchilarni topadi. Saralash: avval shu fan, keyin kunlik yuklama kamroq.
 */
export async function findSubstitutes(slotId: string, day: Date): Promise<SubstituteCandidate[]> {
  const slot = await db.scheduleSlot.findUnique({
    where: { id: slotId },
    include: { course: true },
  });
  if (!slot) return [];
  const dow = weekday(day);

  const [teachers, busySlots, busySubs, absences, todaySlots] = await Promise.all([
    db.user.findMany({
      where: { role: "TEACHER", active: true },
      include: { teacherSubjects: true },
    }),
    db.scheduleSlot.findMany({
      where: { dayOfWeek: dow, period: slot.period },
      include: { course: { select: { teacherId: true } } },
    }),
    db.substitution.findMany({
      where: { date: day, slot: { period: slot.period } },
      select: { substituteId: true },
    }),
    db.teacherAbsence.findMany({ where: { date: day }, select: { teacherId: true } }),
    db.scheduleSlot.findMany({ where: { dayOfWeek: dow }, include: { course: { select: { teacherId: true } } } }),
  ]);

  const busy = new Set<string>([
    ...busySlots.map((s) => s.course.teacherId),
    ...busySubs.map((s) => s.substituteId),
    ...absences.map((a) => a.teacherId),
  ]);
  const load = new Map<string, number>();
  for (const s of todaySlots) load.set(s.course.teacherId, (load.get(s.course.teacherId) ?? 0) + 1);

  return teachers
    .filter((t) => t.id !== slot.course.teacherId && !busy.has(t.id))
    .map((t) => ({
      id: t.id,
      name: t.name,
      sameSubject: t.teacherSubjects.some((ts) => ts.subjectId === slot.course.subjectId),
      loadToday: load.get(t.id) ?? 0,
    }))
    .sort((a, b) => Number(b.sameSubject) - Number(a.sameSubject) || a.loadToday - b.loadToday);
}

/** Bugun kelmagan o'qituvchilarning o'rinbosarsiz qolgan darslari. */
export async function uncoveredSlots(day: Date) {
  const dow = weekday(day);
  const absences = await db.teacherAbsence.findMany({ where: { date: day } });
  if (absences.length === 0) return [];
  const slots = await db.scheduleSlot.findMany({
    where: { dayOfWeek: dow, course: { teacherId: { in: absences.map((a) => a.teacherId) } } },
    include: {
      course: { include: { subject: true, class: true, teacher: true } },
      substitutions: { where: { date: day }, include: { substitute: true } },
    },
    orderBy: { period: "asc" },
  });
  return slots;
}
