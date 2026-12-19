import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";
import { isMainHouseExecutive } from "@/modules/members/member-positions";

export const DIRECTORY_PAGE_SIZE = 24;

export type DirectoryClassification =
  | "MAIN_HOUSE"
  | "UNIT_HEAD"
  | "UNIT_EXCO"
  | "FAMILY_LC"
  | "FAMILY_EXCO";

const DIRECTORY_SELECT = {
  id: true,
  name: true,
  status: true,
  academicLevel: true,
  department: true,
  campusId: true,
  photoFileId: true,
  createdAt: true,
  birthdayDay: true,
  birthdayMonth: true,
  birthdayVisible: true,
  campus: { select: { key: true, name: true } },
  unitMemberships: {
    where: { status: "ACTIVE" as const },
    select: {
      role: true,
      status: true,
      positionTitle: true,
      unit: { select: { name: true, headDesignation: true } },
    },
  },
  familyMemberships: {
    where: { status: "ACTIVE" as const },
    select: {
      role: true,
      status: true,
      positionTitle: true,
      family: { select: { academicLevel: true, identity: { select: { name: true } } } },
    },
  },
  familyHeadTerms: {
    where: { endedAt: null },
    select: { family: { select: { academicLevel: true, identity: { select: { name: true } } } } },
  },
  executiveAssignments: {
    where: {
      status: "ACTIVE",
      category: { in: ["ASSISTANT_BROTHERS_CORD", "ASSISTANT_SISTERS_CORD"] },
    },
    select: { category: true, title: true, status: true },
  },
  dcgMemberships: {
    where: { status: "ACTIVE" as const },
    select: { dcgGroup: { select: { name: true, locationName: true } } },
  },
  leadershipAssignments: {
    where: { OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }] },
    select: { position: { select: { key: true, title: true } } },
  },
  tags: {
    where: { effectiveUntil: null },
    select: {
      tag: { select: { key: true, name: true } },
      campus: { select: { key: true } },
      unit: { select: { name: true, headDesignation: true } },
      family: { select: { academicLevel: true, identity: { select: { name: true } } } },
    },
  },
} satisfies Prisma.UserSelect;

type DirectoryBaseMember = Prisma.UserGetPayload<{ select: typeof DIRECTORY_SELECT }>;
export type DirectoryMember = DirectoryBaseMember & { phone?: string | null };

/** Main House executive phone numbers are public; other members never receive a phone field. */
async function attachExecutivePhones<T extends DirectoryBaseMember>(
  members: T[],
): Promise<Array<T & { phone?: string | null }>> {
  const executiveIdsByCampus = new Map<CampusKey, string[]>();
  for (const member of members) {
    if (!isMainHouseExecutive(member)) continue;
    const key = normalizeCampusKey(member.campus?.key);
    if (!key) continue;
    const ids = executiveIdsByCampus.get(key) ?? [];
    ids.push(member.id);
    executiveIdsByCampus.set(key, ids);
  }
  if (executiveIdsByCampus.size === 0) return members;

  const phoneById = new Map<string, string | null>();
  const executiveIds = [...executiveIdsByCampus.values()].flat();
  const phones = await prisma.user.findMany({
    where: { id: { in: executiveIds } },
    select: { id: true, phone: true },
  });
  for (const phone of phones) phoneById.set(phone.id, phone.phone);
  return members.map((member) =>
    isMainHouseExecutive(member) ? { ...member, phone: phoneById.get(member.id) ?? null } : member,
  );
}

export interface DirectoryFilters {
  q?: string;
  campusId?: string;
  campusKey?: CampusKey;
  academicLevel?: string;
  familyId?: string;
  unitId?: string;
  classification?: DirectoryClassification;
  page?: number;
}

const contains = (value: string) => ({ contains: value, mode: "insensitive" as const });

function activeLeadershipAssignment(now: Date): Prisma.LeadershipAssignmentWhereInput {
  return { effectiveFrom: { lte: now }, OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }] };
}

function classificationWhere(
  classification: DirectoryClassification,
  now: Date,
): Prisma.UserWhereInput {
  switch (classification) {
    case "MAIN_HOUSE":
      return {
        OR: [
          { leadershipAssignments: { some: activeLeadershipAssignment(now) } },
          { unitMemberships: { some: { status: "ACTIVE", role: "HEAD" } } },
          { familyHeadTerms: { some: { endedAt: null, family: { academicLevel: "500" } } } },
        ],
      };
    case "UNIT_HEAD":
      return { unitMemberships: { some: { status: "ACTIVE", role: "HEAD" } } };
    case "UNIT_EXCO":
      return { unitMemberships: { some: { status: "ACTIVE", role: "EXECUTIVE" } } };
    case "FAMILY_LC":
      return {
        OR: [
          { familyHeadTerms: { some: { endedAt: null } } },
          { familyMemberships: { some: { status: "ACTIVE", role: "HEAD" } } },
        ],
      };
    case "FAMILY_EXCO":
      return { familyMemberships: { some: { status: "ACTIVE", role: "EXECUTIVE" } } };
  }
}

function queryVariants(query: string): string[] {
  const variants = new Set<string>();
  const raw = query.trim();
  if (!raw) return [];
  variants.add(raw);
  const stripped = raw
    .replace(/\b(cord|exco|excos|executive|executives|head|lc)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (stripped) variants.add(stripped);
  const level = raw.match(/\b(\d{3})\s*l\b/i);
  if (level?.[1]) variants.add(level[1]);
  return [...variants];
}

function searchWhere(query: string, now: Date): Prisma.UserWhereInput[] {
  const raw = query.trim();
  if (!raw) return [];
  const variants = queryVariants(raw);
  const levelCord = raw.match(/^\s*(\d{3})\s*l\s*cord\s*$/i);
  const levelOnly = raw.match(/^\s*(\d{3})\s*l?\s*$/i);
  const unitExco = /unit\s*(exco|exco[s]?|executive[s]?)/i.test(raw);
  const familyExco = /family\s*(exco|exco[s]?|executive[s]?)/i.test(raw);
  const levelCordClass = /(level\s*cord|family\s*lc)/i.test(raw);
  const unitHead = /unit\s*(head|cord)/i.test(raw);
  const familyHead = /(family|forum)\s*(head|lc)/i.test(raw);
  const mainHouse = /(campus\s*(exco|exco[s]?|executive[s]?)|main\s*house)/i.test(raw);
  const classificationQuery =
    Boolean(levelCord?.[1]) || unitExco || familyExco || levelCordClass || unitHead || familyHead || mainHouse;

  const or: Prisma.UserWhereInput[] = [];
  if (!classificationQuery) {
    for (const variant of variants) {
      or.push({ name: contains(variant) });
      or.push({ department: contains(variant) });
      or.push({ campus: { OR: [{ key: contains(variant) }, { name: contains(variant) }] } });
      or.push({
        leadershipAssignments: {
          some: {
            ...activeLeadershipAssignment(now),
            position: { OR: [{ title: contains(variant) }, { key: contains(variant) }] },
          },
        },
      });
      or.push({
        unitMemberships: {
          some: {
            status: "ACTIVE",
            OR: [
              { positionTitle: contains(variant) },
              { unit: { name: contains(variant) } },
              { unit: { headDesignation: contains(variant) } },
            ],
          },
        },
      });
      or.push({
        familyMemberships: {
          some: {
            status: "ACTIVE",
            OR: [
              { positionTitle: contains(variant) },
              { family: { identity: { name: contains(variant) } } },
            ],
          },
        },
      });
      or.push({
        tags: {
          some: {
            effectiveUntil: null,
            tag: { OR: [{ name: contains(variant) }, { key: contains(variant) }] },
          },
        },
      });
    }
  }

  if (levelCord?.[1]) {
    or.push({
      familyMemberships: {
        some: { status: "ACTIVE", role: "HEAD", family: { academicLevel: levelCord[1] } },
      },
    });
  } else if (levelOnly?.[1]) {
    or.push({ academicLevel: levelOnly[1] });
  }
  if (unitExco) or.push(classificationWhere("UNIT_EXCO", now));
  if (familyExco) or.push(classificationWhere("FAMILY_EXCO", now));
  if (levelCordClass) or.push(classificationWhere("FAMILY_LC", now));
  if (unitHead) or.push(classificationWhere("UNIT_HEAD", now));
  if (familyHead) or.push(classificationWhere("FAMILY_LC", now));
  if (mainHouse) or.push(classificationWhere("MAIN_HOUSE", now));

  return or;
}

function directoryWhere(filters: DirectoryFilters, now: Date): Prisma.UserWhereInput {
  const search = filters.q ? searchWhere(filters.q, now) : [];
  const classification = filters.classification ? classificationWhere(filters.classification, now) : null;
  return {
    status: "ACTIVE",
    isGraduate: false,
    anonymizedAt: null,
    campusId: { not: null },
    ...(filters.campusId ? { campusId: filters.campusId } : {}),
    ...(filters.academicLevel ? { academicLevel: filters.academicLevel } : {}),
    ...(filters.familyId
      ? { familyMemberships: { some: { familyId: filters.familyId, status: "ACTIVE" as const } } }
      : {}),
    ...(filters.unitId
      ? { unitMemberships: { some: { unitId: filters.unitId, status: "ACTIVE" as const } } }
      : {}),
    ...(search.length ? { OR: search } : {}),
    ...(classification ? { AND: [classification] } : {}),
  };
}

export interface DirectoryResult {
  members: DirectoryMember[];
  total: number;
  page: number;
  pageCount: number;
  /** Non-empty only when an all-campus query could not reach one campus. */
  unavailableCampuses: CampusKey[];
}

export async function listDirectoryMembers(filters: DirectoryFilters): Promise<DirectoryResult> {
  const page = Math.max(1, Math.floor(filters.page ?? 1));
  const now = new Date();
  const baseWhere = directoryWhere(filters, now);
  const where: Prisma.UserWhereInput = filters.campusKey
    ? { AND: [baseWhere, { campus: { key: filters.campusKey } }] }
    : baseWhere;
  const skip = (page - 1) * DIRECTORY_PAGE_SIZE;
  const [members, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: DIRECTORY_SELECT,
      orderBy: [{ name: "asc" }],
      skip,
      take: DIRECTORY_PAGE_SIZE,
    }),
    prisma.user.count({ where }),
  ]);
  return {
    members: await attachExecutivePhones(members),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / DIRECTORY_PAGE_SIZE)),
    unavailableCampuses: [],
  };
}

export interface MemberPrivateProfile {
  email: string | null;
  phone: string | null;
  gender: string | null;
  matricNumber: string | null;
  location: string | null;
}

/** Contact and personal fields are loaded only for the signed-in member's own profile. */
export async function getMemberPrivateProfile(userId: string): Promise<MemberPrivateProfile | null> {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, phone: true, gender: true, matricNumber: true, location: true },
  });
}

export async function getDirectoryMember(userId: string): Promise<DirectoryMember | null> {
  const member = await prisma.user.findFirst({
    where: {
      id: userId,
      status: "ACTIVE",
        isGraduate: false,
      anonymizedAt: null,
      campusId: { not: null },
    },
    select: DIRECTORY_SELECT,
  });
  if (!member) return null;
  return (await attachExecutivePhones([member]))[0] ?? null;
}

export async function directoryFilterOptions(campusId?: string) {
  const [campuses, units, families] = await Promise.all([
    prisma.campus.findMany({
      where: campusId ? { id: campusId } : undefined,
      select: { id: true, key: true, name: true, sortOrder: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.unit.findMany({
      where: { isActive: true, ...(campusId ? { campusId } : {}) },
      select: { id: true, name: true, campus: { select: { key: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: { isActive: true, ...(campusId ? { campusId } : {}) },
      select: { id: true, academicLevel: true, identity: { select: { name: true } }, campus: { select: { key: true } } },
      orderBy: { academicLevel: "asc" },
    }),
  ]);
  return {
    campuses: campuses.map((campus) => ({ id: campus.id, key: campus.key, name: campus.name })),
    units,
    families,
  };
}
