import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getAdminSessionView } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { buildAdminNavigation } from "@/lib/dashboard/navigation";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSessionView();
  if (!session) redirect("/admin/login");

  const [{ nav, roleLabel, contextLabel }, unreadCount] = await Promise.all([
    buildAdminNavigation(session.actor),
    session.user ? prisma.notification.count({ where: { userId: session.actor.id, readAt: null } }) : Promise.resolve(0),
  ]);

  return (
    <DashboardShell
      variant="admin"
      nav={nav}
      unreadCount={unreadCount}
      showAdmin={false}
      showMemberPortal={!session.isSuperAdmin}
      isSuperAdmin={session.isSuperAdmin}
      notificationsHref={session.isSuperAdmin ? null : "/notifications"}
      user={{
        name: session.user?.name ?? "Super Administrator",
        email: session.user?.email ?? "Environment account",
        roleLabel: session.roleLabel || roleLabel,
        contextLabel,
        campus: session.user?.campusName ?? null,
        imageUrl: session.user?.imageUrl ?? null,
      }}
    >
      {children}
    </DashboardShell>
  );
}
