import type { DcgCellType, DcgGenderComposition, DcgMembershipStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { can, type Actor, type ResourceScope } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { notify } from "@/modules/notifications/services/notification.service";
import { createAnnouncement, type CreateAnnouncementInput } from "@/modules/announcements/announcement.service";
import { createProgram, updateProgram } from "@/modules/programs/programs.service";
import { deleteFile, uploadFile } from "@/modules/files/files.service";
import type { AnnouncementAudience } from "@/modules/announcements/announcement.rules";

export const DCG_CAMPUS_KEY = "GK";

export const DCG_CELL_TYPES = ["ON_CAMPUS", "OFF_CAMPUS"] as const;
export const DCG_GENDER_COMPOSITIONS = ["MALE_ONLY", "FEMALE_ONLY", "MIXED"] as const;
export const DCG_MEMBERSHIP_STATUSES = ["PENDING", "ACTIVE", "REJECTED", "REMOVED"] as const;

const publicMemberSelect = {
  id: true,
  name: true,
  department: true,
  academicLevel: true,
  photoFileId: true,
} as const;

const adminMemberSelect = {
  ...publicMemberSelect,
  email: true,
  phone: true,
  gender: true,
  campusId: true,
} as const;

export interface DcgCellFilters {
  q?: string;
  cellType?: DcgCellType;
  genderComposition?: DcgGenderComposition;
  includeInactive?: boolean;
}

export interface DcgGroupInput {
  name: string;
  description?: string | null;
  cellType?: DcgCellType;
  genderComposition?: DcgGenderComposition;
  locationName?: string | null;
  locationAddress?: string | null;
  locationDescription?: string | null;
  mapUrl?: string | null;
  meetingSchedule?: string | null;
}

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function isDcgCellType(value: string | null | undefined): value is DcgCellType {
  return DCG_CELL_TYPES.includes(value as DcgCellType);
}

export function isDcgGenderComposition(value: string | null | undefined): value is DcgGenderComposition {
  return DCG_GENDER_COMPOSITIONS.includes(value as DcgGenderComposition);
}

export function isDcgMembershipStatus(value: string | null | undefined): value is DcgMembershipStatus {
  return DCG_MEMBERSHIP_STATUSES.includes(value as DcgMembershipStatus);
}

/** Gender restrictions are enforced on the server, not only in the UI. */
export function isGenderEligible(
  composition: DcgGenderComposition,
  gender: "MALE" | "FEMALE" | null | undefined,
): boolean {
  if (composition === "MIXED") return true;
  if (!gender) return false;
  return composition === "MALE_ONLY" ? gender === "MALE" : gender === "FEMALE";
}

export function dcgScope(group: { campusId: string; id: string }): ResourceScope {
  return { campusId: group.campusId, dcgGroupId: group.id };
}

/** Campus DCG administration (President, Vice-President, Super Administrator). */
export function canManageDcgWide(actor: Actor, campusId: string): boolean {
  return can(actor, "dcg:manage", { campusId });
}

/** The assigned facilitator may operate one cell, never another cell. */
export function canManageDcgCell(actor: Actor, group: { campusId: string; id: string }): boolean {
  return (
    can(actor, "dcg:manage", { campusId: group.campusId }) ||
    can(actor, "dcg:cell.manage", dcgScope(group))
  );
}

export function canManageDcgFacilitators(actor: Actor, campusId: string): boolean {
  return can(actor, "dcg:facilitator.manage", { campusId });
}

export function canManageDcgWideContent(actor: Actor, campusId: string): boolean {
  return can(actor, "dcg:content.manage", { campusId });
}

export function canManageDcgMembership(actor: Actor, group: { campusId: string; id: string }): boolean {
  return (
    can(actor, "dcg:membership.decide", { campusId: group.campusId }) ||
    can(actor, "dcg:membership.decide", dcgScope(group)) ||
    canManageDcgCell(actor, group)
  );
}

export function canManageDcgMeetings(actor: Actor, group: { campusId: string; id: string }): boolean {
  return canManageDcgCell(actor, group) || can(actor, "programs:manage", dcgScope(group));
}

function groupWhere(filters: DcgCellFilters): Prisma.DcgGroupWhereInput {
  const q = filters.q?.trim();
  return {
    ...(filters.includeInactive ? {} : { isActive: true }),
    ...(filters.cellType ? { cellType: filters.cellType } : {}),
    ...(filters.genderComposition ? { genderComposition: filters.genderComposition } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { locationName: { contains: q, mode: "insensitive" } },
            { locationAddress: { contains: q, mode: "insensitive" } },
            { locationDescription: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
}

export async function listDcgCellsForMember(actor: Actor, filters: DcgCellFilters = {}) {
  const memberships = await prisma.dcgMembership.findMany({
    where: { userId: actor.id },
    select: { dcgGroupId: true, status: true },
  });
  const membershipByGroup = new Map(memberships.map((membership) => [membership.dcgGroupId, membership.status]));
  const groups = await prisma.dcgGroup.findMany({
    where: {
      campusId: actor.campusId ?? "none",
      ...groupWhere(filters),
    },
    include: {
      campus: { select: { id: true, key: true, name: true } },
      facilitatorAssignments: {
        where: { endedAt: null },
        include: { user: { select: publicMemberSelect } },
      },
      _count: { select: { memberships: { where: { status: "ACTIVE" } } } },
    },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });

  return groups.map((group) => ({
    ...group,
    facilitator: group.facilitatorAssignments[0]?.user ?? null,
    memberCount: group._count.memberships,
    membershipStatus: membershipByGroup.get(group.id) ?? null,
  }));
}

export async function getDcgFacilitatorCells(actor: Actor) {
  const assignments = await prisma.dcgFacilitatorAssignment.findMany({
    where: { userId: actor.id, endedAt: null, dcgGroup: { isActive: true } },
    include: {
      dcgGroup: {
        include: {
          campus: { select: { id: true, key: true, name: true } },
          _count: {
            select: {
              memberships: { where: { status: "ACTIVE" } },
            },
          },
        },
      },
    },
    orderBy: { startedAt: "asc" },
  });
  return assignments.map((assignment) => ({
    ...assignment.dcgGroup,
    memberCount: assignment.dcgGroup._count.memberships,
    assignmentStartedAt: assignment.startedAt,
  }));
}

export async function isDcgFacilitator(userId: string, groupId?: string): Promise<boolean> {
  return Boolean(
    await prisma.dcgFacilitatorAssignment.findFirst({
      where: { userId, endedAt: null, ...(groupId ? { dcgGroupId: groupId } : {}) },
      select: { id: true },
    }),
  );
}

async function loadDcgCell(groupId: string, includeAllMemberships: boolean) {
  return prisma.dcgGroup.findUnique({
    where: { id: groupId },
    include: {
      campus: { select: { id: true, key: true, name: true } },
      facilitatorAssignments: {
        where: { endedAt: null },
        include: { user: { select: adminMemberSelect } },
      },
      memberships: {
        where: includeAllMemberships ? { status: { not: "REMOVED" } } : { status: "ACTIVE" },
        include: {
          user: { select: includeAllMemberships ? adminMemberSelect : publicMemberSelect },
          decidedBy: { select: { id: true, name: true } },
        },
        orderBy: [{ status: "asc" }, { joinedAt: "asc" }],
      },
      programs: {
        where: { scope: "DCG", ...(includeAllMemberships ? {} : { status: { not: "CANCELLED" } }) },
        include: {
          attendanceSessions: {
            select: { id: true, status: true, windowStart: true, windowEnd: true, title: true },
            orderBy: { windowStart: "desc" },
          },
        },
        orderBy: { startsAt: "desc" },
        take: 50,
      },
      announcements: {
        where: {
          status: "PUBLISHED",
          OR: [
            { audience: "DCG", dcgGroupId: groupId },
            { audience: "DCG_ALL" },
          ],
          AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }],
        },
        include: {
          files: { where: { visibility: { not: "QUARANTINED" } } },
        },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 50,
      },
      files: {
        where: {
          category: "DCG_RESOURCE",
          visibility: { not: "QUARANTINED" },
          OR: [{ scopeDcgGroupId: groupId }, { scopeDcgGroupId: null }],
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      },
    },
  });
}

export type DcgCellRecord = NonNullable<Awaited<ReturnType<typeof loadDcgCell>>>;

export async function getDcgCellForMember(actor: Actor, groupId: string) {
  const group = await loadDcgCell(groupId, false);
  if (!group) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  const facilitator = group.facilitatorAssignments.some((assignment) => assignment.userId === actor.id);
  const member = group.memberships.some((membership) => membership.userId === actor.id);
  const manage = canManageDcgCell(actor, group);
  if (!member && !facilitator && !manage) return { ok: false as const, reason: "FORBIDDEN" };

  const pending = await prisma.dcgMembership.findUnique({
    where: { dcgGroupId_userId: { dcgGroupId: groupId, userId: actor.id } },
    select: { status: true, reviewRequired: true },
  });

  return {
    ok: true as const,
    group,
    facilitator,
    member,
    manage,
    membershipStatus: pending?.status ?? null,
    reviewRequired: pending?.reviewRequired ?? false,
  };
}

export async function getDcgCellForAdmin(actor: Actor, groupId: string) {
  const group = await loadDcgCell(groupId, true);
  if (!group) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  if (!canManageDcgCell(actor, group)) return { ok: false as const, reason: "FORBIDDEN" };
  return {
    ok: true as const,
    group,
    facilitator: group.facilitatorAssignments.some((assignment) => assignment.userId === actor.id),
    manageWide: canManageDcgWide(actor, group.campusId),
    canAssignFacilitator: canManageDcgFacilitators(actor, group.campusId),
  };
}

export async function listDcgCellsForAdmin(actor: Actor, campusId: string, filters: DcgCellFilters = {}) {
  const wide = canManageDcgWide(actor, campusId);
  const assigned = await prisma.dcgFacilitatorAssignment.findMany({
    where: { userId: actor.id, endedAt: null },
    select: { dcgGroupId: true },
  });
  if (!wide && assigned.length === 0) return [];

  const groups = await prisma.dcgGroup.findMany({
    where: {
      campusId,
      ...(wide ? {} : { id: { in: assigned.map((assignment) => assignment.dcgGroupId) } }),
      ...groupWhere({ ...filters, includeInactive: filters.includeInactive ?? wide }),
    },
    include: {
      facilitatorAssignments: {
        where: { endedAt: null },
        include: { user: { select: publicMemberSelect } },
      },
      _count: {
        select: {
          memberships: { where: { status: "ACTIVE" } },
          programs: { where: { scope: "DCG", startsAt: { gte: new Date() }, status: { notIn: ["CANCELLED", "COMPLETED"] } } },
        },
      },
    },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });

  const pendingCounts = await prisma.dcgMembership.groupBy({
    by: ["dcgGroupId"],
    where: { dcgGroupId: { in: groups.map((group) => group.id) }, status: "PENDING" },
    _count: { _all: true },
  });
  const pendingByGroup = new Map(pendingCounts.map((row) => [row.dcgGroupId, row._count._all]));

  return groups.map((group) => ({
    ...group,
    facilitator: group.facilitatorAssignments[0]?.user ?? null,
    memberCount: group._count.memberships,
    upcomingMeetings: group._count.programs,
    pendingApplications: pendingByGroup.get(group.id) ?? 0,
  }));
}

export async function createDcgGroup(actor: Actor, input: DcgGroupInput & { campusId: string }) {
  const name = input.name.trim();
  if (!name) return { ok: false as const, reason: "NAME_REQUIRED" };
  if (!canManageDcgWide(actor, input.campusId)) return { ok: false as const, reason: "FORBIDDEN" };
  const campus = await prisma.campus.findUnique({ where: { id: input.campusId } });
  if (!campus) return { ok: false as const, reason: "CAMPUS_NOT_FOUND" };
  if (campus.key !== DCG_CAMPUS_KEY) return { ok: false as const, reason: "DCG_GK_ONLY" };

  try {
    const group = await prisma.dcgGroup.create({
      data: {
        campusId: input.campusId,
        name,
        description: clean(input.description),
        cellType: input.cellType ?? "ON_CAMPUS",
        genderComposition: input.genderComposition ?? "MIXED",
        locationName: clean(input.locationName),
        location: clean(input.locationName),
        locationAddress: clean(input.locationAddress),
        locationDescription: clean(input.locationDescription),
        mapUrl: clean(input.mapUrl),
        meetingSchedule: clean(input.meetingSchedule),
      },
    });
    await recordAudit({
      ...actorAuditFields(actor),
      action: "dcg.group.create",
      entityType: "DcgGroup",
      entityId: group.id,
      after: { name: group.name, cellType: group.cellType, genderComposition: group.genderComposition },
    });
    return { ok: true as const, groupId: group.id };
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return { ok: false as const, reason: "NAME_EXISTS" };
    throw error;
  }
}

export async function updateDcgGroup(actor: Actor, groupId: string, input: DcgGroupInput) {
  const group = await prisma.dcgGroup.findUnique({ where: { id: groupId } });
  if (!group) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  if (!canManageDcgWide(actor, group.campusId)) return { ok: false as const, reason: "FORBIDDEN" };
  const name = input.name.trim();
  if (!name) return { ok: false as const, reason: "NAME_REQUIRED" };
  const genderComposition = input.genderComposition ?? group.genderComposition;
  const cellType = input.cellType ?? group.cellType;

  let updated;
  try {
    updated = await prisma.dcgGroup.update({
      where: { id: groupId },
      data: {
        name,
        description: clean(input.description),
        cellType,
        genderComposition,
        locationName: clean(input.locationName),
        location: clean(input.locationName),
        locationAddress: clean(input.locationAddress),
        locationDescription: clean(input.locationDescription),
        mapUrl: clean(input.mapUrl),
        meetingSchedule: clean(input.meetingSchedule),
      },
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return { ok: false as const, reason: "NAME_EXISTS" };
    throw error;
  }

  let reviewConflicts = 0;
  if (genderComposition !== group.genderComposition) {
    const memberships = await prisma.dcgMembership.findMany({
      where: { dcgGroupId: groupId, status: { in: ["ACTIVE", "PENDING"] } },
      select: { id: true, user: { select: { gender: true } } },
    });
    const conflicting = memberships.filter((membership) => !isGenderEligible(genderComposition, membership.user.gender));
    reviewConflicts = conflicting.length;
    if (conflicting.length > 0) {
      await prisma.dcgMembership.updateMany({
        where: { id: { in: conflicting.map((membership) => membership.id) } },
        data: { reviewRequired: true },
      });
    }
  }

  await recordAudit({
    ...actorAuditFields(actor),
    action: "dcg.group.update",
    entityType: "DcgGroup",
    entityId: groupId,
    before: {
      name: group.name,
      cellType: group.cellType,
      genderComposition: group.genderComposition,
    },
    after: { name: updated.name, cellType: updated.cellType, genderComposition: updated.genderComposition },
  });

  return { ok: true as const, reviewConflicts };
}

export async function setDcgGroupActive(actor: Actor, groupId: string, active: boolean) {
  const group = await prisma.dcgGroup.findUnique({ where: { id: groupId } });
  if (!group) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  if (!canManageDcgWide(actor, group.campusId)) return { ok: false as const, reason: "FORBIDDEN" };
  await prisma.dcgGroup.update({
    where: { id: groupId },
    data: { isActive: active, archivedAt: active ? null : new Date() },
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: active ? "dcg.group.activate" : "dcg.group.archive",
    entityType: "DcgGroup",
    entityId: groupId,
    before: { isActive: group.isActive },
    after: { isActive: active },
  });
  return { ok: true as const };
}

export async function assignDcgFacilitator(params: {
  actor: Actor;
  groupId: string;
  userId: string;
  notes?: string;
}) {
  const group = await prisma.dcgGroup.findUnique({ where: { id: params.groupId } });
  if (!group) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  if (!canManageDcgFacilitators(params.actor, group.campusId)) return { ok: false as const, reason: "FORBIDDEN" };
  const user = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (user.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_MEMBER" };
  if (user.campusId !== group.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };
  if (!isGenderEligible(group.genderComposition, user.gender)) {
    return { ok: false as const, reason: "GENDER_MISMATCH" };
  }

  const role = await prisma.role.findUnique({ where: { key: "DCG_FACILITATOR" } });
  if (!role) return { ok: false as const, reason: "ROLE_NOT_CONFIGURED" };

  const current = await prisma.dcgFacilitatorAssignment.findMany({
    where: { dcgGroupId: group.id, endedAt: null },
  });

  await prisma.$transaction(async (tx) => {
    for (const assignment of current) {
      if (assignment.userId === params.userId) continue;
      await tx.dcgFacilitatorAssignment.update({ where: { id: assignment.id }, data: { endedAt: new Date() } });
      await tx.roleAssignment.updateMany({
        where: {
          userId: assignment.userId,
          roleId: role.id,
          scopeType: "DCG",
          dcgGroupId: group.id,
          effectiveUntil: null,
        },
        data: { effectiveUntil: new Date() },
      });
    }

    if (!current.some((assignment) => assignment.userId === params.userId)) {
      await tx.dcgFacilitatorAssignment.create({
        data: {
          dcgGroupId: group.id,
          userId: params.userId,
          assignedById: actorUserId(params.actor),
          notes: clean(params.notes) ?? undefined,
        },
      });
    }

    const existingRole = await tx.roleAssignment.findFirst({
      where: { userId: params.userId, roleId: role.id, dcgGroupId: group.id, effectiveUntil: null },
    });
    if (!existingRole) {
      await tx.roleAssignment.create({
        data: {
          userId: params.userId,
          roleId: role.id,
          scopeType: "DCG",
          campusId: group.campusId,
          dcgGroupId: group.id,
          grantedById: actorUserId(params.actor),
        },
      });
    }

    await endOtherActiveDcgMemberships(tx, params.userId, group.id, actorUserId(params.actor));
    await tx.dcgMembership.upsert({
      where: { dcgGroupId_userId: { dcgGroupId: group.id, userId: params.userId } },
      update: {
        status: "ACTIVE",
        decidedAt: new Date(),
        decidedById: actorUserId(params.actor),
        reviewRequired: false,
      },
      create: {
        dcgGroupId: group.id,
        userId: params.userId,
        status: "ACTIVE",
        decidedAt: new Date(),
        decidedById: actorUserId(params.actor),
      },
    });
  });

  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "dcg.facilitator.assign",
    entityType: "DcgGroup",
    entityId: group.id,
    before: { facilitators: current.map((assignment) => assignment.userId) },
    after: { facilitator: params.userId },
    reason: params.notes,
  });
  await notify({
    userId: params.userId,
    title: "DCG facilitator assignment",
    body: `You are now the facilitator of ${group.name}.`,
    category: "MEMBERSHIP",
    context: "ADMIN",
    scope: { type: "DCG", id: group.id, campusId: group.campusId },
    email: true,
  }).catch(() => undefined);
  return { ok: true as const };
}

export async function removeDcgFacilitator(actor: Actor, groupId: string) {
  const group = await prisma.dcgGroup.findUnique({ where: { id: groupId } });
  if (!group) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  if (!canManageDcgFacilitators(actor, group.campusId)) return { ok: false as const, reason: "FORBIDDEN" };
  const role = await prisma.role.findUnique({ where: { key: "DCG_FACILITATOR" } });
  const current = await prisma.dcgFacilitatorAssignment.findMany({
    where: { dcgGroupId: groupId, endedAt: null },
  });
  await prisma.$transaction(async (tx) => {
    await tx.dcgFacilitatorAssignment.updateMany({
      where: { dcgGroupId: groupId, endedAt: null },
      data: { endedAt: new Date() },
    });
    if (role) {
      await tx.roleAssignment.updateMany({
        where: { roleId: role.id, scopeType: "DCG", dcgGroupId: groupId, effectiveUntil: null },
        data: { effectiveUntil: new Date() },
      });
    }
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "dcg.facilitator.remove",
    entityType: "DcgGroup",
    entityId: groupId,
    before: { facilitators: current.map((assignment) => assignment.userId) },
  });
  return { ok: true as const };
}


async function activeDcgMembership(userId: string, excludeGroupId?: string) {
  return prisma.dcgMembership.findFirst({
    where: {
      userId,
      status: "ACTIVE",
      ...(excludeGroupId ? { dcgGroupId: { not: excludeGroupId } } : {}),
    },
    include: { dcgGroup: { select: { id: true, name: true } } },
  });
}

async function endOtherActiveDcgMemberships(
  tx: Prisma.TransactionClient,
  userId: string,
  keepGroupId: string,
  actorId: string | null,
) {
  const others = await tx.dcgMembership.findMany({
    where: { userId, status: "ACTIVE", dcgGroupId: { not: keepGroupId } },
    select: { id: true, dcgGroupId: true },
  });
  if (others.length === 0) return [];
  await tx.dcgMembership.updateMany({
    where: { id: { in: others.map((membership) => membership.id) } },
    data: {
      status: "REMOVED",
      decidedAt: new Date(),
      decidedById: actorId,
      reviewRequired: false,
      note: "Transferred to another DCG cell",
    },
  });
  const role = await tx.role.findUnique({ where: { key: "DCG_FACILITATOR" } });
  if (role) {
    await tx.dcgFacilitatorAssignment.updateMany({
      where: { userId, dcgGroupId: { in: others.map((membership) => membership.dcgGroupId) }, endedAt: null },
      data: { endedAt: new Date() },
    });
    await tx.roleAssignment.updateMany({
      where: {
        userId,
        roleId: role.id,
        scopeType: "DCG",
        dcgGroupId: { in: others.map((membership) => membership.dcgGroupId) },
        effectiveUntil: null,
      },
      data: { effectiveUntil: new Date() },
    });
  }
  return others;
}

function isUniqueConstraintError(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "P2002");
}

export async function requestDcgMembership(params: {
  actor: Actor;
  groupId: string;
  note?: string;
}) {
  const group = await prisma.dcgGroup.findUnique({ where: { id: params.groupId } });
  if (!group || !group.isActive) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  if (params.actor.campusId !== group.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };
  if (!isGenderEligible(group.genderComposition, params.actor.gender)) {
    return { ok: false as const, reason: "GENDER_MISMATCH" };
  }

  const existing = await prisma.dcgMembership.findUnique({
    where: { dcgGroupId_userId: { dcgGroupId: group.id, userId: params.actor.id } },
  });
  if (existing?.status === "ACTIVE") return { ok: false as const, reason: "ALREADY_MEMBER" };
  const activeElsewhere = await activeDcgMembership(params.actor.id, group.id);
  if (activeElsewhere) {
    return { ok: false as const, reason: "ALREADY_IN_CELL", currentGroupId: activeElsewhere.dcgGroupId, currentGroupName: activeElsewhere.dcgGroup.name };
  }
  if (existing?.status === "PENDING") return { ok: false as const, reason: "ALREADY_PENDING" };

  await prisma.dcgMembership.upsert({
    where: { dcgGroupId_userId: { dcgGroupId: group.id, userId: params.actor.id } },
    update: {
      status: "PENDING",
      requestedAt: new Date(),
      decidedAt: null,
      decidedById: null,
      reviewRequired: false,
      note: clean(params.note) ?? undefined,
    },
    create: {
      dcgGroupId: group.id,
      userId: params.actor.id,
      status: "PENDING",
      note: clean(params.note) ?? undefined,
    },
  });
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "dcg.membership.request",
    entityType: "DcgGroup",
    entityId: group.id,
    after: { userId: params.actor.id, status: "PENDING" },
  });

  const facilitators = await prisma.dcgFacilitatorAssignment.findMany({
    where: { dcgGroupId: group.id, endedAt: null },
    select: { userId: true },
  });
  await Promise.all(
    facilitators.map((facilitator) =>
      notify({
        userId: facilitator.userId,
        title: "New DCG membership request",
        body: `A member requested to join ${group.name}.`,
        category: "MEMBERSHIP",
        context: "ADMIN",
        scope: { type: "DCG", id: group.id, campusId: group.campusId },
        link: `/admin/dcg`,
        email: true,
      }).catch(() => undefined),
    ),
  );

  return { ok: true as const };
}

/** Backwards-compatible alias for the original join action. */
export const joinDcgGroup = (actor: Actor, groupId: string) => requestDcgMembership({ actor, groupId });

export async function addDcgMember(params: {
  actor: Actor;
  groupId: string;
  userId: string;
}) {
  const group = await prisma.dcgGroup.findUnique({ where: { id: params.groupId } });
  if (!group || !group.isActive) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  if (!canManageDcgMembership(params.actor, group)) return { ok: false as const, reason: "FORBIDDEN" };
  const user = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (user.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_MEMBER" };
  if (user.campusId !== group.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };
  if (!isGenderEligible(group.genderComposition, user.gender)) {
    return { ok: false as const, reason: "GENDER_MISMATCH" };
  }

  const activeElsewhere = await activeDcgMembership(user.id, group.id);
  if (activeElsewhere && !canManageDcgWide(params.actor, group.campusId)) {
    return { ok: false as const, reason: "ALREADY_IN_CELL", currentGroupId: activeElsewhere.dcgGroupId, currentGroupName: activeElsewhere.dcgGroup.name };
  }

  try {
    await prisma.$transaction(async (tx) => {
      if (activeElsewhere) {
        await endOtherActiveDcgMemberships(tx, user.id, group.id, actorUserId(params.actor));
      }
      await tx.dcgMembership.upsert({
        where: { dcgGroupId_userId: { dcgGroupId: group.id, userId: user.id } },
        update: {
          status: "ACTIVE",
          decidedAt: new Date(),
          decidedById: actorUserId(params.actor),
          reviewRequired: false,
        },
        create: {
          dcgGroupId: group.id,
          userId: user.id,
          status: "ACTIVE",
          decidedAt: new Date(),
          decidedById: actorUserId(params.actor),
        },
      });
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) return { ok: false as const, reason: "ALREADY_IN_CELL" };
    throw error;
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: activeElsewhere ? "dcg.membership.transfer" : "dcg.membership.add",
    entityType: "DcgGroup",
    entityId: group.id,
    before: activeElsewhere ? { fromGroupId: activeElsewhere.dcgGroupId } : undefined,
    after: { userId: user.id, status: "ACTIVE" },
  });
  await notify({
    userId: user.id,
    title: "Added to a DCG cell",
    body: `You have been added to ${group.name}.`,
    category: "MEMBERSHIP",
    link: `/dcg/${group.id}`,
    email: true,
  }).catch(() => undefined);
  return { ok: true as const };
}

export async function decideDcgMembership(params: {
  actor: Actor;
  membershipId: string;
  status: "ACTIVE" | "REJECTED";
  note?: string;
}) {
  const membership = await prisma.dcgMembership.findUnique({
    where: { id: params.membershipId },
    include: { dcgGroup: true, user: { select: { gender: true } } },
  });
  if (!membership) return { ok: false as const, reason: "NOT_FOUND" };
  if (!canManageDcgMembership(params.actor, membership.dcgGroup)) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  if (membership.status !== "PENDING") return { ok: false as const, reason: "ALREADY_DECIDED" };
  if (params.status === "ACTIVE" && !isGenderEligible(membership.dcgGroup.genderComposition, membership.user.gender)) {
    return { ok: false as const, reason: "GENDER_MISMATCH" };
  }
  if (params.status === "ACTIVE") {
    const activeElsewhere = await activeDcgMembership(membership.userId, membership.dcgGroupId);
    if (activeElsewhere) {
      return { ok: false as const, reason: "ALREADY_IN_CELL", currentGroupId: activeElsewhere.dcgGroupId, currentGroupName: activeElsewhere.dcgGroup.name };
    }
  }

  try {
    await prisma.dcgMembership.update({
      where: { id: membership.id },
      data: {
        status: params.status,
        decidedAt: new Date(),
        decidedById: actorUserId(params.actor),
        reviewRequired: false,
        note: clean(params.note) ?? membership.note,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) return { ok: false as const, reason: "ALREADY_IN_CELL" };
    throw error;
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "dcg.membership.decide",
    entityType: "DcgMembership",
    entityId: membership.id,
    before: { status: membership.status },
    after: { status: params.status },
    reason: params.note,
  });
  await notify({
    userId: membership.userId,
    title: params.status === "ACTIVE" ? "DCG membership approved" : "DCG membership update",
    body:
      params.status === "ACTIVE"
        ? `You are now a member of ${membership.dcgGroup.name}.`
        : `Your request to join ${membership.dcgGroup.name} was not approved.`,
    category: "MEMBERSHIP",
    link: `/dcg/${membership.dcgGroupId}`,
    email: true,
  }).catch(() => undefined);
  return { ok: true as const };
}

export async function removeDcgMember(actor: Actor, membershipId: string) {
  const membership = await prisma.dcgMembership.findUnique({
    where: { id: membershipId },
    include: { dcgGroup: true },
  });
  if (!membership) return { ok: false as const, reason: "NOT_FOUND" };
  if (!canManageDcgMembership(actor, membership.dcgGroup)) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  const role = await prisma.role.findUnique({ where: { key: "DCG_FACILITATOR" } });
  await prisma.$transaction(async (tx) => {
    await tx.dcgMembership.update({
      where: { id: membership.id },
      data: { status: "REMOVED", decidedAt: new Date(), decidedById: actorUserId(actor), reviewRequired: false },
    });
    await tx.dcgFacilitatorAssignment.updateMany({
      where: { dcgGroupId: membership.dcgGroupId, userId: membership.userId, endedAt: null },
      data: { endedAt: new Date() },
    });
    if (role) {
      await tx.roleAssignment.updateMany({
        where: {
          userId: membership.userId,
          roleId: role.id,
          scopeType: "DCG",
          dcgGroupId: membership.dcgGroupId,
          effectiveUntil: null,
        },
        data: { effectiveUntil: new Date() },
      });
    }
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "dcg.membership.remove",
    entityType: "DcgMembership",
    entityId: membership.id,
    before: { status: membership.status },
    after: { status: "REMOVED" },
  });
  return { ok: true as const };
}

export async function leaveDcgGroup(actor: Actor, groupId: string) {
  const membership = await prisma.dcgMembership.findUnique({
    where: { dcgGroupId_userId: { dcgGroupId: groupId, userId: actor.id } },
    include: { dcgGroup: true },
  });
  if (!membership) return { ok: false as const, reason: "NOT_FOUND" };
  if (membership.status !== "ACTIVE" && membership.status !== "PENDING") {
    return { ok: false as const, reason: "NOT_ACTIVE" };
  }
  const role = await prisma.role.findUnique({ where: { key: "DCG_FACILITATOR" } });
  await prisma.$transaction(async (tx) => {
    await tx.dcgMembership.update({
      where: { id: membership.id },
      data: { status: "REMOVED", decidedAt: new Date(), reviewRequired: false },
    });
    await tx.dcgFacilitatorAssignment.updateMany({
      where: { dcgGroupId: groupId, userId: actor.id, endedAt: null },
      data: { endedAt: new Date() },
    });
    if (role) {
      await tx.roleAssignment.updateMany({
        where: { userId: actor.id, roleId: role.id, scopeType: "DCG", dcgGroupId: groupId, effectiveUntil: null },
        data: { effectiveUntil: new Date() },
      });
    }
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "dcg.membership.leave",
    entityType: "DcgMembership",
    entityId: membership.id,
    after: { status: "REMOVED" },
  });
  return { ok: true as const };
}

export async function createDcgMeeting(
  actor: Actor,
  groupId: string,
  input: {
    title: string;
    description?: string;
    startsAt: Date;
    endsAt?: Date;
    venue?: string;
  },
) {
  const group = await prisma.dcgGroup.findUnique({ where: { id: groupId } });
  if (!group) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
  if (!canManageDcgMeetings(actor, group)) return { ok: false as const, reason: "FORBIDDEN" };
  const result = await createProgram(actor, {
    title: input.title,
    description: input.description,
    scope: "DCG",
    campusId: group.campusId,
    dcgGroupId: group.id,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    venue: input.venue,
    visibility: "MEMBERS",
    requiresRegistration: false,
  });
  if (!result.ok) return result;
  return { ok: true as const, programId: result.programId };
}

export async function updateDcgMeeting(
  actor: Actor,
  programId: string,
  input: { title: string; description?: string; startsAt: Date; endsAt?: Date; venue?: string },
) {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: { dcgGroup: true },
  });
  if (!program || program.scope !== "DCG" || !program.dcgGroup) {
    return { ok: false as const, reason: "PROGRAM_NOT_FOUND" };
  }
  if (!canManageDcgMeetings(actor, program.dcgGroup)) return { ok: false as const, reason: "FORBIDDEN" };
  return updateProgram(actor, programId, {
    title: input.title,
    description: input.description,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    venue: input.venue,
    visibility: "MEMBERS",
  });
}

export async function cancelDcgMeeting(actor: Actor, programId: string) {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: { dcgGroup: true },
  });
  if (!program || program.scope !== "DCG" || !program.dcgGroup) {
    return { ok: false as const, reason: "PROGRAM_NOT_FOUND" };
  }
  if (!canManageDcgMeetings(actor, program.dcgGroup)) return { ok: false as const, reason: "FORBIDDEN" };
  await prisma.program.update({ where: { id: programId }, data: { status: "CANCELLED" } });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "dcg.meeting.cancel",
    entityType: "Program",
    entityId: programId,
  });
  return { ok: true as const };
}

export async function createDcgAnnouncement(
  actor: Actor,
  input: Omit<CreateAnnouncementInput, "audience" | "campusId"> & { groupId?: string | null },
) {
  let campusId: string;
  let audience: AnnouncementAudience;
  let dcgGroupId: string | null = null;
  if (input.groupId) {
    const group = await prisma.dcgGroup.findUnique({ where: { id: input.groupId } });
    if (!group) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
    if (!canManageDcgMeetings(actor, group)) return { ok: false as const, reason: "FORBIDDEN" };
    campusId = group.campusId;
    audience = "DCG";
    dcgGroupId = group.id;
  } else {
    const campus = await prisma.campus.findUnique({ where: { key: DCG_CAMPUS_KEY } });
    if (!campus) return { ok: false as const, reason: "CAMPUS_NOT_FOUND" };
    if (!canManageDcgWideContent(actor, campus.id)) return { ok: false as const, reason: "FORBIDDEN" };
    campusId = campus.id;
    audience = "DCG_ALL";
  }
  return createAnnouncement(actor, {
    ...input,
    audience,
    campusId,
    dcgGroupId,
  });
}

export async function listDcgResources(actor: Actor, groupId?: string | null) {
  if (groupId) {
    const group = await prisma.dcgGroup.findUnique({ where: { id: groupId } });
    if (!group) return [];
    const access = await getDcgCellForMember(actor, groupId);
    if (!access.ok) return [];
    return prisma.storedFile.findMany({
      where: {
        category: "DCG_RESOURCE",
        visibility: { not: "QUARANTINED" },
        OR: [{ scopeDcgGroupId: groupId }, { scopeDcgGroupId: null, scopeCampusId: group.campusId }],
      },
      orderBy: { createdAt: "desc" },
    });
  }

  if (!canManageDcgWideContent(actor, actor.campusId ?? "none")) return [];
  return prisma.storedFile.findMany({
    where: { category: "DCG_RESOURCE", scopeDcgGroupId: null, visibility: { not: "QUARANTINED" } },
    orderBy: { createdAt: "desc" },
  });
}

export async function uploadDcgResource(params: {
  actor: Actor;
  groupId?: string | null;
  name: string;
  mimeType: string;
  content: Buffer;
  title?: string;
  description?: string;
  category?: string;
}) {
  let campusId: string;
  let scopeDcgGroupId: string | null = null;
  if (params.groupId) {
    const group = await prisma.dcgGroup.findUnique({ where: { id: params.groupId } });
    if (!group) return { ok: false as const, reason: "GROUP_NOT_FOUND" };
    if (!canManageDcgMeetings(params.actor, group)) return { ok: false as const, reason: "FORBIDDEN" };
    campusId = group.campusId;
    scopeDcgGroupId = group.id;
  } else {
    const campus = await prisma.campus.findUnique({ where: { key: DCG_CAMPUS_KEY } });
    if (!campus) return { ok: false as const, reason: "CAMPUS_NOT_FOUND" };
    if (!canManageDcgWideContent(params.actor, campus.id)) return { ok: false as const, reason: "FORBIDDEN" };
    campusId = campus.id;
  }

  try {
    const file = await uploadFile({
      actor: params.actor,
      name: params.name,
      mimeType: params.mimeType,
      content: params.content,
      category: "DCG_RESOURCE",
      visibility: "PRIVATE",
      scope: { campusId, dcgGroupId: scopeDcgGroupId ?? undefined },
    });
    await prisma.storedFile.update({
      where: { id: file.id },
      data: {
        scopeDcgGroupId,
        dcgCategory: clean(params.category),
        description: clean(params.description ?? params.title),
      },
    });
    return { ok: true as const, fileId: file.id };
  } catch (error) {
    return { ok: false as const, reason: (error as Error).message || "UPLOAD_FAILED" };
  }
}

export async function updateDcgResource(
  actor: Actor,
  fileId: string,
  input: { title?: string; description?: string; category?: string },
) {
  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file || file.category !== "DCG_RESOURCE") return { ok: false as const, reason: "NOT_FOUND" };
  const group = file.scopeDcgGroupId
    ? await prisma.dcgGroup.findUnique({ where: { id: file.scopeDcgGroupId } })
    : null;
  if (group && !canManageDcgMeetings(actor, group)) return { ok: false as const, reason: "FORBIDDEN" };
  if (!group && !canManageDcgWideContent(actor, file.scopeCampusId ?? "none")) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  await prisma.storedFile.update({
    where: { id: fileId },
    data: {
      description: clean(input.description ?? input.title),
      dcgCategory: clean(input.category),
    },
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "dcg.resource.update",
    entityType: "StoredFile",
    entityId: fileId,
  });
  return { ok: true as const };
}

export async function deleteDcgResource(actor: Actor, fileId: string) {
  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file || file.category !== "DCG_RESOURCE") return { ok: false as const, reason: "NOT_FOUND" };
  const group = file.scopeDcgGroupId
    ? await prisma.dcgGroup.findUnique({ where: { id: file.scopeDcgGroupId } })
    : null;
  if (group && !canManageDcgMeetings(actor, group)) return { ok: false as const, reason: "FORBIDDEN" };
  if (!group && !canManageDcgWideContent(actor, file.scopeCampusId ?? "none")) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  return deleteFile(actor, fileId);
}

export async function getDcgStats(actor: Actor, campusId: string) {
  const wide = canManageDcgWide(actor, campusId);
  const assigned = wide
    ? []
    : await prisma.dcgFacilitatorAssignment.findMany({
        where: { userId: actor.id, endedAt: null },
        select: { dcgGroupId: true },
      });
  const groupWhereInput: Prisma.DcgGroupWhereInput = {
    campusId,
    ...(wide ? {} : { id: { in: assigned.map((assignment) => assignment.dcgGroupId) } }),
  };
  const groups = await prisma.dcgGroup.findMany({
    where: groupWhereInput,
    select: { id: true, cellType: true, genderComposition: true, isActive: true },
  });
  const groupIds = groups.map((group) => group.id);
  const [activeMembers, pendingApplications, upcomingMeetings, recentAttendance] = await Promise.all([
    prisma.dcgMembership.count({ where: { dcgGroupId: { in: groupIds }, status: "ACTIVE" } }),
    prisma.dcgMembership.count({ where: { dcgGroupId: { in: groupIds }, status: "PENDING" } }),
    prisma.program.count({
      where: {
        scope: "DCG",
        dcgGroupId: { in: groupIds },
        startsAt: { gte: new Date() },
        status: { notIn: ["CANCELLED", "COMPLETED"] },
      },
    }),
    prisma.attendanceRecord.count({
      where: {
        status: "PRESENT",
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        session: { program: { scope: "DCG", dcgGroupId: { in: groupIds } } },
      },
    }),
  ]);
  return {
    totalCells: groups.length,
    activeCells: groups.filter((group) => group.isActive).length,
    onCampus: groups.filter((group) => group.cellType === "ON_CAMPUS").length,
    offCampus: groups.filter((group) => group.cellType === "OFF_CAMPUS").length,
    maleOnly: groups.filter((group) => group.genderComposition === "MALE_ONLY").length,
    femaleOnly: groups.filter((group) => group.genderComposition === "FEMALE_ONLY").length,
    mixed: groups.filter((group) => group.genderComposition === "MIXED").length,
    activeMembers,
    pendingApplications,
    upcomingMeetings,
    recentAttendance,
  };
}
