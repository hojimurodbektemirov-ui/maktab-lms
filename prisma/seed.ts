// Demo ma'lumotlar. Ismlar va raqamlar namunaviy.
// Ishga tushirish: npm run db:reset
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

// Deterministik tasodifiy sonlar (har safar bir xil demo)
let seed = 42;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
const int = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min;

const TZ = 5 * 3600 * 1000;
const today = (() => {
  const l = new Date(Date.now() + TZ);
  return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate()));
})();
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);
// Vazifa muddati: Toshkent vaqti bilan 18:00
const due = (n: number) => new Date(addDays(today, n).getTime() + 13 * 3600000);
const wd = (d: Date) => (d.getUTCDay() === 0 ? 7 : d.getUTCDay());
const schoolDays = (count: number) => {
  const out: Date[] = [];
  let d = today;
  while (out.length < count) {
    if (wd(d) <= 6) out.push(d);
    d = addDays(d, -1);
  }
  return out.reverse();
};

const BOYS = ["Jasur", "Bekzod", "Sardor", "Javohir", "Otabek", "Diyorbek", "Asadbek", "Abdulloh", "Muhammadali", "Shohruh", "Islom", "Umar", "Temur", "Azizbek", "Sanjar", "Ibrohim", "Doniyor", "Akmal"];
const GIRLS = ["Madina", "Sevara", "Malika", "Zarina", "Nilufar", "Shahzoda", "Mohinur", "Dilnoza", "Gulnoza", "Sabina", "Asal", "Robiya", "Oysha", "Fotima", "Mubina", "Lobar", "Kamola", "Durdona"];
const SURNAMES = ["Karimov", "Rahimov", "Toshmatov", "Yusupov", "Abdullayev", "Ismoilov", "Qodirov", "Nazarov", "Saidov", "Ergashev", "Mirzayev", "Xolmatov", "Sultonov", "Hasanov", "Aliyev", "Normatov", "Jo'rayev", "Usmonov"];
const fem = (s: string) => (s.endsWith("ov") || s.endsWith("ev") ? `${s}a` : s);

const SUBJECTS = [
  { name: "Matematika", color: "#2563eb", perWeek: 5 },
  { name: "Ona tili", color: "#16a34a", perWeek: 3 },
  { name: "Ingliz tili", color: "#dc2626", perWeek: 4 },
  { name: "Rus tili", color: "#9333ea", perWeek: 2 },
  { name: "Fizika", color: "#0891b2", perWeek: 2 },
  { name: "Kimyo", color: "#ca8a04", perWeek: 2 },
  { name: "Biologiya", color: "#65a30d", perWeek: 2 },
  { name: "Tarix", color: "#b45309", perWeek: 2 },
  { name: "Informatika", color: "#4f46e5", perWeek: 2 },
  { name: "Adabiyot", color: "#db2777", perWeek: 2 },
  { name: "Jismoniy tarbiya", color: "#475569", perWeek: 2 },
];

// [ism, fanlar]
const TEACHERS: [string, string[]][] = [
  ["Dilshod Karimov", ["Matematika"]],
  ["Nodira Yusupova", ["Matematika", "Informatika"]],
  ["Gulchehra Rahimova", ["Ona tili", "Adabiyot"]],
  ["Feruza Saidova", ["Ona tili", "Adabiyot"]],
  ["Aziza Nazarova", ["Ingliz tili"]],
  ["Jamshid Ergashev", ["Ingliz tili"]],
  ["Svetlana Petrova", ["Rus tili"]],
  ["Bahodir Qodirov", ["Fizika", "Matematika"]],
  ["Lola Ismoilova", ["Kimyo", "Biologiya"]],
  ["Rustam Xolmatov", ["Tarix"]],
  ["Sherzod Mirzayev", ["Informatika", "Fizika"]],
  ["Anvar Sultonov", ["Jismoniy tarbiya"]],
  ["Munisa Hasanova", ["Biologiya", "Kimyo"]],
];

const CLASSES = [
  { name: "5-A", grade: 5, room: "201" },
  { name: "5-B", grade: 5, room: "202" },
  { name: "6-A", grade: 6, room: "203" },
  { name: "7-A", grade: 7, room: "301" },
  { name: "8-A", grade: 8, room: "302" },
  { name: "9-A", grade: 9, room: "303" },
];

async function main() {
  console.log("Tozalanmoqda...");
  // Bog'liqlik tartibida o'chirish
  await db.notification.deleteMany();
  await db.announcement.deleteMany();
  await db.admissionEvent.deleteMany();
  await db.admission.deleteMany();
  await db.clickTransaction.deleteMany();
  await db.paymeTransaction.deleteMany();
  await db.payment.deleteMany();
  await db.charge.deleteMany();
  await db.substitution.deleteMany();
  await db.teacherAbsence.deleteMany();
  await db.attendance.deleteMany();
  await db.grade.deleteMany();
  await db.submission.deleteMany();
  await db.quizQuestion.deleteMany();
  await db.assignment.deleteMany();
  await db.lesson.deleteMany();
  await db.module.deleteMany();
  await db.coursePost.deleteMany();
  await db.scheduleSlot.deleteMany();
  await db.course.deleteMany();
  await db.parentLink.deleteMany();
  await db.student.deleteMany();
  await db.teacherSubject.deleteMany();
  await db.classGroup.deleteMany();
  await db.subject.deleteMany();
  await db.term.deleteMany();
  await db.academicYear.deleteMany();
  await db.user.deleteMany();

  const hash = await bcrypt.hash("demo1234", 10);
  let phoneN = 1;
  const phone = () => `+99890${1000000 + phoneN++}`;

  // ── Rahbariyat
  const director = await db.user.create({ data: { name: "Shavkat Abdullayev", phone: "+998901000001", passwordHash: hash, role: "DIRECTOR" } });
  phoneN = 2;
  await db.user.create({ data: { name: "Kamola Toshmatova", phone: phone(), passwordHash: hash, role: "ADMIN" } });
  await db.user.create({ data: { name: "Zuhra Normatova", phone: phone(), passwordHash: hash, role: "ACCOUNTANT" } });

  // ── O'quv yili
  const year = await db.academicYear.create({
    data: { name: "2026-2027", startDate: new Date("2026-09-02"), endDate: new Date("2027-05-25"), current: true },
  });
  for (const [name, s, e] of [
    ["1-chorak", "2026-09-02", "2026-11-01"],
    ["2-chorak", "2026-11-10", "2026-12-28"],
    ["3-chorak", "2027-01-12", "2027-03-20"],
    ["4-chorak", "2027-03-30", "2027-05-25"],
  ]) {
    await db.term.create({ data: { name, startDate: new Date(s), endDate: new Date(e), yearId: year.id } });
  }

  // ── Fanlar
  const subjects = new Map<string, { id: string; perWeek: number }>();
  for (const s of SUBJECTS) {
    const row = await db.subject.create({ data: { name: s.name, color: s.color } });
    subjects.set(s.name, { id: row.id, perWeek: s.perWeek });
  }

  // ── O'qituvchilar (telefonlar +998901000010 dan)
  phoneN = 10;
  const teachers: { id: string; name: string; subjects: string[] }[] = [];
  for (const [name, subs] of TEACHERS) {
    const u = await db.user.create({
      data: {
        name,
        phone: phone(),
        passwordHash: hash,
        role: "TEACHER",
        teacherSubjects: { create: subs.map((s) => ({ subjectId: subjects.get(s)!.id })) },
      },
    });
    teachers.push({ id: u.id, name, subjects: subs });
  }

  // ── Sinflar
  const classes: { id: string; name: string; grade: number }[] = [];
  for (const [i, c] of CLASSES.entries()) {
    const row = await db.classGroup.create({ data: { ...c, homeroomId: teachers[i].id } });
    classes.push({ id: row.id, name: c.name, grade: c.grade });
  }

  // ── Kurslar (sinf × fan) — o'qituvchini yuklama bo'yicha muvozanatlash
  const load = new Map<string, number>();
  const courses: { id: string; classId: string; subject: string; teacherId: string; perWeek: number }[] = [];
  for (const c of classes) {
    for (const s of SUBJECTS) {
      if (c.grade < 7 && (s.name === "Kimyo" || s.name === "Fizika")) continue;
      const cands = teachers.filter((t) => t.subjects.includes(s.name));
      cands.sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0));
      const t = cands[0];
      load.set(t.id, (load.get(t.id) ?? 0) + s.perWeek);
      const row = await db.course.create({
        data: {
          classId: c.id,
          subjectId: subjects.get(s.name)!.id,
          teacherId: t.id,
          description: `${c.name} sinfi uchun ${s.name} kursi. Davlat ta'lim standarti asosida.`,
        },
      });
      courses.push({ id: row.id, classId: c.id, subject: s.name, teacherId: t.id, perWeek: s.perWeek });
    }
  }

  // ── Dars jadvali: ochko'z algoritm, o'qituvchi to'qnashuvisiz
  const teacherBusy = new Set<string>(); // `${teacherId}-${day}-${period}`
  for (const c of classes) {
    const classBusy = new Set<string>();
    const cc = courses.filter((x) => x.classId === c.id);
    const queue: typeof cc = [];
    for (const x of cc) for (let i = 0; i < x.perWeek; i++) queue.push(x);
    queue.sort(() => rnd() - 0.5);
    for (const x of queue) {
      let placed = false;
      for (let attempt = 0; attempt < 200 && !placed; attempt++) {
        const day = int(1, 6);
        const period = int(1, day === 6 ? 4 : 6);
        const tk = `${x.teacherId}-${day}-${period}`;
        const ck = `${day}-${period}`;
        if (teacherBusy.has(tk) || classBusy.has(ck)) continue;
        // bir kunda bir fandan ko'pi bilan 2 soat
        const sameDay = [...classBusy].filter((k) => k.startsWith(`${day}-`) && k.endsWith(`#${x.id}`)).length;
        if (sameDay >= 2) continue;
        try {
          await db.scheduleSlot.create({ data: { courseId: x.id, dayOfWeek: day, period, room: CLASSES.find((k) => k.name === c.name)?.room } });
        } catch {
          continue;
        }
        teacherBusy.add(tk);
        classBusy.add(ck);
        classBusy.add(`${day}-${period}#${x.id}`);
        placed = true;
      }
    }
  }

  // ── O'quvchilar va ota-onalar (ota-ona telefonlari +998901000100 dan)
  phoneN = 100;
  const students: { id: string; classId: string; first: string }[] = [];
  const FEES: Record<number, number> = { 5: 2_500_000, 6: 2_500_000, 7: 2_800_000, 8: 2_800_000, 9: 3_000_000 };
  let firstParentPhone = "";
  let firstStudentUserPhone = "";
  for (const c of classes) {
    const size = int(16, 20);
    for (let i = 0; i < size; i++) {
      const girl = rnd() < 0.5;
      const first = girl ? pick(GIRLS) : pick(BOYS);
      const surname = pick(SURNAMES);
      const last = girl ? fem(surname) : surname;
      const discount = rnd() < 0.12 ? pick([10, 20, 50]) : 0;
      const parentPhone = phone();
      if (!firstParentPhone) firstParentPhone = parentPhone;
      const parent = await db.user.create({
        data: {
          name: `${pick(BOYS)} ${surname}`,
          phone: parentPhone,
          passwordHash: hash,
          role: "PARENT",
        },
      });
      // O'quvchi uchun ham kirish (5-A dagi birinchi o'quvchi demo uchun)
      let userId: string | undefined;
      if (students.length === 0) {
        firstStudentUserPhone = "+998901000099";
        const su = await db.user.create({ data: { name: `${first} ${last}`, phone: firstStudentUserPhone, passwordHash: hash, role: "STUDENT" } });
        userId = su.id;
      }
      const s = await db.student.create({
        data: {
          firstName: first,
          lastName: last,
          gender: girl ? "F" : "M",
          birthDate: new Date(Date.UTC(2026 - c.grade - 6, int(0, 11), int(1, 28))),
          classId: c.id,
          monthlyFee: FEES[c.grade],
          discount,
          userId,
          enrolledAt: new Date("2026-09-01"),
          parents: { create: { parentId: parent.id, relation: rnd() < 0.6 ? "Ona" : "Ota" } },
        },
      });
      students.push({ id: s.id, classId: c.id, first });
    }
  }

  // ── Moliya: sentabr–dekabr hisoblari va to'lovlar
  const periods = ["2026-09", "2026-10", "2026-11", "2026-12"];
  const MONTH = ["", "", "", "", "", "", "", "", "", "sentabr", "oktabr", "noyabr", "dekabr"];
  const allStudents = await db.student.findMany();
  for (const s of allStudents) {
    const fee = Math.round((s.monthlyFee * (100 - s.discount)) / 100);
    const behaviour = rnd(); // 0.75+ — qarzdorlar
    for (const [pi, p] of periods.entries()) {
      const [y, m] = p.split("-").map(Number);
      await db.charge.create({
        data: { studentId: s.id, amount: fee, period: p, description: `Oylik to'lov: ${MONTH[m]} ${y}`, dueDate: new Date(Date.UTC(y, m - 1, 10)) },
      });
      const paysThis = behaviour < 0.75 ? true : behaviour < 0.9 ? pi < 3 : pi < 2;
      if (paysThis && !(p === "2026-12" && rnd() < 0.35)) {
        const paidAt = new Date(Date.UTC(y, m - 1, int(1, 12), int(4, 12), int(0, 59)));
        await db.payment.create({
          data: {
            studentId: s.id,
            amount: fee,
            method: pick(["CASH", "CLICK", "PAYME", "PAYME", "CLICK", "CARD", "TRANSFER"]),
            status: "PAID",
            createdAt: paidAt,
            paidAt,
          },
        });
      }
    }
  }

  // ── Davomat (oxirgi 20 o'quv kuni) va baholar
  const days = schoolDays(20);
  const att: { studentId: string; date: Date; status: string; markedById: string }[] = [];
  for (const s of students) {
    const prone = rnd() < 0.1;
    for (const d of days) {
      const r = rnd();
      const status = r < (prone ? 0.15 : 0.03) ? "ABSENT" : r < (prone ? 0.22 : 0.06) ? "LATE" : r < 0.075 ? "EXCUSED" : "PRESENT";
      att.push({ studentId: s.id, date: d, status, markedById: teachers[0].id });
    }
  }
  // Bugungi davomat faqat bir nechta sinf uchun belgilangan (realistik)
  const todayKey = today.getTime();
  const markedToday = new Set(classes.slice(0, 4).map((c) => c.id));
  await db.attendance.createMany({
    data: att.filter((a) => a.date.getTime() !== todayKey || markedToday.has(students.find((s) => s.id === a.studentId)!.classId)),
  });

  const grades: { courseId: string; studentId: string; teacherId: string; value: number; kind: string; date: Date }[] = [];
  for (const course of courses) {
    const cls = students.filter((s) => s.classId === course.classId);
    const ability = new Map(cls.map((s) => [s.id, 3 + rnd() * 2]));
    for (const d of days.filter((_, i) => i % 3 === 0)) {
      for (const s of cls) {
        if (rnd() < 0.55) continue;
        const v = Math.max(2, Math.min(5, Math.round(ability.get(s.id)! + (rnd() - 0.5) * 1.6)));
        grades.push({ courseId: course.id, studentId: s.id, teacherId: course.teacherId, value: v, kind: pick(["DAILY", "DAILY", "HOMEWORK", "TEST"]), date: d });
      }
    }
  }
  await db.grade.createMany({ data: grades });

  // ── LMS kontent: 5-A matematika va ingliz tili
  const c5a = classes[0];
  const math5a = courses.find((x) => x.classId === c5a.id && x.subject === "Matematika")!;
  const eng5a = courses.find((x) => x.classId === c5a.id && x.subject === "Ingliz tili")!;

  const m1 = await db.module.create({ data: { courseId: math5a.id, title: "1-bo'lim. Natural sonlar", position: 1 } });
  const m2 = await db.module.create({ data: { courseId: math5a.id, title: "2-bo'lim. Kasrlar", position: 2 } });
  await db.lesson.createMany({
    data: [
      { moduleId: m1.id, position: 1, title: "Natural sonlarni yozish va o'qish", content: "## Maqsad\nKo'p xonali sonlarni to'g'ri o'qish va yozish.\n\n**Sinf xonalari:** birlar, minglar, millionlar.\n\n### Misol\n`1 245 078` — bir million ikki yuz qirq besh ming yetmish sakkiz.\n\n### Mashq\n1. 305 040 sonini so'z bilan yozing.\n2. Eng katta olti xonali sonni yozing." },
      { moduleId: m1.id, position: 2, title: "Qo'shish va ayirish xossalari", content: "## O'rin almashtirish qonuni\na + b = b + a\n\n## Guruhlash qonuni\n(a + b) + c = a + (b + c)\n\nBu qonunlar hisoblashni tezlashtiradi: 37 + 48 + 63 = (37 + 63) + 48 = 148.", videoUrl: "https://www.youtube.com/watch?v=mAvuom42NyY" },
      { moduleId: m2.id, position: 1, title: "Oddiy kasrlar", content: "## Kasr nima?\nButunning teng bo'laklari. **Surat** — olingan bo'laklar, **maxraj** — jami bo'laklar.\n\n3/4 — butunni 4 ga bo'lib, 3 bo'lagini olish." },
    ],
  });
  const hw = await db.assignment.create({
    data: {
      courseId: math5a.id,
      title: "Uy vazifasi: 112–118-misollar",
      description: "Darslikdagi 112–118-misollarni yeching. Yechimni daftarga yozib, rasmini yuklang yoki javoblarni matn sifatida yozing.",
      type: "HOMEWORK",
      dueAt: due(2),
      maxScore: 5,
    },
  });
  const quiz = await db.assignment.create({
    data: {
      courseId: math5a.id,
      title: "Test: Natural sonlar",
      description: "5 ta savol, har biri 1 ball. Javob yuborilgach natija darhol chiqadi.",
      type: "QUIZ",
      dueAt: due(5),
      maxScore: 5,
      questions: {
        create: [
          { position: 1, text: "37 + 48 + 63 = ?", options: JSON.stringify(["138", "148", "158", "168"]), correctIndex: 1 },
          { position: 2, text: "Eng kichik to'rt xonali son qaysi?", options: JSON.stringify(["999", "1000", "1001", "1111"]), correctIndex: 1 },
          { position: 3, text: "25 × 4 = ?", options: JSON.stringify(["90", "100", "110", "125"]), correctIndex: 1 },
          { position: 4, text: "1 000 000 da nechta nol bor?", options: JSON.stringify(["5", "6", "7", "3"]), correctIndex: 1 },
          { position: 5, text: "144 : 12 = ?", options: JSON.stringify(["11", "12", "13", "14"]), correctIndex: 1 },
        ],
      },
    },
  });
  const past = await db.assignment.create({
    data: { courseId: math5a.id, title: "Uy vazifasi: 98–104-misollar", description: "Natural sonlarni taqqoslash.", type: "HOMEWORK", dueAt: due(-3), maxScore: 5 },
  });
  const cls5a = students.filter((s) => s.classId === c5a.id);
  for (const s of cls5a) {
    if (rnd() < 0.8) {
      const graded = rnd() < 0.7;
      await db.submission.create({
        data: {
          assignmentId: past.id,
          studentId: s.id,
          text: "Barcha misollar yechildi.",
          submittedAt: addDays(today, -4),
          score: graded ? int(3, 5) : null,
          feedback: graded ? pick(["Barakalla!", "Yaxshi, 102-misolni qayta ko'ring.", "Toza ishlangan."]) : null,
          gradedAt: graded ? addDays(today, -2) : null,
        },
      });
    }
  }
  void hw;
  void quiz;
  await db.assignment.create({
    data: { courseId: eng5a.id, title: "Essay: My Family", description: "Write 80–100 words about your family. Use Present Simple.", type: "PROJECT", dueAt: due(4), maxScore: 5 },
  });
  await db.coursePost.create({ data: { courseId: math5a.id, authorId: math5a.teacherId, body: "Ertaga nazorat ishi bo'ladi: natural sonlar va ular ustida amallar. Chizg'ich olib keling." } });

  // ── Bugun kelmagan o'qituvchi (o'rinbosar topish demosi)
  const absentTeacher = teachers[0];
  await db.teacherAbsence.create({ data: { teacherId: absentTeacher.id, date: today, reason: "Kasal" } });

  // ── Qabul (CRM)
  const stages = ["NEW", "NEW", "NEW", "CONTACTED", "CONTACTED", "TEST_SCHEDULED", "TEST_SCHEDULED", "TESTED", "TESTED", "ACCEPTED", "CONTRACT", "ENROLLED", "ENROLLED", "REJECTED"];
  for (const [i, stage] of stages.entries()) {
    const girl = rnd() < 0.5;
    const surname = pick(SURNAMES);
    const a = await db.admission.create({
      data: {
        childName: `${girl ? pick(GIRLS) : pick(BOYS)} ${girl ? fem(surname) : surname}`,
        birthYear: int(2014, 2020),
        desiredGrade: int(1, 9),
        parentName: `${pick(BOYS)} ${surname}`,
        phone: `+99893${String(int(1000000, 9999999))}`,
        source: pick(["Instagram", "Telegram", "Tanish tavsiyasi", "Sayt", "Banner"]),
        stage,
        testDate: ["TEST_SCHEDULED", "TESTED", "ACCEPTED", "CONTRACT", "ENROLLED"].includes(stage) ? new Date(addDays(today, stage === "TEST_SCHEDULED" ? int(1, 5) : -int(3, 20)).getTime() + 5 * 3600000) : null,
        testScore: ["TESTED", "ACCEPTED", "CONTRACT", "ENROLLED", "REJECTED"].includes(stage) ? int(45, 98) : null,
        createdAt: addDays(today, -int(1, 40) - i),
      },
    });
    await db.admissionEvent.create({ data: { admissionId: a.id, toStage: "NEW", byName: "Sayt formasi", note: "Ariza qoldirildi" } });
    if (stage !== "NEW") await db.admissionEvent.create({ data: { admissionId: a.id, fromStage: "NEW", toStage: stage, byName: "Kamola Toshmatova" } });
  }

  // ── E'lonlar
  await db.announcement.createMany({
    data: [
      { title: "Ota-onalar majlisi", body: "20-dekabr, shanba kuni soat 10:00 da maktab majlislar zalida 2-chorak yakunlari bo'yicha umumiy ota-onalar majlisi bo'lib o'tadi.", audience: "PARENTS", authorId: director.id, createdAt: addDays(today, -1) },
      { title: "Yangi yil tadbiri", body: "27-dekabr kuni barcha sinflar uchun Yangi yil bayrami. Dasturda konsert va sovg'alar.", audience: "ALL", authorId: director.id, createdAt: addDays(today, -3) },
      { title: "Pedagogik kengash", body: "Juma kuni 15:00 da 2-chorak baholarini yakunlash bo'yicha pedkengash.", audience: "TEACHERS", authorId: director.id, createdAt: addDays(today, -2) },
    ],
  });

  const counts = {
    students: await db.student.count(),
    teachers: teachers.length,
    courses: courses.length,
    slots: await db.scheduleSlot.count(),
    grades: grades.length,
  };
  console.log("Tayyor:", counts);
  console.log("\nDemo kirish (parol: demo1234):");
  console.log("  Direktor:     +998901000001");
  console.log("  Administrator:+998901000002");
  console.log("  Buxgalter:    +998901000003");
  console.log(`  O'qituvchi:   +998901000010 (${teachers[0].name}), +998901000011`);
  console.log(`  Ota-ona:      ${firstParentPhone}`);
  console.log(`  O'quvchi:     ${firstStudentUserPhone}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
