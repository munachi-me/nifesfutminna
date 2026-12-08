import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";

export const DIRECTORY_PAGE_SIZE = 24;

const DIRECTORY_SELECT = {
  id: true,
  name: true,
  academicLevel: true,
  department: true,
  campusId: true,
  photoFileId: true,
  campus: { select: { key: true, name: true } },
  unitMemberships: {
    where: { status: "ACTIVE" as const },
    select: { role: true, unit: { select: { name: true, headDesignation: true } } },
  },
  familyMemberships: {
    where: { status: "ACTIVE" as const },
    select: { family: { select: { academicLevel: true, identity: { select: { name: true } } } } },
  },
  familyHeadTerms: {
    where: { endedAt: null },
    select: { family: { select: { academicLevel: true, identity: { select: { name: true } } } } },
  },
  leadershipAssignments: {
    where: { OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }] },
    select: { position: { select: { key: true, title: true } } },
  },
} satisfies Prisma.UserSelect;

export type DirectoryMember = Prisma.UserGetPayload<{ select: typeof DIRECTORY_SELECT }>;

export interface DirectoryFilters {
  q?: string;
  campusId?: string;
  academicLevel?: string;
  familyId?: string;
  unitId?: string;
  page?: number;
}

function directoryWhere(filters: DirectoryFilters): Prisma.UserWhereInput {
  return {
    status: "ACTIVE",
    emailVerified: true,
    isGraduate: false,
    anonymizedAt: null,
    campusId: { not: null },
    ...(filters.q ? { name: { contains: filters.q, mode: "insensitive" as const } } : {}),
    ...(filters.campusId ? { campusId: filters.campusId } : {}),
    ...(filters.academicLevel ? { academicLevel: filters.academicLevel } : {}),
    ...(filters.familyId
      ? { familyMemberships: { some: { familyId: filters.familyId, status: "ACTIVE" as const } } }
      : {}),
    ...(filters.unitId
      ? { unitMemberships: { some: { unitId: filters.unitId, status: "ACTIVE" as const } } }
      : {}),
  };
}

export async function listDirectoryMembers(filters: DirectoryFilters) {
  const page = Math.max(1, Math.floor(filters.page ?? 1));
  const where = directoryWhere(filters);
  const [members, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: DIRECTORY_SELECT,
      orderBy: [{ name: "asc" }],
      skip: (page - 1) * DIRECTORY_PAGE_SIZE,
      take: DIRECTORY_PAGE_SIZE,
    }),
    prisma.user.count({ where }),
  ]);
  return {
    members,
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / DIRECTORY_PAGE_SIZE)),
  };
}

export async function getDirectoryMember(userId: string): Promise<DirectoryMember | null> {
  return prisma.user.findFirst({
    where: {
      id: userId,
      status: "ACTIVE",
      emailVerified: true,
      isGraduate: false,
      anonymizedAt: null,
      campusId: { not: null },
    },
    select: DIRECTORY_SELECT,
  });
}

export async function directoryFilterOptions(campusId?: string) {
  const [campuses, units, families] = await Promise.all([
    prisma.campus.findMany({ select: { id: true, key: true, name: true }, orderBy: { sortOrder: "asc" } }),
    prisma.unit.findMany({
      where: { isActive: true, ...(campusId ? { campusId } : {}) },
      select: { id: true, name: true, campus: { select: { key: true } } },
      orderBy: [{ campus: { sortOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.campusFamily.findMany({
      where: { isActive: true, ...(campusId ? { campusId } : {}) },
      select: { id: true, academicLevel: true, identity: { select: { name: true } }, campus: { select: { key: true } } },
      orderBy: [{ campus: { sortOrder: "asc" } }, { academicLevel: "asc" }],
    }),
  ]);
  return { campuses, units, families };
}
