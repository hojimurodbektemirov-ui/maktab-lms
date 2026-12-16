import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Notice, PageHeader } from "@/components/ui";
import { DirectorDashboard } from "./director";
import { TeacherDashboard } from "./teacher";
import { AskBar } from "@/components/ask-bar";
import { RiskCard } from "@/components/risk-card";
import { DAYS, dayStart, fmtDateFull, weekday } from "@/lib/format";

export const metadata = { title: "Bosh sahifa" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const user = await requireUser();
  if (user.role === "PARENT") redirect("/parent");
  if (user.role === "STUDENT") redirect("/student");
  if (user.role === "ACCOUNTANT") redirect("/finance");
  const { denied } = await searchParams;
  const today = dayStart();
  return (
    <>
      <PageHeader
        title={`Assalomu alaykum, ${user.name.split(" ")[0]}`}
        subtitle={`${DAYS[weekday(today)] ?? "Yakshanba"}, ${fmtDateFull(today)}`}
        actions={
          user.role === "TEACHER" ? (
            <Link href="/attendance" className="btn-primary">Yo'qlama qilish</Link>
          ) : (
            <>
              <Link href="/finance#tolov" className="btn-secondary">To'lov qabul qilish</Link>
              <Link href="/attendance" className="btn-primary">Davomat</Link>
            </>
          )
        }
      />
      {denied && <Notice tone="warn">Bu sahifaga kirish uchun ruxsatingiz yo&apos;q.</Notice>}
      <div className="mb-6 grid items-start gap-6 xl:grid-cols-[1.35fr_1fr]">
        <AskBar
          suggestions={
            user.role === "TEACHER"
              ? ["Kimga e'tibor kerak?", "Bugun kim kelmadi?", "Bahosi past o'quvchilar", "A'lochilar"]
              : ["Kimga e'tibor kerak?", "Bugun kim kelmadi?", "Qarzdorlar", "Bahosi past o'quvchilar", "Qabul arizalari"]
          }
        />
        <RiskCard withDebt={user.role !== "TEACHER"} />
      </div>
      {user.role === "TEACHER" ? <TeacherDashboard userId={user.id} /> : <DirectorDashboard />}
    </>
  );
}
