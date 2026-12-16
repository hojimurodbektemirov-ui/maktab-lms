import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { canManageCourse, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ASSIGNMENT_TYPES, GRADE_KINDS } from "@/lib/constants";
import { addDays, avg, dayKey, dayStart, fmtDate, fmtDateTime, fullName, toLocalInput } from "@/lib/format";
import { Badge, Card, Empty, GradePill, Notice, Tabs } from "@/components/ui";
import { Markdown } from "@/components/markdown";
import { SubmitButton } from "@/components/submit-button";
import { addLesson, addModule, addPost, createAssignment, saveGrades } from "../actions";

type SP = Promise<{ tab?: string; saved?: string; error?: string }>;

export default async function CoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER", "STUDENT"]);
  const { id } = await params;
  const sp = await searchParams;
  const course = await db.course.findUnique({
    where: { id },
    include: { class: { include: { students: { where: { status: "ACTIVE" }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] } } }, subject: true, teacher: true },
  });
  if (!course) notFound();

  let me: { id: string } | null = null;
  if (user.role === "STUDENT") {
    me = await db.student.findUnique({ where: { userId: user.id }, select: { id: true, classId: true } });
    if (!me || (me as { classId?: string | null }).classId !== course.classId) redirect("/courses");
  }
  const manage = await canManageCourse(user, id);
  const tab = sp.tab ?? "stream";
  const tabs = [
    { key: "stream", label: "Lenta", href: `/courses/${id}` },
    { key: "materials", label: "Darslar", href: `/courses/${id}?tab=materials` },
    { key: "assignments", label: "Vazifalar", href: `/courses/${id}?tab=assignments` },
    ...(user.role !== "STUDENT" ? [{ key: "journal", label: "Jurnal", href: `/courses/${id}?tab=journal` }] : []),
    { key: "people", label: "O'quvchilar", href: `/courses/${id}?tab=people` },
  ];

  return (
    <>
      <div className="mb-6 overflow-hidden rounded-xl" style={{ background: `linear-gradient(120deg, ${course.subject.color}, ${course.subject.color}cc)` }}>
        <div className="px-6 py-7 text-white">
          <p className="text-sm opacity-90">{course.class.name} sinf</p>
          <h1 className="text-3xl font-semibold">{course.subject.name}</h1>
          <p className="mt-1 text-sm opacity-90">{course.teacher.name}</p>
        </div>
      </div>
      {sp.error && <Notice tone="error">Bu kursni boshqarishga ruxsatingiz yo&apos;q.</Notice>}
      <Tabs tabs={tabs} active={tab} />
      {tab === "stream" && <Stream courseId={id} manage={manage} />}
      {tab === "materials" && <Materials courseId={id} manage={manage} />}
      {tab === "assignments" && <Assignments courseId={id} manage={manage} studentId={me?.id} />}
      {tab === "journal" && user.role !== "STUDENT" && <Journal courseId={id} manage={manage} students={course.class.students} saved={sp.saved} />}
      {tab === "people" && (
        <Card title={`${course.class.students.length} o'quvchi`} pad={false}>
          <ul className="divide-y divide-slate-100">
            {course.class.students.map((s) => (
              <li key={s.id} className="px-4 py-2.5 text-sm">
                {user.role === "STUDENT" ? fullName(s) : <Link href={`/students/${s.id}`} className="hover:underline">{fullName(s)}</Link>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

async function Stream({ courseId, manage }: { courseId: string; manage: boolean }) {
  const [posts, upcoming] = await Promise.all([
    db.coursePost.findMany({ where: { courseId }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.assignment.findMany({ where: { courseId, dueAt: { gte: new Date() } }, orderBy: { dueAt: "asc" }, take: 5 }),
  ]);
  const authors = new Map((await db.user.findMany({ where: { id: { in: posts.map((p) => p.authorId) } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card title="Yaqin muddatlar" className="lg:order-2">
        {upcoming.length === 0 ? <p className="text-sm text-slate-500">Yaqin muddatli vazifa yo&apos;q.</p> : (
          <ul className="space-y-2 text-sm">
            {upcoming.map((a) => (
              <li key={a.id}><Link href={`/assignments/${a.id}`} className="font-medium hover:underline">{a.title}</Link><p className="text-xs text-slate-500">{fmtDateTime(a.dueAt)}</p></li>
            ))}
          </ul>
        )}
      </Card>
      <div className="space-y-4 lg:col-span-2">
        {manage && (
          <Card>
            <form action={addPost} className="space-y-2">
              <input type="hidden" name="courseId" value={courseId} />
              <textarea name="body" rows={2} required placeholder="Sinfga e'lon yozing…" aria-label="E'lon" className="input" />
              <SubmitButton>Joylash</SubmitButton>
            </form>
          </Card>
        )}
        {posts.length === 0 ? <Empty title="Lentada hali hech narsa yo'q" /> : posts.map((p) => (
          <Card key={p.id}>
            <p className="text-xs text-slate-500">{authors.get(p.authorId) ?? "O'qituvchi"} · {fmtDateTime(p.createdAt)}</p>
            <p className="mt-1.5 whitespace-pre-wrap text-sm">{p.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

function youtubeEmbed(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

async function Materials({ courseId, manage }: { courseId: string; manage: boolean }) {
  const modules = await db.module.findMany({ where: { courseId }, orderBy: { position: "asc" }, include: { lessons: { orderBy: { position: "asc" } } } });
  return (
    <div className="space-y-4">
      {modules.length === 0 && <Empty title="Hali dars materiallari yo'q">{manage ? "Avval bo'lim qo'shing, keyin unga darslar qo'shing." : null}</Empty>}
      {modules.map((m) => (
        <Card key={m.id} title={m.title} pad={false}>
          <ul className="divide-y divide-slate-100">
            {m.lessons.map((l) => {
              const embed = l.videoUrl ? youtubeEmbed(l.videoUrl) : null;
              return (
                <li key={l.id}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium hover:bg-slate-50">
                      <span>{l.title}</span>
                      <span className="text-xs text-slate-400 group-open:rotate-90">›</span>
                    </summary>
                    <div className="space-y-3 px-4 pb-4">
                      <Markdown source={l.content} />
                      {embed && (
                        <div className="aspect-video max-w-2xl overflow-hidden rounded-lg">
                          <iframe src={embed} title={l.title} className="size-full" allow="encrypted-media; picture-in-picture" allowFullScreen />
                        </div>
                      )}
                      {l.videoUrl && !embed && <a href={l.videoUrl} className="text-sm text-brand-700 underline" target="_blank" rel="noreferrer">Videoni ochish</a>}
                      {l.fileUrl && <a href={l.fileUrl} className="text-sm text-brand-700 underline" target="_blank" rel="noreferrer">Faylni yuklab olish</a>}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
          {manage && (
            <details className="border-t border-slate-100">
              <summary className="cursor-pointer px-4 py-2.5 text-sm font-medium text-brand-700">+ Dars qo&apos;shish</summary>
              <form action={addLesson} className="grid gap-2 px-4 pb-4">
                <input type="hidden" name="courseId" value={courseId} />
                <input type="hidden" name="moduleId" value={m.id} />
                <input name="title" required placeholder="Mavzu nomi" aria-label="Mavzu" className="input" />
                <textarea name="content" rows={5} placeholder={"Matn (Markdown): ## sarlavha, **qalin**, 1. ro'yxat"} aria-label="Matn" className="input font-mono text-xs" />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input name="videoUrl" type="url" placeholder="YouTube havola (ixtiyoriy)" aria-label="Video" className="input" />
                  <input name="fileUrl" type="url" placeholder="Fayl havolasi: Google Drive… (ixtiyoriy)" aria-label="Fayl" className="input" />
                </div>
                <div><SubmitButton>Darsni saqlash</SubmitButton></div>
              </form>
            </details>
          )}
        </Card>
      ))}
      {manage && (
        <form action={addModule} className="flex gap-2">
          <input type="hidden" name="courseId" value={courseId} />
          <input name="title" required placeholder="Yangi bo'lim nomi, masalan: 3-bo'lim. O'nli kasrlar" aria-label="Bo'lim nomi" className="input max-w-md" />
          <SubmitButton className="btn-secondary">Bo&apos;lim qo&apos;shish</SubmitButton>
        </form>
      )}
    </div>
  );
}

async function Assignments({ courseId, manage, studentId }: { courseId: string; manage: boolean; studentId?: string }) {
  const [list, total] = await Promise.all([
    db.assignment.findMany({
      where: { courseId },
      orderBy: { dueAt: "desc" },
      include: { _count: { select: { submissions: true } }, submissions: studentId ? { where: { studentId } } : { where: { score: null }, select: { id: true } } },
    }),
    db.student.count({ where: { status: "ACTIVE", class: { courses: { some: { id: courseId } } } } }),
  ]);
  const now = new Date();
  return (
    <div className="space-y-6">
      {manage && (
        <Card title="Yangi vazifa">
          <form action={createAssignment} className="grid gap-3 sm:grid-cols-4">
            <input type="hidden" name="courseId" value={courseId} />
            <input name="title" required placeholder="Nomi" aria-label="Nomi" className="input sm:col-span-2" />
            <select name="type" aria-label="Turi" className="input">{Object.entries(ASSIGNMENT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input name="dueAt" type="datetime-local" required defaultValue={toLocalInput(new Date(addDays(dayStart(), 2).getTime() + 13 * 3600000))} aria-label="Muddat" className="input" />
            <textarea name="description" rows={3} placeholder="Topshiriq matni" aria-label="Topshiriq" className="input sm:col-span-3" />
            <div className="space-y-2">
              <label className="label" htmlFor="ms">Maks. ball</label>
              <input id="ms" name="maxScore" type="number" min={1} max={100} defaultValue={5} className="input" />
            </div>
            <div className="sm:col-span-4 flex items-center gap-3">
              <SubmitButton>Vazifa berish</SubmitButton>
              <span className="text-xs text-slate-500">O&apos;quvchilar va ota-onalarga xabar boradi. Test turida savollarni keyingi sahifada qo&apos;shasiz.</span>
            </div>
          </form>
        </Card>
      )}
      <Card pad={false}>
        {list.length === 0 ? <div className="p-4"><Empty title="Vazifalar yo'q" /></div> : (
          <ul className="divide-y divide-slate-100">
            {list.map((a) => {
              const mine = studentId ? a.submissions[0] as { score: number | null } | undefined : undefined;
              const late = a.dueAt < now;
              return (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <Link href={`/assignments/${a.id}`} className="font-medium hover:underline">{a.title}</Link>
                    <p className="text-xs text-slate-500">{ASSIGNMENT_TYPES[a.type as keyof typeof ASSIGNMENT_TYPES]} · muddat {fmtDateTime(a.dueAt)}</p>
                  </div>
                  {studentId ? (
                    mine ? (mine.score != null ? <GradePill value={mine.score} /> : <Badge className="bg-sky-100 text-sky-800">Topshirilgan</Badge>)
                      : late ? <Badge className="bg-rose-100 text-rose-800">Topshirilmagan</Badge> : <Badge className="bg-amber-100 text-amber-800">Kutilmoqda</Badge>
                  ) : (
                    <div className="flex gap-2 text-xs">
                      <Badge>{a._count.submissions}/{total} topshirdi</Badge>
                      {a.submissions.length > 0 && <Badge className="bg-amber-100 text-amber-800">{a.submissions.length} tekshirilmagan</Badge>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

async function Journal({ courseId, manage, students, saved }: { courseId: string; manage: boolean; students: { id: string; firstName: string; lastName: string }[]; saved?: string }) {
  const grades = await db.grade.findMany({ where: { courseId }, orderBy: { date: "asc" } });
  const dates = [...new Set(grades.map((g) => dayKey(g.date)))].slice(-14);
  const cell = new Map<string, number[]>();
  const all = new Map<string, number[]>();
  for (const g of grades) {
    const k = `${g.studentId}|${dayKey(g.date)}`;
    cell.set(k, [...(cell.get(k) ?? []), g.value]);
    all.set(g.studentId, [...(all.get(g.studentId) ?? []), g.value]);
  }
  return (
    <div className="space-y-6">
      {saved !== undefined && <Notice tone="success">{saved} ta baho jurnalga yozildi.</Notice>}
      <Card title="Elektron jurnal" pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-xs text-slate-500">
                <th className="sticky left-0 bg-slate-50 px-3 py-2 text-left font-semibold">O&apos;quvchi</th>
                {dates.map((d) => <th key={d} className="px-1.5 py-2 text-center font-medium">{fmtDate(new Date(d)).replace(/-.*/, "")}<br />{fmtDate(new Date(d)).replace(/^\d+-/, "").slice(0, 3)}</th>)}
                <th className="px-3 py-2 text-center font-semibold">O&apos;rt.</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id} className="border-t border-slate-100">
                  <td className="sticky left-0 whitespace-nowrap bg-white px-3 py-1.5">{fullName(s)}</td>
                  {dates.map((d) => (
                    <td key={d} className="px-1 py-1.5 text-center tabular-nums">
                      {(cell.get(`${s.id}|${d}`) ?? []).map((v, i) => (
                        <span key={i} className={`mx-px font-medium ${v >= 5 ? "text-emerald-700" : v === 4 ? "text-sky-700" : v === 3 ? "text-amber-700" : "text-rose-700"}`}>{v}</span>
                      ))}
                    </td>
                  ))}
                  <td className="px-3 py-1.5 text-center"><GradePill value={avg(all.get(s.id) ?? [])} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {manage && (
        <Card title="Baho qo'yish">
          <form action={saveGrades}>
            <input type="hidden" name="courseId" value={courseId} />
            <div className="mb-4 flex flex-wrap gap-3">
              <div><label className="label" htmlFor="gd">Sana</label><input id="gd" name="date" type="date" defaultValue={dayKey(dayStart())} className="input" /></div>
              <div>
                <label className="label" htmlFor="gk">Turi</label>
                <select id="gk" name="kind" className="input">{Object.entries(GRADE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </div>
            </div>
            <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {students.map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm">{fullName(s)}</span>
                  <select name={`g_${s.id}`} aria-label={`${fullName(s)} bahosi`} className="input w-20">
                    <option value="">—</option>
                    {[5, 4, 3, 2].map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <input name={`c_${s.id}`} placeholder="Izoh" aria-label="Izoh" className="input w-32" />
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center gap-3">
              <SubmitButton>Jurnalga yozish</SubmitButton>
              <span className="text-xs text-slate-500">Bo&apos;sh qoldirilganlar o&apos;zgarmaydi. &quot;2&quot; va chorak baholari ota-onaga darhol yuboriladi.</span>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
