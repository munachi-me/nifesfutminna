import { prisma } from "@/lib/db/client";

export interface AuditEntry {
  actorId?: string | null;
  actorType?: "USER" | "SYSTEM";
  actorLabel?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  reason?: string;
  ipAddress?: string;
}

/**
 * Append-only audit trail. Audit rows are never updated or deleted by the
 * application; ordinary admins have no write path here (RBAC exposes
 * audit:read only).
 */
export async function recordAudit(entry: AuditEntry): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      actorType: entry.actorType ?? "USER",
      actorLabel: entry.actorLabel ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      before: entry.before === undefined ? undefined : JSON.parse(JSON.stringify(entry.before)),
      after: entry.after === undefined ? undefined : JSON.parse(JSON.stringify(entry.after)),
      reason: entry.reason,
      ipAddress: entry.ipAddress,
    },
  });
}
