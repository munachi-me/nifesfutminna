import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getAdminSessionView } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { buildAdminNavigation } from "@/lib/dashboard/navigation";
import { listActiveAdminPositionsForUser } from "@/modules/administration/admin-positions";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSessionView();
  if (!session) redirect("/admin/login");

  const [{ nav, roleLabel, contextLabel }, unreadCount, adminOptions] = await Promise.all([
    buildAdminNavigation(session.actor),
    session.user ? prisma.notification.count({ where: { userId: session.actor.id, readAt: null } }) : Promise.resolve(0),
    session.isSuperAdmin ? Promise.resolve([]) : listActiveAdminPositionsForUser(session.actor.id),
  ]);

  return (
    <DashboardShell
      variant="admin"
      nav={nav}
      unreadCount={unreadCount}
      workspace={{
        mode: "admin",
        label: session.isSuperAdmin ? "Super Administrator" : "Administration",
        contextLabel: session.isSuperAdmin ? "System-wide access" : contextLabel,
        adminOptions: adminOptions.map((option) => ({ assignmentId: option.assignmentId, label: option.label })),
        currentAssignmentId: session.actor.adminAssignmentId,
        showMemberPortal: !session.isSuperAdmin,
      }}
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
