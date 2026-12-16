import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, ClipboardCheck, GraduationCap, Users, Wallet, UserPlus } from "lucide-react";
import { getUser } from "@/lib/auth";

const FEATURES = [
  { icon: Wallet, title: "To'lovlar", text: "Click, Payme va naqd to'lovlar o'quvchi balansiga tushadi, qarz bo'lsa ota-onaga eslatma boradi." },
  { icon: ClipboardCheck, title: "Davomat", text: "O'qituvchi yo'qlamani telefonda belgilaydi, ota-ona farzandi kelmaganini darhol Telegram'da biladi." },
  { icon: Users, title: "Ota-ona sahifasi", text: "Baholar, uy vazifalari, davomat va to'lov holati bitta joyda." },
  { icon: CalendarDays, title: "Dars jadvali", text: "O'qituvchi kelmasa, tizim shu soatda bo'sh va shu fanni o'tadigan o'qituvchini taklif qiladi." },
  { icon: UserPlus, title: "Qabul", text: "Har bir ariza qaysi bosqichda ekani kanban doskada ko'rinadi." },
  { icon: GraduationCap, title: "Onlayn darslar", text: "Kurslar, mavzular, uy vazifasi topshirish, avtomatik testlar va elektron jurnal." },
];

export default async function Home() {
  const user = await getUser();
  if (user) redirect(user.role === "PARENT" ? "/parent" : user.role === "STUDENT" ? "/student" : "/dashboard");
  const school = process.env.NEXT_PUBLIC_SCHOOL_NAME ?? "Maktab";
  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:py-20">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-lg bg-brand-600 text-white">
          <GraduationCap size={20} aria-hidden />
        </span>
        <span className="font-semibold text-ink">{school}</span>
      </div>
      <h1 className="mt-10 max-w-2xl text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
        Maktabning barcha ishi bitta ilovada
      </h1>
      <p className="mt-4 max-w-xl text-lg text-slate-600">
        Darslar, baholar, davomat, to'lovlar, jadval va qabul. Direktor hammasini bitta ekranda ko'radi.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/login" className="btn-primary px-5 py-2.5">Tizimga kirish</Link>
        <Link href="/apply" className="btn-secondary px-5 py-2.5">Farzandingizni yozdiring</Link>
      </div>
      <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="card p-5">
            <f.icon size={22} className="text-brand-600" aria-hidden />
            <h2 className="mt-3 font-semibold text-ink">{f.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{f.text}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
