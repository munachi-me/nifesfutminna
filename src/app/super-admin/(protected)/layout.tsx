import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { CampusWorkspaceLinks, CampusWorkspaceUrl } from "@/components/app/CampusWorkspaceLinks";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { buildSuperAdminNavigation } from "@/lib/dashboard/navigation";
import { countAcross } from "@/lib/db/cross-campus";

export const metadata: Metadata = { title: "Super Administrator" };

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  await requireSuperAdmin();
  const [{ nav, roleLabel, contextLabel }, unreadNotifications, openAlerts] = await Promise.all([
    buildSuperAdminNavigation(),
    countAcross((db) => db.notification.count({ where: { readAt: null } })),
    countAcross((db) => db.adminAlert.count({ where: { acknowledgedAt: null } })),
  ]);

  return (
    <DashboardShell
      variant="admin"
      nav={nav}
      unreadCount={unreadNotifications + openAlerts}
      workspace={{
        mode: "admin",
        label: "Super Administrator",
        contextLabel,
        adminOptions: [],
        currentAssignmentId: null,
        showMemberPortal: false,
      }}
      isSuperAdmin
      notificationsHref="/super-admin/system/notifications"
      user={{
        name: "Super Administrator",
        email: "Environment account",
        roleLabel,
        contextLabel,
        campus: null,
        imageUrl: null,
      }}
    >
      <CampusWorkspaceLinks />
      <CampusWorkspaceUrl />
      {children}
    </DashboardShell>
  );
}
