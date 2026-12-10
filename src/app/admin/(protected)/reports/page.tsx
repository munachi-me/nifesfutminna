import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";
import type { ExportType } from "@/modules/reports";
import { scopedFindMany, superAdminCampusScope } from "@/lib/super-admin/campus-scope";

interface ReportCard {
  type: ExportType;
  title: string;
  description: string;
  href: string;
}

export default async function ReportsPage() {
  const actor = await getWorkspaceActor();
  if (!actor) return null;

  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const reports: ReportCard[] = [];
  if (hasPermissionAssignment(actor, ["members:read", "members:read.contact", "members:read.brothers", "members:read.sisters"])) {
    reports.push({ type: "members", title: "Members", description: "Active directory with contact fields only where separately authorised.", href: `${base}/members` });
  }
  if (hasPermissionAssignment(actor, ["attendance:manage", "attendance:mark", "attendance:correct"])) {
    reports.push({ type: "attendance", title: "Attendance", description: "Session records, statuses, methods and timestamps within your scope.", href: `${base}/attendance` });
  }
  if (hasPermissionAssignment(actor, ["programs:manage", "programs:approve"])) {
    reports.push({ type: "programs", title: "Programs", description: "Program schedule, scope, linked announcements and attendance coverage.", href: `${base}/programs` });
  }
  if (hasPermissionAssignment(actor, ["announcements:manage"])) {
    reports.push({ type: "announcements", title: "Announcements", description: "Publication status, audience, expiry and program links.", href: `${base}/announcements` });
  }
  if (hasPermissionAssignment(actor, ["services:manage", "services:review"])) {
    reports.push({ type: "services", title: "Service requests", description: "External requests, assigned units and status history.", href: `${base}/services` });
  }
  if (hasPermissionAssignment(actor, ["units:manage"])) {
    reports.push({ type: "units", title: "Units", description: "Unit configuration, head designations and membership counts.", href: `${base}/units` });
  }
  if (hasPermissionAssignment(actor, ["families:manage"])) {
    reports.push({ type: "families", title: "Forums", description: "Campus-specific forum records and membership totals.", href: `${base}/families` });
  }
  if (hasPermissionAssignment(actor, ["leadership:manage"]) || can(actor, "system:manage", {})) {
    reports.push({ type: "leadership", title: "Leadership history", description: "Campus positions, holders and effective dates.", href: `${base}/leadership` });
  }
  if (can(actor, "audit:read", {}) || can(actor, "system:manage", {})) {
    reports.push({ type: "audit", title: "Audit log", description: "Administrative actions, actors, entities and reasons.", href: `${base}/audit` });
  }
  if (can(actor, "system:manage", {})) {
    reports.push({ type: "emails", title: "Email delivery", description: "Queue status, provider acceptance, failures and retry counts.", href: `${base}/system/email` });
    reports.push({ type: "files", title: "Stored files", description: "Indexed Cloudinary assets, ownership, visibility and size.", href: `${base}/system/storage` });
    reports.push({ type: "cleanup-jobs", title: "Cleanup jobs", description: "Remote asset deletion outcomes, failures and retries.", href: `${base}/system/cleanup` });
    reports.push({ type: "deleted-members", title: "Deleted accounts", description: "Anonymised account references without personal identifiers.", href: `${base}/deleted-accounts` });
  }

  const canReadAllExports = can(actor, "audit:read", {}) || can(actor, "system:manage", {});
  const exportWhere = {
    action: "export.generate",
    ...(canReadAllExports ? {} : { actorId: actor.id }),
  };
  const recentExports = actor.isSuperAdmin
    ? await scopedFindMany(
        await superAdminCampusScope(),
        (db) => db.auditLog.findMany({
          where: exportWhere,
          orderBy: { createdAt: "desc" },
          take: 15,
          include: { actor: { select: { name: true } } },
        }),
        { sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(), take: 15 },
      )
    : await prisma.auditLog.findMany({
        where: exportWhere,
        orderBy: { createdAt: "desc" },
        take: 15,
        include: { actor: { select: { name: true } } },
      });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Reports & exports"
        title="Reporting centre"
        description="Server-generated exports with scope checks and audit records."
      />
      {reports.length === 0 ? <Notice tone="info">You do not currently hold a permission that includes exportable reporting data.</Notice> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {reports.map((report) => (
          <Card key={report.type} title={report.title} description={report.description} action={<Link href={report.href} className="text-xs font-semibold text-[var(--app-link)] hover:underline">Open section</Link>}>
            <ExportLinks type={report.type} label="Download" />
          </Card>
        ))}
      </div>

      <Card title="Recent exports" description="Audit events recorded when an administrator generated a report.">
        {recentExports.length === 0 ? <EmptyState message="No exports generated yet." /> : (
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {recentExports.map((entry) => {
              const detail = (entry.after ?? {}) as { type?: string; format?: string; rows?: number };
              return (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <div>
                    <p className="font-medium text-[var(--app-text-secondary)]">{detail.type ?? "Report"} · {detail.format?.toUpperCase() ?? "FILE"}</p>
                    <p className="text-xs text-[var(--app-text-muted)]">{entry.actor?.name ?? entry.actorLabel ?? "System"} · {detail.rows ?? "?"} row(s)</p>
                  </div>
                  <time className="text-xs text-[var(--app-text-subtle)]">{entry.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</time>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
