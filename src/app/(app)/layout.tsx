import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { db } from "@/lib/db";
import { logout } from "../actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const unread = await db.notification.count({ where: { userId: user.id, read: false } });
  return (
    <AppShell
      role={user.role}
      roleLabel={ROLES[user.role]}
      name={user.name}
      school={process.env.NEXT_PUBLIC_SCHOOL_NAME ?? "Maktab"}
      unread={unread}
      logout={logout}
    >
      {children}
    </AppShell>
  );
}
