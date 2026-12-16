import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fullName } from "@/lib/format";
import { ChildOverview } from "@/components/child-overview";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Mening sahifam" };

export default async function StudentHome() {
  const user = await requireUser(["STUDENT"]);
  const s = await db.student.findUnique({ where: { userId: user.id }, include: { class: true } });
  if (!s) return <Empty title="Hisobingiz o'quvchi profiliga bog'lanmagan" />;
  return (
    <>
      <PageHeader title={`Salom, ${s.firstName}!`} subtitle={`${fullName(s)} · ${s.class?.name ?? ""} sinf`} />
      <ChildOverview studentId={s.id} viewer="STUDENT" />
    </>
  );
}
