import { prisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { can, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { recordAudit } from "@/modules/audit/audit.service";

export type CampusTransferResult =
  | { ok: true; changed: boolean; fromCampusId: string | null; toCampusId: string }
  | { ok: false; reason: "NOT_FOUND" | "INVALID_CAMPUS" | "FORBIDDEN" };

/**
 * Moves a member between campuses on the SAME identity row.
 *
 * Campus is an attribute of a member, never part of their identity: this
 * function updates `User.campusId` in place, keeps the user id stable, and
 * never creates, copies or merges a member record. Unit, family, DCG, role,
 * tag and attendance relationships all hang off the user id and are left
 * untouched, so the member's history follows them to the new campus.
 *
 * GK and BOSSO stay distinct campuses; the transfer only rewrites which one
 * the member belongs to. Repeating a transfer to the member's current campus
 * is a no-op, and concurrent transfers converge on a single row (last write
 * wins) — they can never fork the identity.
 */
export async function transferMemberCampus(
  actor: Actor,
  userId: string,
  targetCampusKey: string,
  reason?: string | null,
): Promise<CampusTransferResult> {
  const key = normalizeCampusKey(targetCampusKey);
  if (!key) return { ok: false, reason: "INVALID_CAMPUS" };

  const [target, member] = await Promise.all([
    prisma.campus.findUnique({ where: { key } }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, campusId: true, gender: true, status: true },
    }),
  ]);
  if (!target) return { ok: false, reason: "INVALID_CAMPUS" };
  if (!member) return { ok: false, reason: "NOT_FOUND" };

  const allowed =
    can(actor, "system:manage") ||
    can(actor, "members:manage", { campusId: member.campusId, subjectGender: member.gender }) ||
    (member.gender === "MALE" &&
      can(actor, "members:manage.brothers", { campusId: member.campusId, subjectGender: "MALE" })) ||
    (member.gender === "FEMALE" &&
      can(actor, "members:manage.sisters", { campusId: member.campusId, subjectGender: "FEMALE" }));
  if (!allowed) return { ok: false, reason: "FORBIDDEN" };

  if (member.campusId === target.id) {
    return { ok: true, changed: false, fromCampusId: member.campusId, toCampusId: target.id };
  }

  await prisma.$transaction([
    // The identity row itself: one update, same id, no inserts anywhere.
    prisma.user.update({ where: { id: userId }, data: { campusId: target.id } }),
    // The canonical member role assignment tracks the campus scope.
    prisma.roleAssignment.updateMany({ where: { id: `member-${userId}` }, data: { campusId: target.id } }),
    prisma.profileChangeHistory.create({
      data: {
        userId,
        field: "campus",
        oldValue: member.campusId,
        newValue: target.id,
        actorId: actorUserId(actor),
      },
    }),
  ]);

  await recordAudit({
    ...actorAuditFields(actor),
    action: "member.campus_transfer",
    entityType: "User",
    entityId: userId,
    before: { campusId: member.campusId },
    after: { campusId: target.id },
    reason: reason?.trim() || `Campus transfer to ${target.name}`,
  });

  return { ok: true, changed: true, fromCampusId: member.campusId, toCampusId: target.id };
}
