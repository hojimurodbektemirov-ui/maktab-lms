import "server-only";
import { cache } from "react";
import { db } from "./db";
import { balances } from "./finance";
import { ADMISSION_STAGES } from "./constants";
import { addDays, dayStart, fullName, money, pct } from "./format";

export type Risk = {
  id: string;
  name: string;
  className: string | null;
  score: number; // 0-100
  reasons: string[];
};

/**
 * Xavf signallari: oxirgi 30 kunda davomati tushgan, baholari pasaygan yoki qarzi oshgan o'quvchilar.
 * Har bir signal ballga qo'shiladi; eng yuqori ball — birinchi navbatda e'tibor kerak.
 */
export const riskSignals = cache(async (withDebt = true): Promise<Risk[]> => {
  const since = addDays(dayStart(), -30);
  const [students, att, grades] = await Promise.all([
    db.student.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, firstName: true, lastName: true, monthlyFee: true, discount: true, class: { select: { name: true } } },
    }),
    db.attendance.groupBy({ by: ["studentId", "status"], where: { date: { gte: since } }, _count: true }),
    db.grade.groupBy({ by: ["studentId"], where: { date: { gte: since } }, _avg: { value: true }, _count: true }),
  ]);
  const bal = await balances(students.map((s) => s.id));

  const attBy = new Map<string, { total: number; absent: number; late: number }>();
  for (const a of att) {
    const r = attBy.get(a.studentId) ?? { total: 0, absent: 0, late: 0 };
    r.total += a._count;
    if (a.status === "ABSENT") r.absent += a._count;
    if (a.status === "LATE") r.late += a._count;
    attBy.set(a.studentId, r);
  }
  const gradeBy = new Map(grades.map((g) => [g.studentId, { avg: g._avg.value ?? 0, n: g._count }]));

  const out: Risk[] = [];
  for (const s of students) {
    const reasons: string[] = [];
    let score = 0;
    const a = attBy.get(s.id);
    if (a && a.total >= 5) {
      const rate = pct(a.total - a.absent, a.total);
      if (a.absent >= 3 || rate < 90) {
        score += Math.min(40, a.absent * 8);
        reasons.push(`30 kunda ${a.absent} marta kelmagan (${rate}%)`);
      }
      if (a.late >= 4) {
        score += 10;
        reasons.push(`${a.late} marta kechikkan`);
      }
    }
    const g = gradeBy.get(s.id);
    if (g && g.n >= 3 && g.avg < 3.6) {
      score += Math.round((3.6 - g.avg) * 30) + 10;
      reasons.push(`o'rtacha baho ${g.avg.toFixed(1)}`);
    }
    const b = bal.get(s.id) ?? 0;
    const fee = Math.max(1, Math.round((s.monthlyFee * (100 - s.discount)) / 100));
    if (withDebt && b < 0) {
      const months = -b / fee;
      if (months >= 1) {
        score += Math.min(35, Math.round(months * 12));
        reasons.push(`qarz ${money(-b)}`);
      }
    }
    // Faqat jiddiy holatlar: bitta yengil signal (masalan, 1 oylik qarz) ro'yxatni to'ldirib yubormasin
    if (reasons.length && score >= 30) out.push({ id: s.id, name: fullName(s), className: s.class?.name ?? null, score: Math.min(100, score), reasons });
  }
  return out.sort((x, y) => y.score - x.score);
});

export type Answer = { text: string; items: { label: string; sub?: string; href: string }[] };

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

/** Savolni kalit so'zlar bo'yicha tushunib, maktab bazasidan javob beradi (tashqi AI xizmatisiz). */
export async function answerQuestion(raw: string, role: string): Promise<Answer> {
  const q = raw.toLowerCase().replace(/[‘’ʻʼ`]/g, "'").trim();
  const canMoney = role === "DIRECTOR" || role === "ADMIN" || role === "ACCOUNTANT";
  const canAdmissions = role === "DIRECTOR" || role === "ADMIN";

  if (has(q, "xavf", "risk", "e'tibor", "muammo", "signal")) {
    const r = await riskSignals(canMoney);
    if (!r.length) return { text: "Hozircha xavf signali yo'q: davomat, baholar va to'lovlar joyida.", items: [] };
    return {
      text: `${r.length} nafar o'quvchiga e'tibor kerak. Eng yuqori xavf: ${r[0].name} (${r[0].reasons.join(", ")}).`,
      items: r.slice(0, 6).map((x) => ({ label: x.name, sub: `${x.className ?? ""} · ${x.reasons.join(", ")}`, href: `/students/${x.id}` })),
    };
  }

  if (canMoney && has(q, "qarz", "to'lov", "tolov", "pul", "tushum", "moliya")) {
    const st = await db.student.findMany({ where: { status: "ACTIVE" }, select: { id: true, firstName: true, lastName: true, class: { select: { name: true } } } });
    const bal = await balances(st.map((s) => s.id));
    const debtors = st.map((s) => ({ ...s, b: bal.get(s.id) ?? 0 })).filter((s) => s.b < 0).sort((a, b) => a.b - b.b);
    const total = debtors.reduce((a, s) => a - s.b, 0);
    return {
      text: debtors.length
        ? `${debtors.length} nafar qarzdor, jami ${money(total)}. Eng kattasi: ${fullName(debtors[0])} — ${money(-debtors[0].b)}.`
        : "Qarzdor o'quvchi yo'q.",
      items: debtors.slice(0, 6).map((d) => ({ label: fullName(d), sub: `${d.class?.name ?? ""} · ${money(-d.b)}`, href: `/students/${d.id}` })),
    };
  }

  if (has(q, "kelmagan", "kelmadi", "davomat", "yo'qlama", "yoqlama", "absent")) {
    const today = dayStart();
    const rows = await db.attendance.findMany({
      where: { date: today },
      include: { student: { select: { id: true, firstName: true, lastName: true, class: { select: { name: true } } } } },
    });
    if (!rows.length) return { text: "Bugun hali yo'qlama qilinmagan.", items: [{ label: "Yo'qlama qilish", href: "/attendance" }] };
    const absent = rows.filter((r) => r.status === "ABSENT");
    const late = rows.filter((r) => r.status === "LATE").length;
    const present = rows.length - absent.length;
    return {
      text: `Bugun davomat ${pct(present, rows.length)}%: ${absent.length} nafar kelmagan, ${late} nafar kechikkan.`,
      items: absent.slice(0, 6).map((r) => ({ label: fullName(r.student), sub: r.student.class?.name ?? "", href: `/students/${r.student.id}` })),
    };
  }

  if (has(q, "baho", "past", "o'zlashtir", "ozlashtir", "reyting", "a'lochi", "alochi", "eng yaxshi")) {
    const since = addDays(dayStart(), -30);
    const best = has(q, "a'lochi", "alochi", "eng yaxshi", "yuqori");
    const g = await db.grade.groupBy({ by: ["studentId"], where: { date: { gte: since } }, _avg: { value: true }, _count: true });
    const sorted = g.filter((x) => x._avg.value != null && x._count >= 3).sort((a, b) => (best ? b._avg.value! - a._avg.value! : a._avg.value! - b._avg.value!)).slice(0, 6);
    const st = await db.student.findMany({ where: { id: { in: sorted.map((x) => x.studentId) } }, select: { id: true, firstName: true, lastName: true, class: { select: { name: true } } } });
    const by = new Map(st.map((s) => [s.id, s]));
    return {
      text: best ? "Oxirgi 30 kunda eng yuqori o'rtacha bahoga ega o'quvchilar:" : "Oxirgi 30 kunda o'rtacha bahosi eng past o'quvchilar:",
      items: sorted.flatMap((x) => {
        const s = by.get(x.studentId);
        return s ? [{ label: fullName(s), sub: `${s.class?.name ?? ""} · o'rtacha ${x._avg.value!.toFixed(1)} (${x._count} baho)`, href: `/students/${s.id}` }] : [];
      }),
    };
  }

  if (canAdmissions && has(q, "ariza", "qabul", "lid", "lead", "voronka")) {
    const a = await db.admission.groupBy({ by: ["stage"], _count: true });
    const m = new Map(a.map((x) => [x.stage, x._count]));
    const total = a.reduce((s, x) => s + x._count, 0);
    return {
      text: `Qabulda jami ${total} ta ariza: ${ADMISSION_STAGES.filter((s) => m.get(s.key)).map((s) => `${s.label.toLowerCase()} — ${m.get(s.key)}`).join(", ")}.`,
      items: [{ label: "Qabul doskasini ochish", href: "/admissions" }],
    };
  }

  if ((!canMoney && has(q, "qarz", "to'lov", "tolov", "tushum", "moliya")) || (!canAdmissions && has(q, "ariza", "qabul"))) {
    return { text: "Bu ma'lumot faqat rahbariyat va buxgalteriya uchun ochiq.", items: [] };
  }

  // O'quvchi ismi bo'yicha qisqa ma'lumot
  const words = q.split(/\s+/).filter((w) => w.length >= 3);
  if (words.length) {
    const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
    const found = await db.student.findMany({
      where: { status: "ACTIVE", OR: words.flatMap((w) => [{ firstName: { contains: cap(w) } }, { lastName: { contains: cap(w) } }]) },
      select: { id: true, firstName: true, lastName: true, class: { select: { name: true } } },
      take: 5,
    });
    if (found.length) {
      const s = found[0];
      const since = addDays(dayStart(), -30);
      const [att, gr] = await Promise.all([
        db.attendance.groupBy({ by: ["status"], where: { studentId: s.id, date: { gte: since } }, _count: true }),
        db.grade.aggregate({ where: { studentId: s.id, date: { gte: since } }, _avg: { value: true }, _count: true }),
      ]);
      const total = att.reduce((a, x) => a + x._count, 0);
      const absent = att.find((x) => x.status === "ABSENT")?._count ?? 0;
      const parts = [
        `${fullName(s)} (${s.class?.name ?? "sinfsiz"})`,
        total ? `30 kunlik davomat ${pct(total - absent, total)}%` : "davomat belgilanmagan",
        gr._count ? `o'rtacha baho ${gr._avg.value!.toFixed(1)}` : "baho yo'q",
      ];
      if (canMoney) {
        const b = (await balances([s.id])).get(s.id) ?? 0;
        parts.push(b < 0 ? `qarzi ${money(-b)}` : "qarzi yo'q");
      }
      return {
        text: parts.join(", ") + ".",
        items: found.map((f) => ({ label: fullName(f), sub: f.class?.name ?? "", href: `/students/${f.id}` })),
      };
    }
  }

  return {
    text: "Bu savolni tushunmadim. Masalan: «kimga e'tibor kerak?», «bugun kim kelmadi?», «qarzdorlar», «bahosi past o'quvchilar» yoki o'quvchi ismini yozing.",
    items: [],
  };
}
