import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db/client";
import { can, campusIdsFor, hasPermissionAssignment, type Actor } from "@/lib/rbac/authorize";
import { recordAudit } from "@/modules/audit/audit.service";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";

export function newCertificateCode(now = new Date()): string {
  return `NIFES-${now.getFullYear()}-${randomBytes(6).toString("hex").toUpperCase()}`;
}

export interface IssueCompletionInput {
  userId: string;
  programId?: string | null;
  title: string;
  completedAt?: Date;
  notes?: string | null;
}

export async function issueTrainingCompletion(actor: Actor, input: IssueCompletionInput) {
  if (!input.title.trim()) return { ok: false as const, reason: "TITLE_REQUIRED" };
  const user = await prisma.user.findUnique({ where: { id: input.userId }, select: { id: true, campusId: true, status: true } });
  if (!user) return { ok: false as const, reason: "MEMBER_NOT_FOUND" };
  if (!user.campusId) return { ok: false as const, reason: "MEMBER_CAMPUS_REQUIRED" };
  if (!can(actor, "members:manage", { campusId: user.campusId }) && !can(actor, "system:manage", {})) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }

  let programId: string | null = null;
  if (input.programId) {
    const program = await prisma.program.findUnique({ where: { id: input.programId }, select: { id: true } });
    if (!program) return { ok: false as const, reason: "PROGRAM_NOT_FOUND" };
    programId = program.id;
  }

  const completedAt = input.completedAt ?? new Date();
  if (Number.isNaN(completedAt.getTime())) return { ok: false as const, reason: "INVALID_DATE" };

  let certificateCode = newCertificateCode(completedAt);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const completion = await prisma.trainingCompletion.create({
        data: {
          userId: user.id,
          programId,
          title: input.title.trim(),
          completedAt,
          certificateCode,
          notes: input.notes?.trim() || null,
          issuedById: actorUserId(actor),
        },
      });
      await recordAudit({
        ...actorAuditFields(actor),
        action: "training.completion.issue",
        entityType: "TrainingCompletion",
        entityId: completion.id,
        after: { userId: user.id, title: completion.title, certificateCode },
      });
      return { ok: true as const, completionId: completion.id, certificateCode };
    } catch {
      certificateCode = newCertificateCode(completedAt);
    }
  }
  return { ok: false as const, reason: "CERTIFICATE_CODE_COLLISION" };
}

export async function listCompletionsForAdmin(actor: Actor, campusId?: string) {
  const system = can(actor, "system:manage", {});
  if (!system && !hasPermissionAssignment(actor, ["members:manage"])) return [];
  const where = campusId
    ? { user: { campusId } }
    : system
      ? {}
      : { user: { campusId: { in: campusIdsFor(actor, ["members:manage"]) } } };
  return prisma.trainingCompletion.findMany({
    where,
    include: { user: { select: { id: true, name: true, campus: { select: { name: true } } } }, program: { select: { title: true } } },
    orderBy: { completedAt: "desc" },
    take: 200,
  });
}

export async function listMemberCompletions(userId: string) {
  return prisma.trainingCompletion.findMany({
    where: { userId },
    orderBy: { completedAt: "desc" },
  });
}

export async function findCompletionByCode(code: string) {
  return prisma.trainingCompletion.findUnique({
    where: { certificateCode: code },
    include: { user: { select: { id: true, name: true, campusId: true, campus: { select: { name: true } } } }, program: { select: { title: true } } },
  });
}

export async function canDownloadCompletion(actor: Actor | null, completion: { userId: string; user: { campusId: string | null } }) {
  if (!actor) return false;
  if (actor.id === completion.userId) return true;
  if (!completion.user.campusId) return false;
  return can(actor, "members:manage", { campusId: completion.user.campusId });
}
