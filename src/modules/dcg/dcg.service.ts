import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { can, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields } from "@/lib/rbac/actor";

/** DCG is campus-based and currently operates at GK campus only. */
export async function createDcgGroup(actor: Actor, data: { campusId: string; name: string; location?: string }) {
  if (!data.name.trim()) return { ok: false as const, reason: "NAME_REQUIRED" };
  const campus = await prisma.campus.findUnique({ where: { id: data.campusId } });
  if (!campus || campus.key !== "GK") return { ok: false as const, reason: "DCG_GK_ONLY" };
  if (!can(actor, "dcg:manage", { campusId: data.campusId })) return { ok: false as const, reason: "FORBIDDEN" };

  const group = await prisma.dcgGroup.upsert({
    where: { campusId_name: { campusId: data.campusId, name: data.name.trim() } },
    update: { location: data.location, isActive: true },
    create: { campusId: data.campusId, name: data.name.trim(), location: data.location },
  });
  await recordAudit({ ...actorAuditFields(actor), action: "dcg.group.create", entityType: "DcgGroup", entityId: group.id });
  return { ok: true as const, groupId: group.id };
}

export async function updateDcgGroup(actor: Actor, data: { groupId: string; name: string; location?: string; isActive: boolean }) {
  if (!data.name.trim()) return { ok: false as const, reason: "NAME_REQUIRED" };
  const group = await prisma.dcgGroup.findUnique({ where: { id: data.groupId }, include: { campus: true } });
  if (!group) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  if (group.campus.key !== "GK") return { ok: false as const, reason: "DCG_GK_ONLY" };
  if (!can(actor, "dcg:manage", { campusId: group.campusId })) return { ok: false as const, reason: "FORBIDDEN" };
  await prisma.dcgGroup.update({
    where: { id: data.groupId },
    data: { name: data.name.trim(), location: data.location ?? null, isActive: data.isActive },
  });
  await recordAudit({ ...actorAuditFields(actor), action: "dcg.group.update", entityType: "DcgGroup", entityId: data.groupId, before: { name: group.name, location: group.location }, after: { name: data.name.trim(), location: data.location ?? null, isActive: data.isActive } });
  return { ok: true as const };
}

export async function joinDcgGroup(actor: Actor, groupId: string) {
  if (actor.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_ACCOUNT" };
  const group = await prisma.dcgGroup.findUnique({ where: { id: groupId }, include: { campus: true } });
  if (!group || !group.isActive) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  if (group.campus.key !== "GK") return { ok: false as const, reason: "DCG_GK_ONLY" };
  if (actor.campusId !== group.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };
  await prisma.dcgMembership.upsert({
    where: { dcgGroupId_userId: { dcgGroupId: groupId, userId: actor.id } },
    update: {},
    create: { dcgGroupId: groupId, userId: actor.id },
  });
  return { ok: true as const };
}

export async function listDcgGroups(actor: Actor) {
  return prisma.dcgGroup.findMany({
    where: {
      campus: { key: "GK" },
      ...(can(actor, "system:manage") ? {} : { campusId: actor.campusId ?? "none" }),
    },
    include: { _count: { select: { memberships: true } } },
    orderBy: { name: "asc" },
  });
}
