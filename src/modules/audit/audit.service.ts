import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { SUPER_ADMIN_ACTOR_ID } from "@/lib/rbac/actor";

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
  /** Optional stable key for callers that must not record the same logical event twice. */
  idempotencyKey?: string | null;
}

type AuditDatabase = Pick<Prisma.TransactionClient, "auditLog">;

/**
 * Append-only audit trail. Audit rows are never updated or deleted by the
 * application; ordinary admins have no write path here (RBAC exposes
 * audit:read only).
 */
export async function recordAudit(entry: AuditEntry, db: AuditDatabase = prisma): Promise<void> {
  // Defensive guard: the environment Super Administrator is not a User row.
  // Any caller that still passes the actor id directly must not break the FK.
  const environmentActor = entry.actorId === SUPER_ADMIN_ACTOR_ID;
  try {
    await db.auditLog.create({
      data: {
        actorId: environmentActor ? null : entry.actorId ?? null,
        actorType: environmentActor ? "SYSTEM" : entry.actorType ?? "USER",
        actorLabel: environmentActor ? entry.actorLabel ?? SUPER_ADMIN_ACTOR_ID : entry.actorLabel ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        before: entry.before === undefined ? undefined : JSON.parse(JSON.stringify(entry.before)),
        after: entry.after === undefined ? undefined : JSON.parse(JSON.stringify(entry.after)),
        reason: entry.reason,
        ipAddress: entry.ipAddress,
        idempotencyKey: entry.idempotencyKey ?? null,
      },
    });
  } catch (error) {
    if (entry.idempotencyKey && (error as { code?: string }).code === "P2002") return;
    throw error;
  }
}
