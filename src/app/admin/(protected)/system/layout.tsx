import { redirect } from "next/navigation";
import { getAdminActor } from "@/lib/auth/admin-server";
import { can } from "@/lib/rbac/authorize";
import { SettingsTabs } from "@/components/dashboard/SettingsTabs";

const TABS = [
  { label: "Overview", href: "/admin/system" },
  { label: "Roles", href: "/admin/system/roles" },
  { label: "Access review", href: "/admin/system/access" },
  { label: "Storage", href: "/admin/system/storage" },
  { label: "Email", href: "/admin/system/email" },
  { label: "Notifications", href: "/admin/system/notifications" },
  { label: "Cleanup & health", href: "/admin/system/cleanup" },
  { label: "Reports", href: "/admin/reports" },
  { label: "Alerts", href: "/admin/system/alerts" },
  { label: "Maintenance", href: "/admin/system/maintenance" },
  { label: "Bulk cleanup", href: "/admin/system/data-cleanup" },
  { label: "Settings", href: "/admin/system/settings" },
];

export default async function SystemLayout({ children }: { children: React.ReactNode }) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  if (!can(actor, "system:manage", {})) redirect("/admin");

  return (
    <div className="space-y-5">
      <SettingsTabs tabs={TABS} />
      {children}
    </div>
  );
}
