import { requireUser } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { changePassword, linkTelegram, unlinkTelegram } from "./actions";

export const metadata = { title: "Profil" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ pw?: string; tg?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  return (
    <>
      <PageHeader title={user.name} subtitle={`${ROLES[user.role]} · ${user.phone}`} />
      {sp.pw === "ok" && <Notice tone="success">Parol yangilandi.</Notice>}
      {sp.pw === "wrong" && <Notice tone="error">Joriy parol noto&apos;g&apos;ri.</Notice>}
      {sp.pw === "short" && <Notice tone="error">Yangi parol kamida 8 belgi bo&apos;lsin.</Notice>}
      {sp.tg === "nobot" && <Notice tone="warn">Telegram bot hali sozlanmagan. Administrator .env faylida TELEGRAM_BOT_USERNAME ni ko&apos;rsatishi kerak.</Notice>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Telegram xabarnomalari">
          {user.telegramChatId ? (
            <>
              <p className="text-sm text-slate-600">Telegram ulangan. Davomat, baholar, vazifalar va to&apos;lovlar haqida xabarlar botga keladi.</p>
              <form action={unlinkTelegram} className="mt-3"><button className="btn-secondary">Uzish</button></form>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">Tugmani bosing, Telegram ochiladi, &quot;Start&quot; ni bosing. Shundan so&apos;ng farzandingiz kelmasa yoki baho olsa, darhol xabar olasiz.</p>
              <form action={linkTelegram} className="mt-3"><SubmitButton pendingText="Ochilmoqda…">Telegram&apos;ni ulash</SubmitButton></form>
            </>
          )}
        </Card>
        <Card title="Parolni o'zgartirish">
          <form action={changePassword} className="space-y-3">
            <div><label className="label" htmlFor="cur">Joriy parol</label><input id="cur" name="current" type="password" autoComplete="current-password" required className="input" /></div>
            <div><label className="label" htmlFor="nw">Yangi parol (kamida 8 belgi)</label><input id="nw" name="next" type="password" autoComplete="new-password" minLength={8} required className="input" /></div>
            <SubmitButton>Saqlash</SubmitButton>
          </form>
        </Card>
      </div>
    </>
  );
}
