import Link from "next/link";
import { childIds, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fullName } from "@/lib/format";
import { ChildOverview } from "@/components/child-overview";
import { Empty, Notice, PageHeader } from "@/components/ui";

export const metadata = { title: "Farzandlarim" };

export default async function ParentPage({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const user = await requireUser(["PARENT"]);
  const sp = await searchParams;
  const ids = await childIds(user.id);
  const kids = await db.student.findMany({ where: { id: { in: ids } }, include: { class: true }, orderBy: { firstName: "asc" } });
  if (kids.length === 0) return (<><PageHeader title="Farzandlarim" /><Empty title="Hisobingizga farzand biriktirilmagan">Maktab ma&apos;muriyatiga murojaat qiling.</Empty></>);
  const active = kids.find((k) => k.id === sp.child) ?? kids[0];
  return (
    <>
      <PageHeader title={fullName(active)} subtitle={`${active.class?.name ?? ""} sinf`} />
      {!user.telegramChatId && (
        <Notice tone="info">
          Farzandingiz darsga kelmasa yoki baho olsa darhol bilish uchun <Link href="/profile" className="font-medium underline">Telegram&apos;ni ulang</Link>.
        </Notice>
      )}
      {kids.length > 1 && (
        <div className="mb-5 flex gap-2">
          {kids.map((k) => (
            <Link key={k.id} href={`/parent?child=${k.id}`} className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${k.id === active.id ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white"}`}>
              {k.firstName} · {k.class?.name}
            </Link>
          ))}
        </div>
      )}
      <ChildOverview studentId={active.id} viewer="PARENT" />
    </>
  );
}
