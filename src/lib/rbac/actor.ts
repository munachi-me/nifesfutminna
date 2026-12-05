import type { Actor } from "./authorize";

export const SUPER_ADMIN_ACTOR_ID = "super_admin";

/** Database user id for audit and foreign-key writes. Super Admin is env-only. */
export function actorUserId(actor: Actor): string | null {
  return actor.isSuperAdmin ? null : actor.id;
}

/** Human-readable label for non-user actors in append-only audit entries. */
export function actorAuditLabel(actor: Actor): string | undefined {
  return actor.isSuperAdmin ? "super_admin" : undefined;
}

/** Audit columns shared by every administrative write. */
export function actorAuditFields(actor: Actor) {
  return {
    actorId: actorUserId(actor),
    actorType: (actor.isSuperAdmin ? "SYSTEM" : "USER") as "SYSTEM" | "USER",
    actorLabel: actorAuditLabel(actor),
  };
}
