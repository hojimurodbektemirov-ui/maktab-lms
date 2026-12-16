"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ADMISSION_STAGES, MANAGERS } from "@/lib/constants";
import { normalizePhone, parseLocalDateTime } from "@/lib/format";
import { notifyUsers } from "@/lib/notify";

const STAGE_KEYS = ADMISSION_STAGES.map((s) => s.key) as string[];

export async function createAdmission(form: FormData) {
  const user = await requireUser(MANAGERS);
  const a = await db.admission.create({
    data: {
      childName: String(form.get("childName")).trim(),
      birthYear: Number(form.get("birthYear")) || null,
      desiredGrade: Number(form.get("desiredGrade")),
      parentName: String(form.get("parentName")).trim(),
      phone: normalizePhone(String(form.get("phone"))),
      source: String(form.get("source") ?? "") || null,
      notes: String(form.get("notes") ?? "").trim() || null,
    },
  });
  await db.admissionEvent.create({ data: { admissionId: a.id, toStage: "NEW", byName: user.name, note: "Qo'lda kiritildi" } });
  revalidatePath("/admissions");
  redirect("/admissions");
}

export async function moveAdmission(form: FormData) {
  const user = await requireUser(MANAGERS);
  const id = String(form.get("id"));
  const stage = String(form.get("stage"));
  if (!STAGE_KEYS.includes(stage)) redirect("/admissions");
  const a = await db.admission.findUniqueOrThrow({ where: { id } });
  const testDate = String(form.get("testDate") ?? "");
  const testScore = String(form.get("testScore") ?? "");
  await db.admission.update({
    where: { id },
    data: {
      stage,
      ...(testDate ? { testDate: parseLocalDateTime(testDate) } : {}),
      ...(testScore ? { testScore: Number(testScore) } : {}),
    },
  });
  await db.admissionEvent.create({ data: { admissionId: id, fromStage: a.stage, toStage: stage, byName: user.name, note: String(form.get("note") ?? "").trim() || null } });
  revalidatePath("/admissions");
  redirect(`/admissions?open=${id}`);
}

/** Qabul qilingan arizadan o'quvchi + ota-ona hisobini yaratadi. */
export async function enrollFromAdmission(form: FormData) {
  await requireUser(MANAGERS);
  const a = await db.admission.findUniqueOrThrow({ where: { id: String(form.get("id")) } });
  const [last, ...rest] = a.childName.split(" ").reverse();
  const firstName = rest.reverse().join(" ") || a.childName;
  const params = new URLSearchParams({ new: "1", firstName, lastName: last ?? "", parentName: a.parentName, parentPhone: a.phone });
  redirect(`/students?${params.toString()}#yangi`);
}

/** Sayt orqali ochiq ariza (kirishsiz). */
export async function publicApply(form: FormData) {
  const childName = String(form.get("childName") ?? "").trim();
  const parentName = String(form.get("parentName") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();
  const desiredGrade = Number(form.get("desiredGrade"));
  if (String(form.get("website") ?? "")) redirect("/apply?ok=1"); // bot tuzog'i
  if (!childName || !parentName || phone.replace(/\D/g, "").length < 9 || !(desiredGrade >= 0 && desiredGrade <= 11)) {
    redirect("/apply?error=1");
  }
  const a = await db.admission.create({
    data: { childName, parentName, phone: normalizePhone(phone), desiredGrade, birthYear: Number(form.get("birthYear")) || null, source: String(form.get("source") ?? "Sayt"), notes: String(form.get("notes") ?? "").trim() || null },
  });
  await db.admissionEvent.create({ data: { admissionId: a.id, toStage: "NEW", byName: "Sayt formasi", note: "Ariza qoldirildi" } });
  const admins = await db.user.findMany({ where: { role: { in: ["DIRECTOR", "ADMIN"] }, active: true }, select: { id: true } });
  await notifyUsers(admins.map((u) => u.id), { kind: "SYSTEM", title: "Yangi qabul arizasi", body: `${childName}, ${desiredGrade}-sinf. Ota-ona: ${parentName}, ${a.phone}.`, link: "/admissions" });
  redirect("/apply?ok=1");
}
