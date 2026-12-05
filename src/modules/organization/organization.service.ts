import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { can, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields } from "@/lib/rbac/actor";

export async function updateUnit(
  actor: Actor,
  unitId: string,
  data: { name: string; alias?: string; headDesignation: string; description?: string; isActive: boolean },
) {
  if (!data.name.trim()) return { ok: false as const, reason: "NAME_REQUIRED" };
  if (!data.headDesignation.trim()) return { ok: false as const, reason: "DESIGNATION_REQUIRED" };
  const unit = await prisma.unit.findUnique({ where: { id: unitId } });
  if (!unit) return { ok: false as const, reason: "NOT_FOUND" };
  if (!can(actor, "units:manage", { campusId: unit.campusId, unitId: unit.id })) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  const updated = await prisma.unit.update({
    where: { id: unitId },
    data: {
      name: data.name.trim(),
      alias: data.alias?.trim() || null,
      headDesignation: data.headDesignation.trim(),
      description: data.description?.trim() || null,
      isActive: data.isActive,
    },
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "unit.update",
    entityType: "Unit",
    entityId: unitId,
    before: { name: unit.name, alias: unit.alias, isActive: unit.isActive },
    after: { name: updated.name, alias: updated.alias, isActive: updated.isActive },
  });
  return { ok: true as const };
}

export async function updateFamily(
  actor: Actor,
  familyId: string,
  data: { description?: string; isActive: boolean },
) {
  const family = await prisma.campusFamily.findUnique({ where: { id: familyId }, include: { identity: true } });
  if (!family) return { ok: false as const, reason: "NOT_FOUND" };
  if (!can(actor, "families:manage", { campusId: family.campusId, familyId: family.id })) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  const updated = await prisma.campusFamily.update({
    where: { id: familyId },
    data: { description: data.description?.trim() || null, isActive: data.isActive },
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "family.update",
    entityType: "CampusFamily",
    entityId: familyId,
    before: { description: family.description, isActive: family.isActive },
    after: { description: updated.description, isActive: updated.isActive },
  });
  return { ok: true as const };
}
