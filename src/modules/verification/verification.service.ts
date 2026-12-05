import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { notify } from "@/modules/notifications/notification.service";
import { canVerifyStudents } from "@/lib/rbac/authorize";
import type { Actor } from "@/lib/rbac/authorize";
import { decideCase, resubmitCase, appealCase } from "./verification.rules";

export async function decideVerification(params: {
  actor: Actor;
  caseId: string;
  decision: "APPROVED" | "REJECTED";
  reason?: string;
}) {
  const kase = await prisma.studentVerificationCase.findUnique({ where: { id: params.caseId } });
  if (!kase) return { ok: false as const, reason: "NOT_FOUND" };

  // Scoped authority: own campus for campus roles; central/super via scope rules.
  if (!canVerifyStudents(params.actor, kase.campusId)) {
    await recordAudit({
      actorId: params.actor.id, action: "verification.decide.denied",
      entityType: "StudentVerificationCase", entityId: params.caseId,
      reason: "no scoped verification authority",
    });
    return { ok: false as const, reason: "FORBIDDEN" };
  }

  const result = decideCase(
    { status: kase.status as "PENDING" | "APPROVED" | "REJECTED" | "APPEALED", resubmissionCount: kase.resubmissionCount, flaggedForReview: kase.flaggedForReview },
    params.decision,
    params.reason,
  );
  if (!result.ok) return result;

  await prisma.studentVerificationCase.update({ where: { id: kase.id }, data: { status: result.status } });
  await prisma.verificationDecision.create({
    data: { caseId: kase.id, actorId: params.actor.id, decision: params.decision, reason: params.reason },
  });
  if (params.decision === "APPROVED") {
    await prisma.user.update({ where: { id: kase.userId }, data: { status: "VERIFIED" } });
  }
  await recordAudit({
    actorId: params.actor.id, action: "verification.decide",
    entityType: "StudentVerificationCase", entityId: kase.id,
    before: { status: kase.status }, after: { status: result.status }, reason: params.reason,
  });
  await notify({
    userId: kase.userId,
    title: params.decision === "APPROVED" ? "Student verification approved" : "Student verification rejected",
    body: params.decision === "REJECTED" ? `Reason: ${params.reason}. You may correct your details and resubmit, or appeal through campus leadership.` : "Welcome! Your member privileges are now active.",
    category: "VERIFICATION",
    email: true,
  });
  return { ok: true as const };
}

export async function resubmitVerification(actor: Actor, caseId: string, updates: { department?: string; level?: string; location?: string }) {
  const kase = await prisma.studentVerificationCase.findUnique({ where: { id: caseId } });
  if (!kase || kase.userId !== actor.id) return { ok: false as const, reason: "NOT_FOUND" };
  const result = resubmitCase({ status: kase.status as "PENDING" | "APPROVED" | "REJECTED" | "APPEALED", resubmissionCount: kase.resubmissionCount, flaggedForReview: kase.flaggedForReview });
  if (!result.ok) return result;
  await prisma.studentVerificationCase.update({
    where: { id: caseId },
    data: { status: "PENDING", resubmissionCount: { increment: 1 }, flaggedForReview: result.flagged, checklist: updates as object },
  });
  if (updates.level) {
    await prisma.academicLevelChange.create({
      data: { userId: actor.id, toLevel: updates.level, status: "PENDING" },
    });
  }
  return { ok: true as const, flagged: result.flagged };
}

export async function appealVerification(actor: Actor, caseId: string, statement: string) {
  const kase = await prisma.studentVerificationCase.findUnique({ where: { id: caseId } });
  if (!kase || kase.userId !== actor.id) return { ok: false as const, reason: "NOT_FOUND" };
  const result = appealCase({ status: kase.status as "PENDING" | "APPROVED" | "REJECTED" | "APPEALED", resubmissionCount: kase.resubmissionCount, flaggedForReview: kase.flaggedForReview });
  if (!result.ok) return result;
  await prisma.verificationAppeal.create({ data: { caseId, appellantId: actor.id, statement } });
  await prisma.studentVerificationCase.update({ where: { id: caseId }, data: { status: "APPEALED" } });
  await recordAudit({ actorId: actor.id, action: "verification.appeal", entityType: "StudentVerificationCase", entityId: caseId });
  return { ok: true as const };
}
