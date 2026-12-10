import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { CampusWorkspaceLinks, CampusWorkspaceUrl } from "@/components/app/CampusWorkspaceLinks";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { buildSuperAdminNavigation } from "@/lib/dashboard/navigation";
import { countDistinctAcross } from "@/lib/db/cross-campus";

export const metadata: Metadata = { title: "Super Administrator" };

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  await requireSuperAdmin();
  const [{ nav, roleLabel, contextLabel }, unreadNotifications, openAlerts] = await Promise.all([
    buildSuperAdminNavigation(),
    countDistinctAcross((db) => db.notification.findMany({ where: { readAt: null }, select: { id: true } })),
    countDistinctAcross((db) => db.adminAlert.findMany({ where: { acknowledgedAt: null }, select: { id: true } })),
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
