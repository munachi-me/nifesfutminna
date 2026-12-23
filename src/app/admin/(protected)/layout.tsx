import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getOrdinaryAdminSessionView } from "@/lib/auth/admin-server";
import { buildAdminNavigation } from "@/lib/dashboard/navigation";
import { listActiveAdminPositionsForUser } from "@/modules/administration/admin-positions";
import { CampusWorkspaceLinks, CampusWorkspaceUrl } from "@/components/app/CampusWorkspaceLinks";
import { campusKeyFromWorkspaceBase } from "@/lib/routes";
import { getUnreadNotificationCount } from "@/modules/notifications/services/notification-inbox.service";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getOrdinaryAdminSessionView();
  if (!session) redirect("/admin/login");

  const workspaceCampus = campusKeyFromWorkspaceBase((await headers()).get("x-nifes-base-path"));
  if (workspaceCampus && workspaceCampus.toUpperCase() !== session.actor.campusKey) {
    redirect(session.actor.campusKey ? `/admin/campuses/${session.actor.campusKey.toLowerCase()}` : "/admin");
  }

  const [{ nav, roleLabel, contextLabel }, unreadCount, adminOptions] = await Promise.all([
    buildAdminNavigation(session.actor),
    getUnreadNotificationCount(session.actor, "ADMIN"),
    listActiveAdminPositionsForUser(session.actor.id),
  ]);

  return (
    <DashboardShell
      variant="admin"
      nav={nav}
      unreadCount={unreadCount}
      workspace={{
        mode: "admin",
        label: "Administration",
        contextLabel,
        adminOptions: adminOptions.map((option) => ({ assignmentId: option.assignmentId, label: option.label })),
        currentAssignmentId: session.actor.adminAssignmentId,
        showMemberPortal: true,
      }}
      isSuperAdmin={false}
      sessionUserId={session.actor.id}
      user={{
        name: session.user.name,
        username: session.user.username,
        email: session.user.email,
        roleLabel: session.roleLabel || roleLabel,
        contextLabel,
        campus: session.user.campusName,
        imageUrl: session.user.imageUrl,
      }}
    >
      <CampusWorkspaceLinks />
      <CampusWorkspaceUrl />
      {children}
    </DashboardShell>
  );
}
