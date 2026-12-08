import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { CampusWorkspaceLinks, CampusWorkspaceUrl } from "@/components/app/CampusWorkspaceLinks";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { buildSuperAdminNavigation } from "@/lib/dashboard/navigation";

export const metadata: Metadata = { title: "Super Administrator" };

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  await requireSuperAdmin();
  const { nav, roleLabel, contextLabel } = await buildSuperAdminNavigation();

  return (
    <DashboardShell
      variant="admin"
      nav={nav}
      unreadCount={0}
      workspace={{
        mode: "admin",
        label: "Super Administrator",
        contextLabel,
        adminOptions: [],
        currentAssignmentId: null,
        showMemberPortal: false,
      }}
      isSuperAdmin
      notificationsHref={null}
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
