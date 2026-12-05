import { getCurrentActor } from "@/lib/auth/server";
import { can } from "@/lib/rbac/authorize";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function AdminSystem() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  if (!can(actor, "system:manage")) {
    return <EmptyState message="System administration is restricted to the Technical Super Admin." />;
  }
  const [backups, incidents, alerts, failedEmails] = await Promise.all([
    prisma.backupRun.findMany({ orderBy: { startedAt: "desc" }, take: 7 }),
    prisma.systemIncident.findMany({ where: { status: { not: "RESOLVED" } }, orderBy: { createdAt: "desc" } }),
    prisma.adminAlert.findMany({ orderBy: { createdAt: "desc" }, take: 10, where: { acknowledgedAt: null } }),
    prisma.emailDeliveryRecord.count({ where: { status: "FAILED" } }),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">System health</h1>
      <Card title="Recent backups">
        {backups.length === 0 ? <EmptyState message="No backup runs recorded yet (GitHub Actions workflow pending setup)." /> : (
          <ul className="list-disc pl-5 text-sm">{backups.map((b) => <li key={b.id}>{b.startedAt.toISOString()} — {b.status}</li>)}</ul>
        )}
      </Card>
      <Card title="Open incidents">{incidents.length === 0 ? <p className="text-sm text-slate-600">None.</p> : <ul className="list-disc pl-5 text-sm">{incidents.map((i) => <li key={i.id}>{i.severity}: {i.title}</li>)}</ul>}</Card>
      <Card title="Unacknowledged alerts">{alerts.length === 0 ? <p className="text-sm text-slate-600">None.</p> : <ul className="list-disc pl-5 text-sm">{alerts.map((a) => <li key={a.id}>{a.category}: {a.message}</li>)}</ul>}</Card>
      <Card title="Failed email deliveries"><p className="text-3xl font-bold">{failedEmails}</p></Card>
    </div>
  );
}
