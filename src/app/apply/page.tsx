import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { publicApply } from "../(app)/admissions/actions";

export const metadata = { title: "Qabulga ariza" };

export default async function ApplyPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const school = process.env.NEXT_PUBLIC_SCHOOL_NAME ?? "Maktab";
  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-lg bg-brand-600 text-white"><GraduationCap size={20} aria-hidden /></span>
        <span className="font-semibold text-ink">{school}</span>
      </Link>
      <h1 className="text-2xl font-semibold text-ink">Farzandingizni yozdiring</h1>
      <p className="mt-1 text-sm text-slate-600">Arizani qoldiring, qabul bo&apos;limi 1 ish kuni ichida qo&apos;ng&apos;iroq qiladi va kirish testiga yozadi.</p>
      {sp.ok ? (
        <div className="card mt-6 p-6 text-center">
          <p className="text-lg font-semibold text-emerald-700">Arizangiz qabul qilindi</p>
          <p className="mt-1 text-sm text-slate-600">Tez orada siz bilan bog&apos;lanamiz. Rahmat!</p>
        </div>
      ) : (
        <form action={publicApply} className="card mt-6 space-y-4 p-6">
          {sp.error && <p role="alert" className="text-sm text-rose-700">Iltimos, barcha majburiy maydonlarni to&apos;ldiring.</p>}
          <div><label className="label" htmlFor="cn">Farzandingiz ismi va familiyasi</label><input id="cn" name="childName" required className="input" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="dg">Qaysi sinfga</label><input id="dg" name="desiredGrade" type="number" min={0} max={11} required className="input" /></div>
            <div><label className="label" htmlFor="by">Tug&apos;ilgan yili</label><input id="by" name="birthYear" type="number" min={2005} max={2025} className="input" /></div>
          </div>
          <div><label className="label" htmlFor="pn">Sizning ismingiz</label><input id="pn" name="parentName" required className="input" /></div>
          <div><label className="label" htmlFor="ph">Telefon</label><input id="ph" name="phone" type="tel" required defaultValue="+998 " className="input" /></div>
          <div>
            <label className="label" htmlFor="src">Biz haqimizda qayerdan bildingiz?</label>
            <select id="src" name="source" className="input">{["Instagram", "Telegram", "Tanish tavsiyasi", "Sayt", "Banner", "Boshqa"].map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          <div><label className="label" htmlFor="nt">Savol yoki izoh</label><textarea id="nt" name="notes" rows={2} className="input" /></div>
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <SubmitButton pendingText="Yuborilmoqda…">Ariza yuborish</SubmitButton>
        </form>
      )}
    </main>
  );
}
