import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import {
  designationsForFamilyHead,
  designationsForPosition,
  designationsForUnitHead,
  DESIGNATION,
} from "@/lib/rbac/designations";

type TagDatabase = Pick<Prisma.TransactionClient, "tag" | "userTag">;

export interface TagScope {
  campusId?: string | null;
  unitId?: string | null;
  familyId?: string | null;
  dcgGroupId?: string | null;
}

async function tagId(key: string, db: TagDatabase = prisma): Promise<string | null> {
  const tag = await db.tag.findUnique({ where: { key } });
  return tag?.id ?? null;
}

export async function assignTag(params: {
  userId: string;
  key: string;
  scope: TagScope;
  assignedById?: string | null;
}, db: TagDatabase = prisma): Promise<void> {
  const id = await tagId(params.key, db);
  if (!id) return;
  const existing = await db.userTag.findFirst({
    where: {
      userId: params.userId,
      tagId: id,
      campusId: params.scope.campusId ?? null,
      unitId: params.scope.unitId ?? null,
      familyId: params.scope.familyId ?? null,
      dcgGroupId: params.scope.dcgGroupId ?? null,
      effectiveUntil: null,
    },
  });
  if (existing) return;
  await db.userTag.create({
    data: {
      userId: params.userId,
      tagId: id,
      campusId: params.scope.campusId ?? null,
      unitId: params.scope.unitId ?? null,
      familyId: params.scope.familyId ?? null,
      dcgGroupId: params.scope.dcgGroupId ?? null,
      assignedById: params.assignedById ?? null,
    },
  });
}

export async function endTag(params: {
  userId: string;
  key: string;
  scope: TagScope;
}, db: TagDatabase = prisma): Promise<void> {
  const id = await tagId(params.key, db);
  if (!id) return;
  await db.userTag.updateMany({
    where: {
      userId: params.userId,
      tagId: id,
      campusId: params.scope.campusId ?? null,
      unitId: params.scope.unitId ?? null,
      familyId: params.scope.familyId ?? null,
      dcgGroupId: params.scope.dcgGroupId ?? null,
      effectiveUntil: null,
    },
    data: { effectiveUntil: new Date() },
  });
}

export async function syncPositionTags(params: {
  userId: string;
  campusId: string;
  positionKey: string;
  assignedById?: string | null;
}): Promise<void> {
  for (const key of designationsForPosition(params.positionKey)) {
    await assignTag({
      userId: params.userId,
      key,
      scope: { campusId: params.campusId },
      assignedById: params.assignedById,
    });
  }
}

export async function removePositionTags(params: {
  userId: string;
  campusId: string;
  positionKey: string;
}): Promise<void> {
  for (const key of designationsForPosition(params.positionKey)) {
    await endTag({ userId: params.userId, key, scope: { campusId: params.campusId } });
  }
}

/**
 * Family LC designations. The FYB Cord is the same person as the 500L
 * Family LC: no second appointment, no second family-head record.
 */
export async function syncFamilyHeadTags(params: {
  userId: string;
  familyId: string;
  campusId: string;
  familyLevel: string;
  assignedById?: string | null;
}, db: TagDatabase = prisma): Promise<void> {
  for (const key of designationsForFamilyHead(params.familyLevel)) {
    await assignTag({
      userId: params.userId,
      key,
      scope: { campusId: params.campusId, familyId: params.familyId },
      assignedById: params.assignedById,
    }, db);
  }
  if (params.familyLevel !== "500") {
    await endTag({
      userId: params.userId,
      key: DESIGNATION.FYB_CORD,
      scope: { campusId: params.campusId, familyId: params.familyId },
    }, db);
  }
}

export async function syncUnitHeadTag(params: {
  userId: string;
  unitId: string;
  campusId: string;
  assignedById?: string | null;
}): Promise<void> {
  for (const key of designationsForUnitHead()) {
    await assignTag({
      userId: params.userId,
      key,
      scope: { campusId: params.campusId, unitId: params.unitId },
      assignedById: params.assignedById,
    });
  }
}

export async function removeUnitHeadTag(params: { userId: string; unitId: string; campusId: string }): Promise<void> {
  for (const key of designationsForUnitHead()) {
    await endTag({
      userId: params.userId,
      key,
      scope: { campusId: params.campusId, unitId: params.unitId },
    });
  }
}

export async function syncUnitExecutiveTag(params: {
  userId: string;
  unitId: string;
  campusId: string;
  assignedById?: string | null;
}): Promise<void> {
  await assignTag({
    userId: params.userId,
    key: DESIGNATION.UNIT_EXECUTIVE,
    scope: { campusId: params.campusId, unitId: params.unitId },
    assignedById: params.assignedById,
  });
}

export async function removeUnitExecutiveTag(params: { userId: string; unitId: string; campusId: string }): Promise<void> {
  await endTag({
    userId: params.userId,
    key: DESIGNATION.UNIT_EXECUTIVE,
    scope: { campusId: params.campusId, unitId: params.unitId },
  });
}

export async function syncFamilyExecutiveTag(params: {
  userId: string;
  familyId: string;
  campusId: string;
  assignedById?: string | null;
}): Promise<void> {
  await assignTag({
    userId: params.userId,
    key: DESIGNATION.FAMILY_EXECUTIVE,
    scope: { campusId: params.campusId, familyId: params.familyId },
    assignedById: params.assignedById,
  });
}

export async function removeFamilyExecutiveTag(params: { userId: string; familyId: string; campusId: string }): Promise<void> {
  await endTag({
    userId: params.userId,
    key: DESIGNATION.FAMILY_EXECUTIVE,
    scope: { campusId: params.campusId, familyId: params.familyId },
  });
}
