import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getAdminSessionView } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { buildAdminNavigation } from "@/lib/dashboard/navigation";

export const metadata: Metadata = { title: "Super Administrator" };

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSessionView();
  if (!session?.isSuperAdmin) redirect("/super-admin/login");

  const [{ nav, roleLabel, contextLabel }, unreadCount] = await Promise.all([
    buildAdminNavigation(session.actor),
    prisma.notification.count({ where: { userId: session.actor.id, readAt: null } }),
  ]);

  return (
    <DashboardShell
      variant="admin"
      nav={nav}
      unreadCount={unreadCount}
      workspace={{
        mode: "admin",
        label: "Super Administrator",
        contextLabel: "System-wide access",
        adminOptions: [],
        currentAssignmentId: null,
        showMemberPortal: false,
      }}
      isSuperAdmin
      notificationsHref={null}
      user={{
        name: "Super Administrator",
        email: "Environment account",
        roleLabel: session.roleLabel || roleLabel,
        contextLabel,
        campus: null,
        imageUrl: null,
      }}
    >
      {children}
    </DashboardShell>
  );
}
