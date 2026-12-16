import { GraduationCap } from "lucide-react";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { LoginForm } from "./login-form";

export const metadata = { title: "Kirish" };

const DEMO = [
  ["Direktor", "+998901000001"],
  ["O'qituvchi", "+998901000011"],
  ["Ota-ona", "+998901000100"],
  ["O'quvchi", "+998901000099"],
  ["Buxgalter", "+998901000003"],
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const school = process.env.NEXT_PUBLIC_SCHOOL_NAME ?? "Maktab";
  // Demo hisoblar faqat demo direktor paroli o'zgartirilmagan bo'lsa ko'rsatiladi
  const demoDirector = await db.user.findUnique({ where: { phone: DEMO[0][1] }, select: { passwordHash: true } });
  const showDemo = process.env.SHOW_DEMO_LOGINS !== "false" && !!demoDirector && (await bcrypt.compare("demo1234", demoDirector.passwordHash));
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-brand-600 text-white">
            <GraduationCap size={26} aria-hidden />
          </span>
          <h1 className="mt-3 text-xl font-semibold text-ink">{school}</h1>
          <p className="text-sm text-slate-500">Hisobingizga kiring</p>
        </div>
        <div className="card p-6">
          <LoginForm next={next} />
        </div>
        {showDemo ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-600">
            <p className="mb-2 font-medium text-slate-700">Demo hisoblar (parol: demo1234)</p>
            <ul className="space-y-1">
              {DEMO.map(([r, p]) => (
                <li key={p} className="flex justify-between">
                  <span>{r}</span>
                  <code className="tabular-nums">{p}</code>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </main>
  );
}
