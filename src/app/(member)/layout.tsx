import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { memberNavigation } from "@/lib/dashboard/navigation";
import { hasAdministrativeAssignment } from "@/lib/rbac/authorize";
import { listActiveAdminPositionsForUser } from "@/modules/administration/admin-positions";
import { getUnreadNotificationCount } from "@/modules/notifications/services/notification-inbox.service";

export const metadata: Metadata = { title: "Member portal" };

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  if (actor.status === "DEACTIVATED") redirect("/login");

  const [user, unreadCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: actor.id },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        photoFileId: true,
        campus: { select: { name: true } },
      },
    }),
    getUnreadNotificationCount(actor, "MEMBER"),
  ]);
  if (!user) redirect("/login");
  if (!user.emailVerified) redirect(`/verify-email?email=${encodeURIComponent(user.email)}`);
  if (!user.photoFileId) redirect("/complete-profile");

  const showAdmin = hasAdministrativeAssignment(actor);
  const adminOptions = showAdmin ? await listActiveAdminPositionsForUser(actor.id) : [];

  return (
    <DashboardShell
      variant="member"
      nav={memberNavigation()}
      unreadCount={unreadCount}
      sessionUserId={user.id}
      workspace={{
        mode: "member",
        label: "Member portal",
        contextLabel: user.campus?.name ? `${user.campus.name} campus` : "Member account",
        adminOptions: adminOptions.map((option) => ({ assignmentId: option.assignmentId, label: option.label })),
        showMemberPortal: false,
      }}
      user={{
        name: user.name,
        email: user.email,
        roleLabel: showAdmin ? "Member · Administrator" : "Member",
        contextLabel: user.campus?.name ? `${user.campus.name} campus` : "Member account",
        campus: user.campus?.name,
        imageUrl: user.photoFileId ? `/api/files/${user.photoFileId}` : null,
      }}
    >
      {children}
    </DashboardShell>
  );
}
