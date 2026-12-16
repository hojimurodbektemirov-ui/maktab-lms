import { Sidebar } from "@/components/sidebar";
import { requireUser } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { db } from "@/lib/db";
import { logout } from "../actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const unread = await db.notification.count({ where: { userId: user.id, read: false } });
  return (
    <div className="lg:flex">
      <Sidebar
        role={user.role}
        roleLabel={ROLES[user.role]}
        name={user.name}
        school={process.env.NEXT_PUBLIC_SCHOOL_NAME ?? "Maktab"}
        unread={unread}
        logout={logout}
      />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
