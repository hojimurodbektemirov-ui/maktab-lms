import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { markAllRead } from "./actions";

export const metadata = { title: "Bildirishnomalar" };

const KIND: Record<string, { label: string; cls: string }> = {
  ATTENDANCE: { label: "Davomat", cls: "bg-rose-100 text-rose-800" },
  PAYMENT: { label: "To'lov", cls: "bg-emerald-100 text-emerald-800" },
  DEBT: { label: "Qarz", cls: "bg-amber-100 text-amber-800" },
  GRADE: { label: "Baho", cls: "bg-sky-100 text-sky-800" },
  HOMEWORK: { label: "Vazifa", cls: "bg-violet-100 text-violet-800" },
  ANNOUNCEMENT: { label: "E'lon", cls: "bg-brand-50 text-brand-700" },
  SYSTEM: { label: "Tizim", cls: "bg-slate-100 text-slate-700" },
};

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = items.filter((i) => !i.read).length;
  return (
    <>
      <PageHeader
        title="Bildirishnomalar"
        subtitle={user.telegramChatId ? "Telegram ulangan: xabarlar botga ham keladi." : <>Xabarlarni Telegram&apos;da olish uchun <Link href="/profile" className="text-brand-700 underline">profilda botni ulang</Link>.</>}
        actions={unread > 0 && <form action={markAllRead}><button className="btn-secondary">Hammasini o&apos;qilgan deb belgilash</button></form>}
      />
      <Card pad={false}>
        {items.length === 0 ? <div className="p-4"><Empty title="Bildirishnoma yo'q" /></div> : (
          <ul className="divide-y divide-slate-100">
            {items.map((n) => {
              const k = KIND[n.kind] ?? KIND.SYSTEM;
              const body = (
                <div className={`flex gap-3 px-4 py-3 ${n.read ? "" : "bg-brand-50/40"}`}>
                  {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand-600" aria-label="O'qilmagan" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={k.cls}>{k.label}</Badge>
                      <p className="text-sm font-medium">{n.title}</p>
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">{n.body}</p>
                    <p className="mt-1 text-xs text-slate-400">{fmtDateTime(n.createdAt)}{n.telegram ? " · Telegram'ga yuborildi" : ""}</p>
                  </div>
                </div>
              );
              return <li key={n.id}>{n.link ? <Link href={n.link} className="block hover:bg-slate-50">{body}</Link> : body}</li>;
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
