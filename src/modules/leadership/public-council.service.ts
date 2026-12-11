import {prisma} from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";

export type PublicCouncilMember = {
  userId: string;
  name: string;
  positions: string[];
  phone: string | null;
  email: string | null;
  photoUrl: string | null;
  department: string | null;
  academicLevel: string | null;
  sortOrder: number;
};

type CouncilUser = {
  id: string;
  name: string;
  phone: string | null;
  email: string;
  photoFileId: string | null;
  department: string | null;
  academicLevel: string | null;
};

function addMember(
  members: Map<string, PublicCouncilMember>,
  user: CouncilUser,
  position: string,
  sortOrder: number,
) {
  const existing = members.get(user.id);
  if (existing) {
    if (!existing.positions.includes(position)) existing.positions.push(position);
    existing.sortOrder = Math.min(existing.sortOrder, sortOrder);
    return;
  }
  members.set(user.id, {
    userId: user.id,
    name: user.name,
    positions: [position],
    phone: user.phone?.trim() || null,
    email: user.email || null,
    photoUrl: user.photoFileId ? `/api/leaders/${user.id}/photo` : null,
    department: user.department,
    academicLevel: user.academicLevel,
    sortOrder,
  });
}

/**
 * Public projection of the current campus Main House council. It is read from
 * live leadership, unit-head and 500L family-head records so an administrative
 * reassignment appears immediately without editing page content.
 */
export async function getPublicCampusCouncil(campusId: string, db = prisma) {
  const now = new Date();
  const [campus, fybTerm] = await Promise.all([
    db.campus.findUnique({
      where: { id: campusId },
      include: {
        leadershipPositions: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: {
            assignments: {
              where: { effectiveFrom: { lte: now }, OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }] },
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    phone: true,
                    email: true,
                    photoFileId: true,
                    department: true,
                    academicLevel: true,
                    status: true,
                  },
                },
              },
            },
          },
        },
        units: {
          where: { isActive: true },
          orderBy: { name: "asc" },
          include: {
            memberships: {
              where: { role: "HEAD", status: "ACTIVE" },
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    phone: true,
                    email: true,
                    photoFileId: true,
                    department: true,
                    academicLevel: true,
                    status: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    db.familyHeadTerm.findFirst({
      where: { endedAt: null, family: { campusId, isActive: true, academicLevel: "500" } },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            photoFileId: true,
            department: true,
            academicLevel: true,
            status: true,
          },
        },
        family: { include: { identity: true } },
      },
      orderBy: { startedAt: "desc" },
    }),
  ]);

  if (!campus) return null;

  const members = new Map<string, PublicCouncilMember>();
  for (const position of campus.leadershipPositions) {
    for (const assignment of position.assignments) {
      if (assignment.user.status !== "ACTIVE") continue;
      addMember(members, assignment.user, `${position.title} ${campus.key}`, position.sortOrder);
    }
  }

  let unitOrder = 100;
  for (const unit of campus.units) {
    for (const membership of unit.memberships) {
      if (membership.user.status !== "ACTIVE") continue;
      addMember(members, membership.user, `${unit.headDesignation} ${campus.key}`, unitOrder);
    }
    unitOrder += 1;
  }

  if (fybTerm && fybTerm.user.status === "ACTIVE") {
    addMember(members, fybTerm.user, `${fybTerm.family.identity.name} Family LC ${campus.key}`, 90);
    addMember(members, fybTerm.user, `FYB Cord ${campus.key}`, 91);
  }

  const vacantPositions = campus.leadershipPositions
    .filter((position) => position.assignments.every((assignment) => assignment.user.status !== "ACTIVE"))
    .map((position) => `${position.title} ${campus.key}`);

  return {
    campus: { id: campus.id, key: campus.key, name: campus.name },
    members: [...members.values()].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    vacantPositions,
  };
}

export async function getPublicCouncil(campusIds: string[]) {
  const councils = await Promise.all(campusIds.map((campusId) => getPublicCampusCouncil(campusId)));
  return councils.filter((council): council is NonNullable<typeof council> => council !== null);
}

export async function getPublicCouncilForCampuses(campuses: Array<{ key: string }>) {
  const councils = await Promise.all(
    campuses.map(async (campus) => {
      const key = normalizeCampusKey(campus.key);
      if (!key) return null;
      const db = prisma;
      // Campus IDs differ between the two databases, so resolve the local row by key.
      const localCampus = await db.campus.findUnique({ where: { key }, select: { id: true } });
      return localCampus ? getPublicCampusCouncil(localCampus.id, db) : null;
    }),
  );
  return councils.filter((council): council is NonNullable<typeof council> => council !== null);
}
