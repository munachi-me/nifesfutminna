import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { buildAdminNavigation } from "@/lib/dashboard/navigation";
import { hasAdminAccess } from "@/lib/rbac/authorize";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login?next=/admin");
  if (actor.status !== "ACTIVE" || !hasAdminAccess(actor)) redirect("/dashboard?notice=admin_required");

  const [{ nav, roleLabel }, user, unreadCount] = await Promise.all([
    buildAdminNavigation(actor),
    prisma.user.findUnique({
      where: { id: actor.id },
      select: {
        name: true,
        email: true,
        photoFileId: true,
        campus: { select: { name: true } },
      },
    }),
    prisma.notification.count({ where: { userId: actor.id, readAt: null } }),
  ]);
  if (!user) redirect("/login");

  return (
    <DashboardShell
      variant="admin"
      nav={nav}
      unreadCount={unreadCount}
      showAdmin
      user={{
        name: user.name,
        email: user.email,
        roleLabel,
        campus: user.campus?.name,
        imageUrl: user.photoFileId ? `/api/files/${user.photoFileId}` : null,
      }}
    >
      {children}
    </DashboardShell>
  );
}
