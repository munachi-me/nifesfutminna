import { getCurrentActor } from "@/lib/auth/server";
import { can } from "@/lib/rbac/authorize";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { redirect } from "next/navigation";

/** Audit log view: audit:read only. Rows are append-only — no edit/delete UI exists. */
export default async function AdminAudit() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  if (!can(actor, "audit:read")) {
    return <EmptyState message="You do not have permission to read the audit log." />;
  }
  const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div>
      <h1 className="text-xl font-bold">Audit log (append-only)</h1>
      <div className="mt-4 space-y-2">
        {logs.length === 0 ? <EmptyState message="No audit entries yet." /> : logs.map((l) => (
          <Card key={l.id}>
            <p className="font-mono text-xs">{l.createdAt.toISOString()} · {l.action} · {l.entityType}/{l.entityId.slice(0, 10)}{l.reason ? ` · reason: ${l.reason}` : ""}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
