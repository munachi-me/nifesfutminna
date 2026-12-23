import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { CampusWorkspaceLinks, CampusWorkspaceUrl } from "@/components/app/CampusWorkspaceLinks";
import { SuperAdminCampusTabs } from "@/components/app/SuperAdminCampusTabs";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { getSuperAdminConfig } from "@/lib/auth/super-admin";
import { buildSuperAdminNavigation } from "@/lib/dashboard/navigation";
import { getUnreadNotificationCount } from "@/modules/notifications/services/notification-inbox.service";

export const metadata: Metadata = { title: "Super Administrator" };

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireSuperAdmin();
  const superAdminUsername = getSuperAdminConfig()?.username ?? "super_admin";
  const [{ nav, roleLabel, contextLabel }, unreadNotifications] = await Promise.all([
    buildSuperAdminNavigation(),
    getUnreadNotificationCount(actor, "ADMIN"),
  ]);

  return (
    <DashboardShell
      variant="admin"
      nav={nav}
      unreadCount={unreadNotifications}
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
        username: superAdminUsername,
        email: "Environment account",
        roleLabel,
        contextLabel,
        campus: null,
        imageUrl: null,
      }}
    >
      <CampusWorkspaceLinks />
      <CampusWorkspaceUrl />
      <SuperAdminCampusTabs />
      {children}
    </DashboardShell>
  );
}
