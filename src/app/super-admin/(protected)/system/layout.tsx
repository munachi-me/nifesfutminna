import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { SettingsTabs } from "@/components/dashboard/SettingsTabs";

const TABS = [
  { label: "Overview", href: "/super-admin/system" },
  { label: "Roles", href: "/super-admin/system/roles" },
  { label: "Access review", href: "/super-admin/system/access" },
  { label: "Storage", href: "/super-admin/system/storage" },
  { label: "Email", href: "/super-admin/system/email" },
  { label: "Notifications", href: "/super-admin/system/notifications" },
  { label: "Cleanup & health", href: "/super-admin/system/cleanup" },
  { label: "Reports", href: "/super-admin/reports" },
  { label: "Alerts", href: "/super-admin/system/alerts" },
  { label: "Maintenance", href: "/super-admin/system/maintenance" },
  { label: "Bulk cleanup", href: "/super-admin/system/data-cleanup" },
  { label: "Settings", href: "/super-admin/system/settings" },
];

export default async function SystemLayout({ children }: { children: React.ReactNode }) {
  await requireSuperAdmin();
  return (
    <div className="space-y-5">
      <SettingsTabs tabs={TABS} />
      {children}
    </div>
  );
}
