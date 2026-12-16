import { requireUser } from "@/lib/auth";
import { childIds } from "@/lib/auth";
import { db } from "@/lib/db";
import { AUDIENCES } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";
import { Badge, Card, Empty, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { createAnnouncement } from "./actions";

export const metadata = { title: "E'lonlar" };

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const canPost = ["DIRECTOR", "ADMIN", "TEACHER"].includes(user.role);

  // Kim nimani ko'radi
  let classIds: string[] = [];
  if (user.role === "PARENT") {
    const kids = await db.student.findMany({ where: { id: { in: await childIds(user.id) } }, select: { classId: true } });
    classIds = kids.map((k) => k.classId).filter(Boolean) as string[];
  } else if (user.role === "STUDENT") {
    const st = await db.student.findUnique({ where: { userId: user.id } });
    classIds = st?.classId ? [st.classId] : [];
  }
  const aud =
    user.role === "PARENT" ? ["ALL", "PARENTS"] : user.role === "STUDENT" ? ["ALL", "STUDENTS"] : user.role === "TEACHER" ? ["ALL", "TEACHERS"] : Object.keys(AUDIENCES);
  const staffSeesAllClasses = user.role === "DIRECTOR" || user.role === "ADMIN";

  const [items, classes] = await Promise.all([
    db.announcement.findMany({
      where: {
        OR: [
          { audience: { in: aud.filter((a) => a !== "CLASS") } },
          staffSeesAllClasses ? { audience: "CLASS" } : { audience: "CLASS", classId: { in: classIds } },
          { authorId: user.id },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { author: true, class: true },
    }),
    canPost
      ? db.classGroup.findMany({
          where: user.role === "TEACHER" ? { OR: [{ homeroomId: user.id }, { courses: { some: { teacherId: user.id } } }] } : {},
          orderBy: [{ grade: "asc" }, { name: "asc" }],
        })
      : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader title="E'lonlar" />
      {sp.sent && <Notice tone="success">E&apos;lon joylandi va {sp.sent} kishiga yuborildi.</Notice>}
      {sp.error && <Notice tone="error">Sarlavha, matn va auditoriyani to&apos;ldiring.</Notice>}
      <div className="grid gap-6 lg:grid-cols-3">
        {canPost && (
          <Card title="Yangi e'lon" className="lg:order-2">
            <form action={createAnnouncement} className="space-y-3">
              <input name="title" required placeholder="Sarlavha" aria-label="Sarlavha" className="input" />
              <textarea name="body" required rows={4} placeholder="Matn" aria-label="Matn" className="input" />
              {user.role !== "TEACHER" && (
                <select name="audience" aria-label="Kimga" className="input">{Object.entries(AUDIENCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              )}
              <select name="classId" aria-label="Sinf" className="input">
                <option value="">{user.role === "TEACHER" ? "Sinfni tanlang" : "Sinf (faqat «Bitta sinfga» uchun)"}</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <SubmitButton pendingText="Yuborilmoqda…">Joylash va yuborish</SubmitButton>
            </form>
          </Card>
        )}
        <div className={`space-y-4 ${canPost ? "lg:col-span-2" : "lg:col-span-3"}`}>
          {items.length === 0 ? <Empty title="E'lonlar yo'q" /> : items.map((a) => (
            <Card key={a.id}>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <Badge className="bg-brand-50 text-brand-700">{a.audience === "CLASS" ? `${a.class?.name} sinf` : AUDIENCES[a.audience as keyof typeof AUDIENCES]}</Badge>
                {a.author.name} · {fmtDateTime(a.createdAt)}
              </div>
              <h2 className="mt-2 font-semibold text-ink">{a.title}</h2>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{a.body}</p>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
