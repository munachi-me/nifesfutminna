import { prisma } from "@/lib/db/client";
import type { Prisma } from "@prisma/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { can, canReadMember, type Actor } from "@/lib/rbac/authorize";
import { normalizeAcademicLevel } from "@/modules/registration/registration.service";
import { actorAuditFields, actorAuditLabel, actorUserId } from "@/lib/rbac/actor";

export interface MemberVisibility {
  allCampuses: boolean;
  campusIds: string[];
  unitIds: string[];
  familyIds: string[];
  genders: ("MALE" | "FEMALE")[];
}

/** Resolves which member records an actor may read, including gender cords. */
export function memberVisibility(actor: Actor): MemberVisibility {
  const campusIds = new Set<string>();
  const unitIds = new Set<string>();
  const familyIds = new Set<string>();
  const genders = new Set<"MALE" | "FEMALE">();
  let allCampuses = false;

  for (const assignment of actor.assignments) {
    if (assignment.scopeType === "UNIT" && assignment.unitId && assignment.permissions.includes("members:read")) {
      unitIds.add(assignment.unitId);
      continue;
    }
    if (assignment.scopeType === "FAMILY" && assignment.familyId && assignment.permissions.includes("members:read")) {
      familyIds.add(assignment.familyId);
      continue;
    }
    if (assignment.scopeType === "SYSTEM") {
      if (
        assignment.permissions.includes("members:read") ||
        assignment.permissions.includes("members:read.contact") ||
        assignment.permissions.includes("members:read.brothers") ||
        assignment.permissions.includes("members:read.sisters")
      ) {
        allCampuses = true;
      }
      continue;
    }
    if (assignment.scopeType !== "CAMPUS" || !assignment.campusId) continue;
    if (assignment.permissions.includes("members:read") || assignment.permissions.includes("members:read.contact")) {
      campusIds.add(assignment.campusId);
    }
    if (assignment.permissions.includes("members:read.brothers")) {
      campusIds.add(assignment.campusId);
      genders.add("MALE");
    }
    if (assignment.permissions.includes("members:read.sisters")) {
      campusIds.add(assignment.campusId);
      genders.add("FEMALE");
    }
  }

  return {
    allCampuses,
    campusIds: [...campusIds],
    unitIds: [...unitIds],
    familyIds: [...familyIds],
    genders: [...genders],
  };
}

export function memberListWhere(actor: Actor, options: { includeDeactivated?: boolean } = {}): Prisma.UserWhereInput {
  const visibility = memberVisibility(actor);
  const activeOnly: Prisma.UserWhereInput = options.includeDeactivated ? {} : { status: { not: "DEACTIVATED" } };
  if (visibility.allCampuses) return activeOnly;
  if (visibility.campusIds.length === 0 && visibility.unitIds.length === 0 && visibility.familyIds.length === 0) {
    return { id: "none" };
  }
  return {
    AND: [
      activeOnly,
      {
        OR: [
          ...(visibility.campusIds.length > 0 ? [{ campusId: { in: visibility.campusIds } }] : []),
          ...(visibility.unitIds.length > 0
            ? [{ unitMemberships: { some: { unitId: { in: visibility.unitIds }, status: "ACTIVE" as const } } }]
            : []),
          ...(visibility.familyIds.length > 0
            ? [{ familyMemberships: { some: { familyId: { in: visibility.familyIds }, status: "ACTIVE" as const } } }]
            : []),
        ],
        ...(visibility.genders.length > 0 ? { gender: { in: visibility.genders } } : {}),
      },
    ],
  };
}

export async function listMembers(
  actor: Actor,
  filters: { campusId?: string; unitId?: string; familyId?: string; academicLevel?: string; search?: string; take?: number } = {},
) {
  const where: Prisma.UserWhereInput = {
    AND: [
      memberListWhere(actor),
      ...(filters.campusId ? [{ campusId: filters.campusId }] : []),
      ...(filters.search
        ? [{
            OR: [
              { name: { contains: filters.search, mode: "insensitive" as const } },
              { email: { contains: filters.search, mode: "insensitive" as const } },
              {
                unitMemberships: {
                  some: {
                    status: "ACTIVE" as const,
                    OR: [
                      { positionTitle: { contains: filters.search, mode: "insensitive" as const } },
                      { unit: { name: { contains: filters.search, mode: "insensitive" as const } } },
                      { unit: { headDesignation: { contains: filters.search, mode: "insensitive" as const } } },
                    ],
                  },
                },
              },
              {
                familyMemberships: {
                  some: {
                    status: "ACTIVE" as const,
                    OR: [
                      { positionTitle: { contains: filters.search, mode: "insensitive" as const } },
                      { family: { identity: { name: { contains: filters.search, mode: "insensitive" as const } } } },
                    ],
                  },
                },
              },
              {
                leadershipAssignments: {
                  some: {
                    OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }],
                    position: { title: { contains: filters.search, mode: "insensitive" as const } },
                  },
                },
              },
            ],
          }]
        : []),
      ...(filters.unitId ? [{ unitMemberships: { some: { unitId: filters.unitId, status: "ACTIVE" as const } } }] : []),
      ...(filters.familyId ? [{ familyMemberships: { some: { familyId: filters.familyId, status: "ACTIVE" as const } } }] : []),
      ...(filters.academicLevel ? [{ academicLevel: filters.academicLevel }] : []),
    ],
  };
  return prisma.user.findMany({
    where,
    include: {
      campus: true,
      unitMemberships: { where: { status: "ACTIVE" }, include: { unit: true } },
      familyMemberships: { where: { status: "ACTIVE" }, include: { family: { include: { identity: true } } } },
      familyHeadTerms: {
        where: { endedAt: null },
        include: { family: { include: { identity: true } } },
      },
      leadershipAssignments: {
        where: { OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }] },
        include: { position: { select: { key: true, title: true } } },
      },
      tags: { include: { tag: true } },
    },
    orderBy: { createdAt: "desc" },
    take: filters.take ?? 100,
  });
}

export async function getMemberForAdmin(actor: Actor, userId: string) {
  const member = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      campus: true,
      unitMemberships: { include: { unit: true } },
      familyMemberships: { include: { family: { include: { identity: true } } } },
      tags: { include: { tag: true } },
      roleAssignments: { include: { role: true } },
    },
  });
  if (!member) return null;
  if (!canReadMember(actor, member, can(actor, "members:read.contact", { campusId: member.campusId }))) {
    return null;
  }
  return member;
}

export async function updateOwnProfile(
  actor: Actor,
  data: {
    name?: string | null;
    phone?: string | null;
    location?: string | null;
    department?: string | null;
    academicLevel?: string | null;
    photoFileId?: string | null;
  },
) {
  const user = await prisma.user.findUnique({ where: { id: actor.id } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (actor.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_ACCOUNT" };

  const name = data.name === undefined ? undefined : data.name?.trim();
  if (data.name !== undefined && (!name || name.length < 2 || name.length > 120)) {
    return { ok: false as const, reason: "INVALID_NAME" };
  }

  const academicLevel =
    data.academicLevel === undefined ? undefined : normalizeAcademicLevel(data.academicLevel);
  if (data.academicLevel !== undefined && !academicLevel) {
    return { ok: false as const, reason: "INVALID_LEVEL" };
  }

  const changes: { field: string; oldValue: string | null; newValue: string | null }[] = [];
  const record = (field: string, oldValue: string | null | undefined, newValue: string | null | undefined) => {
    if (newValue !== undefined && (oldValue ?? null) !== (newValue ?? null)) {
      changes.push({ field, oldValue: oldValue ?? null, newValue: newValue ?? null });
    }
  };
  record("name", user.name, name);
  record("phone", user.phone, data.phone);
  record("location", user.location, data.location);
  record("department", user.department, data.department);
  record("academicLevel", user.academicLevel, academicLevel);
  record("photoFileId", user.photoFileId, data.photoFileId);

  await prisma.user.update({
    where: { id: actor.id },
    data: {
      name: name ?? undefined,
      phone: data.phone ?? undefined,
      location: data.location ?? undefined,
      department: data.department ?? undefined,
      academicLevel: academicLevel ?? undefined,
      photoFileId: data.photoFileId ?? undefined,
    },
  });

  if (changes.length > 0) {
    await prisma.profileChangeHistory.createMany({
      data: changes.map((change) => ({
        userId: actor.id,
        field: change.field,
        oldValue: change.oldValue,
        newValue: change.newValue,
        actorId: actorUserId(actor),
      })),
    });
    await recordAudit({
      ...actorAuditFields(actor),
      action: "profile.update",
      entityType: "User",
      entityId: actor.id,
      before: Object.fromEntries(changes.map((c) => [c.field, c.oldValue])),
      after: Object.fromEntries(changes.map((c) => [c.field, c.newValue])),
    });
  }
  return { ok: true as const, academicLevelChanged: changes.some((c) => c.field === "academicLevel") };
}

export async function setAccountStatus(
  actor: Actor,
  userId: string,
  status: "ACTIVE" | "SUSPENDED" | "GRADUATED" | "DEACTIVATED",
  reason: string,
) {
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false as const, reason: "NOT_FOUND" };

  const allowed =
    can(actor, "system:manage") ||
    can(actor, "members:manage", { campusId: target.campusId, subjectGender: target.gender }) ||
    (target.gender === "MALE" && can(actor, "members:manage.brothers", { campusId: target.campusId, subjectGender: "MALE" })) ||
    (target.gender === "FEMALE" && can(actor, "members:manage.sisters", { campusId: target.campusId, subjectGender: "FEMALE" }));
  if (!allowed) return { ok: false as const, reason: "FORBIDDEN" };
  if (status === "GRADUATED" && !can(actor, "system:manage") && !can(actor, "members:manage", { campusId: target.campusId })) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }

  await prisma.user.update({
    where: { id: userId },
    data: { status, isGraduate: status === "GRADUATED" ? true : target.isGraduate },
  });
  await prisma.accountStatusHistory.create({
    data: { userId, fromStatus: target.status, toStatus: status, actorId: actorUserId(actor), reason },
  });
  await recordAudit({
    actorId: actorUserId(actor),
    actorType: actor.isSuperAdmin ? "SYSTEM" : "USER",
    actorLabel: actorAuditLabel(actor),
    action: "account.status",
    entityType: "User",
    entityId: userId,
    before: { status: target.status },
    after: { status },
    reason,
  });
  return { ok: true as const };
}
