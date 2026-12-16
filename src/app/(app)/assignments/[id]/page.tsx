import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { canManageCourse, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ASSIGNMENT_TYPES } from "@/lib/constants";
import { fmtDateTime, fullName } from "@/lib/format";
import { Badge, Card, Empty, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { addQuestion, deleteQuestion, gradeSubmission, submitWork } from "../actions";

type SP = Promise<{ edit?: string; submitted?: string; error?: string }>;

export default async function AssignmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const user = await requireUser(["DIRECTOR", "ADMIN", "TEACHER", "STUDENT"]);
  const { id } = await params;
  const sp = await searchParams;
  const a = await db.assignment.findUnique({
    where: { id },
    include: { course: { include: { subject: true, class: true, teacher: true } }, questions: { orderBy: { position: "asc" } } },
  });
  if (!a) notFound();
  const manage = user.role !== "STUDENT" && (await canManageCourse(user, a.courseId));
  const overdue = a.dueAt < new Date();
  const isQuiz = a.type === "QUIZ";

  const header = (
    <PageHeader
      title={a.title}
      subtitle={<>{a.course.class.name} · {a.course.subject.name} · {ASSIGNMENT_TYPES[a.type as keyof typeof ASSIGNMENT_TYPES]} · muddat {fmtDateTime(a.dueAt)} {overdue && <Badge className="ml-1 bg-slate-200">Muddat o&apos;tgan</Badge>}</>}
      actions={<Link href={`/courses/${a.courseId}?tab=assignments`} className="btn-secondary">← Kurs</Link>}
    />
  );

  // ───────── O'quvchi ko'rinishi
  if (user.role === "STUDENT") {
    const st = await db.student.findUnique({ where: { userId: user.id } });
    if (!st || st.classId !== a.course.classId) redirect("/student");
    const sub = await db.submission.findUnique({ where: { assignmentId_studentId: { assignmentId: id, studentId: st.id } } });
    const answers: Record<string, number> = sub?.answers ? JSON.parse(sub.answers) : {};
    return (
      <>
        {header}
        {sp.submitted && <Notice tone="success">Topshirildi{isQuiz && sub ? `: ${sub.score}/${a.maxScore} ball` : ". O'qituvchi tekshiradi."}</Notice>}
        {sp.error && <Notice tone="error">Javob yoki havola kiriting.</Notice>}
        <Card className="mb-6"><p className="whitespace-pre-wrap text-sm">{a.description}</p></Card>
        {isQuiz ? (
          sub ? (
            <Card title={`Natija: ${sub.score}/${a.maxScore}`}>
              <ol className="space-y-4">
                {a.questions.map((q, i) => {
                  const opts: string[] = JSON.parse(q.options);
                  return (
                    <li key={q.id}>
                      <p className="text-sm font-medium">{i + 1}. {q.text}</p>
                      <ul className="mt-1.5 space-y-1">
                        {opts.map((o, oi) => (
                          <li key={oi} className={`rounded px-2 py-1 text-sm ${oi === q.correctIndex ? "bg-emerald-50 text-emerald-800" : answers[q.id] === oi ? "bg-rose-50 text-rose-800" : "text-slate-600"}`}>
                            {o} {oi === q.correctIndex ? "✓" : answers[q.id] === oi ? "✗" : ""}
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            </Card>
          ) : overdue ? <Empty title="Test muddati o'tgan" /> : (
            <Card title={`${a.questions.length} ta savol`}>
              <form action={submitWork} className="space-y-5">
                <input type="hidden" name="assignmentId" value={a.id} />
                {a.questions.map((q, i) => {
                  const opts: string[] = JSON.parse(q.options);
                  return (
                    <fieldset key={q.id}>
                      <legend className="text-sm font-medium">{i + 1}. {q.text} <span className="text-xs font-normal text-slate-400">({q.points} ball)</span></legend>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {opts.map((o, oi) => (
                          <label key={oi} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                            <input type="radio" name={`q_${q.id}`} value={oi} required /> {o}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
                <SubmitButton pendingText="Tekshirilmoqda…">Javoblarni yuborish</SubmitButton>
                <p className="text-xs text-slate-500">Test faqat bir marta topshiriladi.</p>
              </form>
            </Card>
          )
        ) : (
          <Card title={sub ? (sub.score != null ? `Baho: ${sub.score}/${a.maxScore}` : "Topshirilgan, tekshirilmoqda") : "Javobingiz"}>
            {sub?.feedback && <Notice tone="info">O&apos;qituvchi izohi: {sub.feedback}</Notice>}
            <form action={submitWork} className="space-y-3">
              <input type="hidden" name="assignmentId" value={a.id} />
              <div><label className="label" htmlFor="tx">Javob matni</label><textarea id="tx" name="text" rows={6} defaultValue={sub?.text ?? ""} className="input" /></div>
              <div><label className="label" htmlFor="fu">Fayl yoki rasm havolasi (Google Drive, Telegram…)</label><input id="fu" name="fileUrl" type="url" defaultValue={sub?.fileUrl ?? ""} className="input" /></div>
              <SubmitButton>{sub ? "Qayta topshirish" : "Topshirish"}</SubmitButton>
              {overdue && <p className="text-xs text-amber-700">Muddat o&apos;tgan: kech topshirilgan deb belgilanadi.</p>}
            </form>
          </Card>
        )}
      </>
    );
  }

  // ───────── O'qituvchi / rahbariyat ko'rinishi
  const [students, subs] = await Promise.all([
    db.student.findMany({ where: { classId: a.course.classId, status: "ACTIVE" }, orderBy: [{ lastName: "asc" }] }),
    db.submission.findMany({ where: { assignmentId: id } }),
  ]);
  const byStudent = new Map(subs.map((s) => [s.studentId, s]));

  return (
    <>
      {header}
      {sp.error && <Notice tone="error">Ball 0 dan {a.maxScore} gacha bo&apos;lishi kerak.</Notice>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <Card title="Topshiriq"><p className="whitespace-pre-wrap text-sm">{a.description || "—"}</p><p className="mt-3 text-xs text-slate-500">Maks. ball: {a.maxScore}</p></Card>
          {isQuiz && (
            <Card title={`Savollar (${a.questions.length})`}>
              <ol className="space-y-3 text-sm">
                {a.questions.map((q, i) => {
                  const opts: string[] = JSON.parse(q.options);
                  return (
                    <li key={q.id} className="rounded-lg border border-slate-100 p-2">
                      <div className="flex justify-between gap-2">
                        <p className="font-medium">{i + 1}. {q.text}</p>
                        {manage && (
                          <form action={deleteQuestion}>
                            <input type="hidden" name="assignmentId" value={a.id} />
                            <input type="hidden" name="questionId" value={q.id} />
                            <button className="text-xs text-slate-400 hover:text-rose-600" aria-label="Savolni o'chirish">✕</button>
                          </form>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">{opts.map((o, oi) => (oi === q.correctIndex ? `✓ ${o}` : o)).join(" · ")}</p>
                    </li>
                  );
                })}
              </ol>
              {manage && (
                <form action={addQuestion} className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                  <input type="hidden" name="assignmentId" value={a.id} />
                  <input name="text" required placeholder="Savol matni" aria-label="Savol" className="input" />
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input type="radio" name="correct" value={i - 1} defaultChecked={i === 1} aria-label={`${i}-variant to'g'ri`} />
                      <input name={`o${i}`} placeholder={`${i}-variant${i <= 2 ? "" : " (ixtiyoriy)"}`} required={i <= 2} aria-label={`${i}-variant`} className="input" />
                    </div>
                  ))}
                  <p className="text-xs text-slate-500">To&apos;g&apos;ri javob yonidagi doirachani belgilang.</p>
                  <SubmitButton className="btn-secondary">Savol qo&apos;shish</SubmitButton>
                </form>
              )}
            </Card>
          )}
        </div>
        <Card title={`Topshirganlar: ${subs.length}/${students.length}`} pad={false} className="lg:col-span-2">
          <ul className="divide-y divide-slate-100">
            {students.map((s) => {
              const sub = byStudent.get(s.id);
              return (
                <li key={s.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">{fullName(s)}</p>
                    {!sub ? <Badge className={overdue ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-500"}>Topshirmagan</Badge>
                      : sub.score != null ? <Badge className="bg-emerald-100 text-emerald-800">{sub.score}/{a.maxScore}</Badge>
                      : <Badge className="bg-amber-100 text-amber-800">Tekshirish kerak</Badge>}
                  </div>
                  {sub && !isQuiz && (
                    <div className="mt-2 space-y-2">
                      {sub.text && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-2 text-sm">{sub.text}</p>}
                      {sub.fileUrl && <a href={sub.fileUrl} target="_blank" rel="noreferrer" className="text-sm text-brand-700 underline">Biriktirilgan fayl</a>}
                      <p className="text-xs text-slate-500">Topshirildi: {fmtDateTime(sub.submittedAt)}{sub.submittedAt > a.dueAt ? " · kech" : ""}</p>
                      {manage && (
                        <form action={gradeSubmission} className="flex flex-wrap items-center gap-2">
                          <input type="hidden" name="assignmentId" value={a.id} />
                          <input type="hidden" name="submissionId" value={sub.id} />
                          <input name="score" type="number" min={0} max={a.maxScore} step="0.5" required defaultValue={sub.score ?? ""} aria-label="Ball" className="input w-20" />
                          <input name="feedback" defaultValue={sub.feedback ?? ""} placeholder="Izoh" aria-label="Izoh" className="input flex-1" />
                          <label className="flex items-center gap-1.5 text-xs text-slate-600"><input type="checkbox" name="toJournal" defaultChecked={sub.score == null} /> Jurnalga</label>
                          <SubmitButton className="btn-primary btn-sm">Baholash</SubmitButton>
                        </form>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}
