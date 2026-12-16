import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ADMISSION_STAGES, MANAGERS } from "@/lib/constants";
import { fmtDate, fmtDateTime, toLocalInput } from "@/lib/format";
import { Card, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { createAdmission, enrollFromAdmission, moveAdmission } from "./actions";

export const metadata = { title: "Qabul" };

const label = (k: string | null) => ADMISSION_STAGES.find((s) => s.key === k)?.label ?? k ?? "";

export default async function AdmissionsPage({ searchParams }: { searchParams: Promise<{ open?: string; new?: string }> }) {
  await requireUser(MANAGERS);
  const sp = await searchParams;
  const list = await db.admission.findMany({ orderBy: { updatedAt: "desc" }, include: { events: { orderBy: { createdAt: "desc" } } } });
  const conv = list.length ? Math.round((list.filter((a) => a.stage === "ENROLLED").length / list.length) * 100) : 0;

  return (
    <>
      <PageHeader
        title="Qabul"
        subtitle={`${list.length} ta ariza · konversiya ${conv}% · ochiq forma: /apply`}
        actions={<a href="/admissions?new=1" className="btn-primary">Ariza qo&apos;shish</a>}
      />
      {sp.new && (
        <Card title="Yangi ariza" className="mb-6">
          <form action={createAdmission} className="grid gap-3 sm:grid-cols-4">
            <input name="childName" required placeholder="Farzand F.I.Sh." aria-label="Farzand" className="input sm:col-span-2" />
            <input name="desiredGrade" type="number" min={0} max={11} required placeholder="Sinf" aria-label="Sinf" className="input" />
            <input name="birthYear" type="number" min={2005} max={2025} placeholder="Tug'ilgan yil" aria-label="Tug'ilgan yil" className="input" />
            <input name="parentName" required placeholder="Ota-ona F.I.Sh." aria-label="Ota-ona" className="input sm:col-span-2" />
            <input name="phone" type="tel" required placeholder="+998…" aria-label="Telefon" className="input" />
            <select name="source" aria-label="Manba" className="input">{["Instagram", "Telegram", "Tanish tavsiyasi", "Sayt", "Banner", "Boshqa"].map((s) => <option key={s}>{s}</option>)}</select>
            <input name="notes" placeholder="Izoh" aria-label="Izoh" className="input sm:col-span-3" />
            <SubmitButton>Saqlash</SubmitButton>
          </form>
        </Card>
      )}
      <div className="-mx-4 overflow-x-auto px-4 pb-4">
        <div className="flex min-w-max gap-3">
          {ADMISSION_STAGES.map((st) => {
            const items = list.filter((a) => a.stage === st.key);
            return (
              <section key={st.key} className={`w-72 shrink-0 rounded-xl ${st.color} p-2`} aria-label={st.label}>
                <h2 className="flex items-center justify-between px-2 py-1.5 text-sm font-semibold text-slate-700">
                  {st.label} <span className="rounded-full bg-white px-2 text-xs tabular-nums">{items.length}</span>
                </h2>
                <ul className="space-y-2">
                  {items.map((a) => (
                    <li key={a.id} className="card p-3">
                      <details open={sp.open === a.id}>
                        <summary className="cursor-pointer list-none">
                          <p className="text-sm font-medium text-ink">{a.childName}</p>
                          <p className="text-xs text-slate-500">{a.desiredGrade}-sinf · {a.parentName}</p>
                          <p className="mt-1 flex flex-wrap gap-1 text-xs text-slate-500">
                            {a.source && <span className="badge bg-slate-100">{a.source}</span>}
                            {a.testScore != null && <span className="badge bg-violet-100 text-violet-800">Test: {a.testScore}</span>}
                            {a.testDate && a.stage === "TEST_SCHEDULED" && <span className="badge bg-indigo-100 text-indigo-800">{fmtDateTime(a.testDate)}</span>}
                          </p>
                        </summary>
                        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                          <a href={`tel:${a.phone}`} className="block text-sm text-brand-700 tabular-nums">{a.phone}</a>
                          {a.notes && <p className="text-xs text-slate-600">{a.notes}</p>}
                          <form action={moveAdmission} className="space-y-2">
                            <input type="hidden" name="id" value={a.id} />
                            <select name="stage" defaultValue={a.stage} aria-label="Bosqich" className="input">
                              {ADMISSION_STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                            </select>
                            <div className="grid grid-cols-2 gap-2">
                              <input name="testDate" type="datetime-local" defaultValue={a.testDate ? toLocalInput(a.testDate) : ""} aria-label="Test sanasi" className="input text-xs" />
                              <input name="testScore" type="number" min={0} max={100} defaultValue={a.testScore ?? ""} placeholder="Ball" aria-label="Test bali" className="input" />
                            </div>
                            <input name="note" placeholder="Izoh (qo'ng'iroq natijasi…)" aria-label="Izoh" className="input" />
                            <SubmitButton className="btn-primary btn-sm w-full">Yangilash</SubmitButton>
                          </form>
                          {(a.stage === "ACCEPTED" || a.stage === "CONTRACT") && (
                            <form action={enrollFromAdmission}>
                              <input type="hidden" name="id" value={a.id} />
                              <button className="btn-secondary btn-sm w-full">O&apos;quvchi sifatida ro&apos;yxatga olish</button>
                            </form>
                          )}
                          <ol className="space-y-1 border-l-2 border-slate-100 pl-3 text-xs text-slate-500">
                            {a.events.map((e) => (
                              <li key={e.id}>{fmtDate(e.createdAt)}: {e.fromStage ? `${label(e.fromStage)} → ` : ""}{label(e.toStage)} · {e.byName}{e.note ? ` — ${e.note}` : ""}</li>
                            ))}
                          </ol>
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
