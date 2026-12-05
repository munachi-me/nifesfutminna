import Link from "next/link";
import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, PageHeader } from "@/components/ui";
import { SettingsTabs } from "@/components/dashboard/SettingsTabs";
import { can, campusIdsFor, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { isEmailConfigured } from "@/modules/notifications/services/email.service";
import { isStorageConfigured } from "@/lib/storage";

export default async function AdminSettingsPage() {
  const actor = await getAdminActor();
  if (!actor) return null;

  const system = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, [
    "members:read",
    "units:manage",
    "families:manage",
    "leadership:manage",
    "programs:manage",
    "announcements:manage",
    "attendance:manage",
  ]);
  const campuses = await prisma.campus.findMany({
    where: system ? {} : { id: { in: campusIds.length ? campusIds : ["none"] } },
    include: { _count: { select: { members: true, units: true, campusFamilies: true, programs: true } } },
    orderBy: { name: "asc" },
  });
  const storage = system ? await prisma.storageUsageSnapshot.findFirst({ orderBy: { capturedAt: "desc" } }) : null;

  const tabs = [
    { label: "Overview", href: "/admin/settings" },
    ...(hasPermissionAssignment(actor, ["accounts:deletion.review"]) || system
      ? [{ label: "Account deletion", href: "/admin/account-deletion-requests" }]
      : []),
    ...(hasPermissionAssignment(actor, ["audit:read"]) ? [{ label: "Audit log", href: "/admin/audit" }] : []),
    ...(system ? [{ label: "System", href: "/admin/system" }] : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Settings"
        description="Configuration and access information for the areas you manage."
      />
      <SettingsTabs tabs={tabs} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Organization and campuses" description="Campus-specific configuration remains within each campus scope.">
          {campuses.length === 0 ? (
            <p className="text-sm text-slate-500">No campus settings are available in your scope.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {campuses.map((campus) => (
                <li key={campus.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{campus.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {campus._count.members} members · {campus._count.units} units · {campus._count.campusFamilies} families
                    </p>
                  </div>
                  <Link href={`/admin/campus/${campus.key.toLowerCase()}`} className="text-sm font-semibold text-[var(--app-link)] hover:underline">
                    Open campus
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Membership settings" description="Unit and family configuration stays under their respective administrators.">
          <div className="space-y-3 text-sm">
            {hasPermissionAssignment(actor, ["units:manage", "units:membership.decide"]) ? (
              <Link href="/admin/units" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 font-medium text-slate-700 hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                Unit configuration and members <span aria-hidden>→</span>
              </Link>
            ) : null}
            {hasPermissionAssignment(actor, ["families:manage", "families:membership.decide", "families:head.assign"]) ? (
              <Link href="/admin/families" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 font-medium text-slate-700 hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                Family configuration and members <span aria-hidden>→</span>
              </Link>
            ) : null}
            {hasPermissionAssignment(actor, ["leadership:manage"]) ? (
              <Link href="/admin/leadership" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 font-medium text-slate-700 hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                Main House Executive Council <span aria-hidden>→</span>
              </Link>
            ) : null}
            <p className="text-xs leading-5 text-slate-500">
              General membership activates automatically. Unit and family membership decisions are recorded with reviewer and timestamp.
            </p>
          </div>
        </Card>

        <Card title="Programs and attendance" description="Event attendance uses one static QR code for the whole event window.">
          <div className="space-y-3 text-sm text-slate-600">
            <p>QR codes are bound to a single attendance session and remain unchanged for that event. Duplicate check-ins are rejected, and corrections are audited.</p>
            <div className="flex flex-wrap gap-3">
              {hasPermissionAssignment(actor, ["programs:manage"]) ? <Link href="/admin/programs" className="btn-secondary">Program settings</Link> : null}
              {hasPermissionAssignment(actor, ["attendance:manage"]) ? <Link href="/admin/attendance" className="btn-secondary">Attendance settings</Link> : null}
            </div>
          </div>
        </Card>

        <Card title="Notifications and delivery" description="Member notifications are in-app and by email. Delivery failures do not block membership actions.">
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Email delivery</dt>
              <dd className="font-medium text-slate-900">{isEmailConfigured() ? "Configured" : "Not configured"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Member preferences</dt>
              <dd className="font-medium text-slate-900">Managed by each member</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-5 text-slate-500">Account and security notices are always delivered, even when optional notifications are turned off.</p>
        </Card>

        <Card title="Account and access" description="Account status changes and role assignments are restricted to authorized administrators.">
          <div className="space-y-3 text-sm">
            {hasPermissionAssignment(actor, ["members:manage", "members:manage.brothers", "members:manage.sisters"]) ? (
              <Link href="/admin/members" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 font-medium text-slate-700 hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                Member account status <span aria-hidden>→</span>
              </Link>
            ) : null}
            {hasPermissionAssignment(actor, ["accounts:deletion.review"]) || system ? (
              <Link href="/admin/account-deletion-requests" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 font-medium text-slate-700 hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                Account deletion requests <span aria-hidden>→</span>
              </Link>
            ) : null}
            {system ? (
              <Link href="/admin/system" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 font-medium text-slate-700 hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                Role assignments and system access <span aria-hidden>→</span>
              </Link>
            ) : null}
          </div>
        </Card>

        {system ? (
          <Card title="System status" description="Integration health only. Credentials are never shown in the interface.">
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">File storage</dt>
                <dd className="font-medium text-slate-900">{isStorageConfigured() ? "Configured" : "Not configured"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-medium text-slate-900">{isEmailConfigured() ? "Configured" : "Not configured"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Last storage snapshot</dt>
                <dd className="font-medium text-slate-900">{storage ? storage.capturedAt.toLocaleDateString("en-NG") : "No snapshot"}</dd>
              </div>
            </dl>
            <Link href="/admin/system" className="mt-4 inline-block text-sm font-semibold text-[var(--app-link)] hover:underline">
              Open system administration →
            </Link>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
