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
        username: true,
        emailVerified: true,
        onboardingCompletedAt: true,
        photoFileId: true,
        campus: { select: { key: true, name: true } },
      },
    }),
    getUnreadNotificationCount(actor, "MEMBER"),
  ]);
  if (!user) redirect("/login");
  if (!user.emailVerified) redirect(`/verify-email?email=${encodeURIComponent(user.email)}`);
  if (!user.onboardingCompletedAt || !user.photoFileId) redirect("/onboarding");

  const showAdmin = hasAdministrativeAssignment(actor);
  const adminOptions = showAdmin ? await listActiveAdminPositionsForUser(actor.id) : [];
  const campusLabel = user.campus?.key ? `${user.campus.key} campus` : "Member account";

  return (
    <DashboardShell
      variant="member"
      nav={memberNavigation()}
      unreadCount={unreadCount}
      sessionUserId={user.id}
      workspace={{
        mode: "member",
        label: "Member portal",
        contextLabel: campusLabel,
        adminOptions: adminOptions.map((option) => ({ assignmentId: option.assignmentId, label: option.label })),
        showMemberPortal: false,
      }}
      user={{
        name: user.name,
        email: user.email,
        username: user.username,
        roleLabel: showAdmin ? "Member · Administrator" : "Member",
        contextLabel: campusLabel,
        campus: user.campus?.name,
        imageUrl: user.photoFileId ? `/api/files/${user.photoFileId}` : null,
      }}
    >
      {children}
    </DashboardShell>
  );
}
